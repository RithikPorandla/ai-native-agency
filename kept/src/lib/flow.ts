/**
 * The conversation engine. Deterministic state machine; the LLM only supplies `understand()`.
 *
 * Principles:
 *  1. Opt-out is absolute and handled before anything else.
 *  2. The member attests in their own words ("YES" to an exact statement). The agent never attests.
 *  3. Filing with MassHealth is done by a certified navigator with the member's authorization.
 *  4. Every outbound text passes consent, quiet-hours and PHI checks, and everything is audited.
 */
import { inQuietHours, keyword, nextSendWindow, phiFilter, sha256 } from "./compliance";
import { dateLabel, monthLabel, msg, statement } from "./i18n";
import { qualifies } from "./policy";
import { deliver } from "./sms";
import { audit, CLINIC, db, getMember, newId, now, save } from "./store";
import { understand, type UnderstandingT } from "./understand";
import { LANGS, type Attestation, type Draft, type Lang, type Member, type Message } from "./types";

const first = (m: Member) => m.name.split(" ")[0];
const iso = () => now().toISOString();
const ago = (isoTs: string | undefined, hours: number) => !!isoTs && +now() - +new Date(isoTs) < hours * 3_600_000;

/** Most recent complete month. Any one month in the renewal period counts, so this is the natural one to ask about. */
export function askMonth(): string {
  const d = now();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

function vars(m: Member, extra: Record<string, string | number | undefined> = {}) {
  return { first: first(m), clinic: CLINIC.short, clinicPhone: CLINIC.phone, month: monthLabel(askMonth(), m.lang), renewal: dateLabel(m.nextRenewal, m.lang), ...extra };
}

// ---------------------------------------------------------------- outbound

interface SendOpts {
  author: Message["author"];
  authorName?: string;
  initiated?: boolean; // we started it → quiet hours apply
  bypassConsent?: boolean; // only for the STOP/START confirmations themselves
}

export async function send(m: Member, body: { text: string; en?: string }, o: SendOpts): Promise<Message> {
  const { text, redacted } = phiFilter(body.text);
  const message: Message = { id: newId(), memberId: m.id, at: iso(), dir: "out", author: o.author, authorName: o.authorName, text, en: body.en && body.en !== body.text ? phiFilter(body.en).text : undefined };
  if (redacted.length) {
    db().stats.phiRedactions += redacted.length;
    audit("system", "phi.redacted", `Removed ${redacted.join(", ")} from outbound text`, m.id);
  }
  if (m.consent.sms !== "opted_in" && !o.bypassConsent) {
    message.status = "suppressed";
    audit("system", "sms.suppressed", `No SMS consent (${m.consent.sms}). Message not sent`, m.id);
  } else if (o.initiated && inQuietHours(now())) {
    message.status = "queued";
    const when = nextSendWindow(now()).toISOString();
    db().outbox.push({ id: newId(), memberId: m.id, messageId: message.id, notBefore: when });
    audit("system", "sms.queued", `Quiet hours (8pm–8am ET). Queued until ${when}`, m.id);
  } else {
    message.status = "sent";
    m.lastOutboundAt = message.at;
    void deliver(m.phone, text);
  }
  db().messages.push(message);
  return message;
}

export async function flushOutbox() {
  const d = db();
  if (inQuietHours(now())) return 0;
  let n = 0;
  for (const o of [...d.outbox]) {
    if (new Date(o.notBefore) > now()) continue;
    const msgRec = d.messages.find((x) => x.id === o.messageId);
    const m = getMember(o.memberId);
    d.outbox = d.outbox.filter((x) => x.id !== o.id);
    if (!msgRec || !m) continue;
    if (m.consent.sms !== "opted_in") {
      msgRec.status = "suppressed";
      audit("system", "sms.suppressed", "Consent revoked while queued", m.id);
      continue;
    }
    msgRec.status = "sent";
    msgRec.at = iso();
    m.lastOutboundAt = msgRec.at;
    void deliver(m.phone, msgRec.text);
    n++;
  }
  return n;
}

/** One gentle nudge after 48h of silence mid-conversation. Never more. */
export async function nudges() {
  let n = 0;
  for (const m of db().members) {
    if (m.agentPaused || m.consent.sms !== "opted_in" || !["menu", "ask_activity", "ask_child_age", "confirm"].includes(m.step)) continue;
    const waiting = m.lastOutboundAt;
    if (!waiting || (m.lastInboundAt && m.lastInboundAt > waiting)) continue; // nothing asked, or ball is in our court
    if (ago(waiting, 48)) continue; // under 48h
    if (m.nudgedAt && m.nudgedAt >= waiting) continue; // already nudged since the last question
    await send(m, prompt(m), { author: "agent", initiated: true });
    m.nudgedAt = iso();
    audit("agent", "nudge", "48h without a reply. Re-sent the current question", m.id);
    n++;
  }
  return n;
}

export async function tick() {
  const sent = await flushOutbox();
  const nudged = await nudges();
  if (sent || nudged) save();
}

/** The question for the member's current step (used for re-prompts and nudges). */
function prompt(m: Member) {
  if (m.step === "ask_activity") return msg("ask_activity", m.lang, vars(m));
  if (m.step === "ask_child_age") return msg("ask_child_age", m.lang, vars(m));
  if (m.step === "confirm" && m.draft) {
    const s = statement(m.draft, m.lang);
    const c = msg("confirm", m.lang, vars(m, { statement: s.text }));
    return { text: c.text, en: msg("confirm", "en", vars(m, { statement: s.en })).text };
  }
  return msg("menu", m.lang, vars(m));
}

// ---------------------------------------------------------------- outreach

export async function startOutreach(m: Member, actor: string) {
  if (m.consent.sms !== "opted_in" || m.step !== "not_contacted") return false;
  await send(m, msg("intro", m.lang, vars(m)), { author: "agent", initiated: true });
  await send(m, msg("menu", m.lang, vars(m)), { author: "agent", initiated: true });
  m.step = "menu";
  audit(actor, "outreach.intro", `Intro + menu sent in ${LANGS[m.lang].label}${LANGS[m.lang].templates !== m.lang ? ` (using ${LANGS[m.lang].templates.toUpperCase()} templates)` : ""}`, m.id);
  if (LANGS[m.lang].interpreter) escalate(m, "interpreter", `${LANGS[m.lang].label} speaker: texts are a fallback; interpreter call recommended`);
  return true;
}

function escalate(m: Member, kind: NonNullable<Member["escalation"]>["kind"], reason: string) {
  m.escalation = { kind, reason, at: iso(), open: true };
  audit("agent", "escalation.open", reason, m.id);
}

// ---------------------------------------------------------------- inbound

export interface InboundResult {
  replies: Message[];
  engine: "claude" | "rules" | "keyword" | "none";
  notes: string[];
}

export async function handleInbound(memberId: string, text: string, media = 0): Promise<InboundResult> {
  const m = getMember(memberId);
  if (!m) throw new Error("unknown member");
  const body = media ? `${text} [${media} attachment${media > 1 ? "s" : ""}]` : text;
  const inbound: Message = { id: newId(), memberId, at: iso(), dir: "in", author: "member", text: body, notes: [] };
  db().messages.push(inbound);
  m.lastInboundAt = inbound.at;
  const notes = inbound.notes!;
  const replies: Message[] = [];
  const reply = async (b: { text: string; en?: string }) => replies.push(await send(m, b, { author: "agent" }));

  // 1. Carrier-mandated keywords, before any AI.
  const kw = keyword(text);
  if (kw === "stop") {
    m.consent = { sms: "opted_out", at: iso(), by: "Member (texted STOP)", method: "SMS keyword", unencryptedAck: m.consent.unencryptedAck };
    notes.push("Opt-out keyword: consent revoked");
    audit(m.name, "consent.opt_out", "Texted STOP", m.id);
    replies.push(await send(m, msg("stop", m.lang, vars(m)), { author: "system", bypassConsent: true }));
    save();
    return { replies, engine: "keyword", notes };
  }
  if (m.consent.sms === "opted_out") {
    if (kw === "start") {
      m.consent = { sms: "opted_in", at: iso(), by: "Member (texted START)", method: "SMS keyword", unencryptedAck: m.consent.unencryptedAck };
      notes.push("Re-subscribed via START");
      audit(m.name, "consent.opt_in", "Texted START", m.id);
      replies.push(await send(m, msg("start", m.lang, vars(m)), { author: "system" }));
    } else {
      notes.push("Member is opted out: no automated reply");
      audit("system", "sms.inbound_opted_out", "Message received from opted-out member; not answered automatically", m.id);
    }
    save();
    return { replies, engine: "keyword", notes };
  }
  if (kw === "help") {
    await reply(msg("help", m.lang, vars(m)));
    save();
    return { replies, engine: "keyword", notes: ["HELP keyword"] };
  }
  if (kw === "agent") {
    notes.push("Asked for a person");
    escalate(m, "person", "Member asked for a person");
    m.step = "with_navigator";
    await reply(msg("handoff", m.lang, vars(m)));
    save();
    return { replies, engine: "keyword", notes };
  }

  // 2. Navigator owns the thread: no agent replies.
  if (m.agentPaused) {
    notes.push("Navigator has the thread: agent silent");
    audit("system", "sms.inbound_paused", "Inbound while navigator owns thread", m.id);
    save();
    return { replies, engine: "none", notes };
  }

  // 3. Understand.
  const month = askMonth();
  const { u, engine } = await understand(m, text, { step: m.step, month });
  if (u.englishGloss && m.lang !== "en") inbound.en = u.englishGloss;
  maybeSwitchLanguage(m, u, text, notes);

  await advance(m, u, month, notes, reply, inbound);
  save();
  return { replies, engine, notes };
}

function maybeSwitchLanguage(m: Member, u: UnderstandingT, text: string, notes: string[]) {
  if (u.language === "other" || u.language === m.lang || text.trim().length < 10) return;
  if (LANGS[u.language as Lang].templates === LANGS[m.lang].templates) return;
  const from = m.lang;
  m.lang = u.language as Lang;
  notes.push(`Language switched ${LANGS[from].label} → ${LANGS[m.lang].label}`);
  audit("agent", "member.language", `Detected ${LANGS[m.lang].label} (was ${LANGS[from].label})`, m.id);
}

type Reply = (b: { text: string; en?: string }) => Promise<unknown>;

async function askConfirm(m: Member, d: Draft, reply: Reply) {
  m.draft = d;
  m.step = "confirm";
  await reply(prompt(m));
}

async function advance(m: Member, u: UnderstandingT, month: string, notes: string[], reply: Reply, inbound: Message) {
  // Safety first.
  if (u.distress) {
    notes.push("Distress detected: urgent navigator call, 988 shared");
    escalate(m, "distress", "Member may be in crisis: call today");
    m.step = "with_navigator";
    await reply(msg("distress", m.lang, vars(m)));
    return;
  }
  if (u.renewalLetter && !m.renewalNoticeDate) {
    m.renewalNoticeDate = now().toISOString().slice(0, 10);
    notes.push("Renewal notice reported: 45-day window starts");
    audit("agent", "renewal.notice", "Member reported MassHealth renewal letter", m.id);
    await reply(msg("renewal_notice", m.lang, vars(m)));
  }

  // Confirmation step: only YES creates an attestation.
  if (m.step === "confirm" && m.draft) {
    if (u.yes) {
      const att = attest(m, m.draft, inbound.id);
      notes.push(`Member confirmed: attestation ${att.id.slice(0, 8)} recorded`);
      m.draft = undefined;
      m.step = "done";
      await reply(msg("attested", m.lang, vars(m)));
      return;
    }
    if (u.no) {
      notes.push("Member rejected statement: re-asking");
      m.draft = undefined;
      m.step = "menu";
      const f = msg("fix", m.lang), mn = msg("menu", m.lang, vars(m));
      await reply({ text: `${f.text} ${mn.text}`, en: `${f.en} ${mn.en}` });
      return;
    }
    // Anything else with new facts falls through and replaces the draft; otherwise re-ask.
    if (!(u.hours || u.income || u.childAge !== null || u.pregnant || u.activity === "school")) {
      await reply(prompt(m));
      return;
    }
  }

  // Facts first, menu second: people answer out of order.
  if (u.pregnant || u.menuChoice === 4) {
    notes.push("Pregnant/postpartum: exemption statement");
    return askConfirm(m, { kind: "exemption", exemption: "pregnant_postpartum" }, reply);
  }
  if (u.healthCondition || u.menuChoice === 3) {
    notes.push("Health condition: medical frailty form with navigator");
    escalate(m, "health", "Reports a health condition. Complete Medical Frailty Self Attestation Form together");
    m.step = "with_navigator";
    await reply(msg("health", m.lang, vars(m)));
    return;
  }
  if (u.caresForDisabledAdult || (u.childAge !== null && u.childAge <= 13)) {
    notes.push(u.caresForDisabledAdult ? "Cares for disabled adult: caretaker exemption" : `Child age ${u.childAge} (≤13): caretaker exemption`);
    return askConfirm(m, { kind: "exemption", exemption: "caretaker" }, reply);
  }
  if (u.childAge !== null && u.childAge > 13) {
    notes.push(`Child age ${u.childAge}: not an exemption alone`);
    m.step = "menu";
    await reply(msg("child_over", m.lang, vars(m)));
    return;
  }
  if (u.activity === "school") {
    m.activities.push({ month, type: "school", source: "sms", messageId: inbound.id });
    notes.push(`${month}: half-time school`);
    return askConfirm(m, { kind: "activity", activity: "school", month }, reply);
  }
  if (u.hours || u.income) {
    const d: Draft = { kind: "activity", activity: u.activity ?? "work", month, hours: u.hours ?? undefined, income: u.income ?? undefined, employer: u.employer ?? undefined };
    const prior = m.activities.findIndex((a) => a.month === month && a.type === d.activity && a.source === "sms");
    const act = { month, type: d.activity!, hours: d.hours, income: d.income, employer: d.employer, source: "sms" as const, messageId: inbound.id };
    if (prior >= 0) m.activities.splice(prior, 1, act);
    else m.activities.push(act);
    const ok = qualifies(d);
    notes.push(`${month}: ${d.activity}${d.hours ? `, ${d.hours} hrs` : ""}${d.income ? `, $${d.income}` : ""}${d.employer ? ` (${d.employer})` : ""}${ok ? ": qualifies" : ": short"}`);
    if (ok) return askConfirm(m, d, reply);
    m.step = "menu";
    await reply(msg("short", m.lang, vars(m)));
    return;
  }
  if (u.menuChoice === 1) {
    m.step = "ask_activity";
    notes.push("Menu 1: asking hours/earnings");
    await reply(msg("ask_activity", m.lang, vars(m)));
    return;
  }
  if (u.menuChoice === 2) {
    m.step = "ask_child_age";
    notes.push("Menu 2: asking child's age");
    await reply(msg("ask_child_age", m.lang, vars(m)));
    return;
  }
  if (u.menuChoice === 5) {
    notes.push("Not sure: navigator call");
    escalate(m, "other", "Member isn't sure which option fits. Screen by phone");
    m.step = "with_navigator";
    await reply(msg("handoff", m.lang, vars(m)));
    return;
  }
  if (u.answer) {
    notes.push(`Answered question: ${u.question ?? ""}`);
    await reply({ text: u.answer, en: u.question ? `(answer to: ${u.question})` : undefined });
    await reply(prompt(m));
    return;
  }
  if (u.renewalLetter) return; // already answered above
  notes.push("Not understood: re-prompting");
  const sorry = msg("didnt_get", m.lang), p = prompt(m);
  await reply({ text: `${sorry.text} ${p.text}`, en: `${sorry.en} ${p.en ?? ""}` });
}

function attest(m: Member, d: Draft, confirmMessageId: string): Attestation {
  const s = statement(d, m.lang);
  const confirmedAt = iso();
  const att: Attestation = {
    id: newId(),
    kind: d.kind,
    month: d.month,
    exemption: d.exemption,
    statement: s.text,
    statementEn: s.en,
    lang: m.lang,
    createdAt: confirmedAt,
    confirmedAt,
    confirmMessageId,
    sha256: sha256(JSON.stringify({ memberId: m.id, statement: s.text, confirmedAt, confirmMessageId })),
    filing: { status: "ready" },
  };
  m.attestations.push(att);
  audit(m.name, "attestation.confirmed", `"${s.en}" (${LANGS[m.lang].label}, reply ${confirmMessageId.slice(0, 8)})`, m.id);
  return att;
}

// ---------------------------------------------------------------- navigator actions

export function takeOver(m: Member, nav: string) {
  m.agentPaused = true;
  audit(nav, "thread.take_over", "Navigator took over; agent paused", m.id);
}
export function handBack(m: Member, nav: string) {
  m.agentPaused = false;
  if (m.step === "with_navigator") m.step = "menu";
  audit(nav, "thread.hand_back", "Agent resumed", m.id);
}

export async function navigatorSend(m: Member, nav: string, text: string) {
  const recent = ago(m.lastInboundAt, 24);
  const out = await send(m, { text }, { author: "navigator", authorName: nav, initiated: !recent });
  audit(nav, "sms.navigator", `Sent (${out.status})`, m.id);
  return out;
}

export async function fileAttestation(m: Member, attId: string, nav: string, channel: string, confirmation: string, authorized: boolean) {
  const a = m.attestations.find((x) => x.id === attId);
  if (!a) return "Attestation not found";
  if (!authorized) return "Member authorization is required before filing (CAC designation + spoken authorization, or an authorized representative form).";
  if (!confirmation.trim()) return "Enter the MassHealth confirmation number or reference.";
  a.filing = { status: "filed", filedAt: iso(), filedBy: nav, channel, confirmation: confirmation.trim(), authorization: "CAC designation on file + spoken authorization confirmed by navigator" };
  audit(nav, "filing.filed", `${channel} · ${confirmation.trim()} · attestation ${a.id.slice(0, 8)}`, m.id);
  if (m.escalation?.open && m.escalation.kind !== "distress") m.escalation.open = false;
  await send(m, msg("filed", m.lang, vars(m, { date: dateLabel(iso(), m.lang) })), { author: "agent", initiated: true });
  return null;
}

/** Navigator completed the Medical Frailty Self Attestation Form with the member by phone. */
export async function fileFrailtyForm(m: Member, nav: string, confirmation: string, authorized: boolean) {
  if (!authorized) return "Member must authorize and personally attest on the call.";
  if (!confirmation.trim()) return "Enter the MassHealth confirmation number or reference.";
  const statementEn = "Member completed the MassHealth Medical Frailty Self Attestation Form by phone with a certified navigator.";
  const at = iso();
  m.attestations.push({ id: newId(), kind: "exemption", exemption: "medically_frail", statement: statementEn, statementEn, lang: m.lang, createdAt: at, confirmedAt: at, confirmMessageId: "phone", sha256: sha256(JSON.stringify({ memberId: m.id, statementEn, at, nav })), filing: { status: "filed", filedAt: at, filedBy: nav, channel: "Medical Frailty Self Attestation Form (phone with member)", confirmation: confirmation.trim(), authorization: "Spoken authorization on recorded call" } });
  if (m.escalation) m.escalation = { ...m.escalation, open: false, resolvedNote: "Frailty form filed" };
  m.step = "done";
  m.agentPaused = false;
  audit(nav, "filing.frailty_form", `Medical frailty self-attestation filed · ${confirmation.trim()}`, m.id);
  await send(m, msg("filed", m.lang, vars(m, { date: dateLabel(at, m.lang) })), { author: "agent", initiated: true });
  return null;
}

export function resolveEscalation(m: Member, nav: string, note: string) {
  if (!m.escalation) return;
  m.escalation = { ...m.escalation, open: false, resolvedNote: note };
  if (m.step === "with_navigator") m.step = "menu";
  audit(nav, "escalation.resolved", note || "Resolved", m.id);
}

export function recordConsent(m: Member, nav: string, method: string, ack: boolean) {
  if (!ack) return "The member must acknowledge that texts are not encrypted (HIPAA right to unencrypted communication).";
  if (m.consent.sms === "opted_out" && !/written|signed/i.test(method)) return "This member texted STOP. Only new written consent (or the member texting START) can re-enable texts.";
  m.consent = { sms: "opted_in", at: iso(), by: nav, method, unencryptedAck: true };
  audit(nav, "consent.opt_in", method, m.id);
  return null;
}

export function setLanguage(m: Member, nav: string, lang: Lang) {
  audit(nav, "member.language", `${LANGS[m.lang].label} → ${LANGS[lang].label}`, m.id);
  m.lang = lang;
}

export function addClinicianNote(m: Member, clinician: string) {
  m.clinicianNote = { by: clinician, at: iso() };
  audit(clinician, "clinical.frailty_documented", "Frailty documented in chart (2028 readiness: self-attestation limits)", m.id);
}

export function completeRenewal(m: Member, nav: string) {
  m.renewalNoticeDate = undefined;
  audit(nav, "renewal.completed", "Renewal submitted with member", m.id);
}

