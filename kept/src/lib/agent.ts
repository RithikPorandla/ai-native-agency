import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { assess, EXEMPTIONS, INCOME_EQUIVALENT, STATE_CONFIG, type Activity, type ExemptionCode, type Member } from "./rules";
import { db, TODAY, type Message } from "./store";

const EXEMPTION_CODES = Object.keys(EXEMPTIONS) as [ExemptionCode, ...ExemptionCode[]];

const Extraction = z.object({
  activities: z.array(
    z.object({
      month: z.string().describe("YYYY-MM the activity happened in"),
      type: z.enum(["work", "community_service", "work_program", "education_half_time"]),
      hours: z.number().nullable(),
      grossIncome: z.number().nullable(),
      source: z.string().describe("Short provenance, e.g. 'Pay stub: Kroger' or 'Self-report: cash yard work'"),
      documentAttached: z.boolean().describe("True only if a photo/file of a stub, screenshot, letter or form backs this"),
    })
  ),
  possibleExemption: z.enum(EXEMPTION_CODES).nullable(),
  exemptionProofProvided: z.boolean(),
  noticeOfNoncomplianceDate: z.string().nullable().describe("YYYY-MM-DD if the member mentions a state notice/letter, else null"),
  escalateToHuman: z.boolean().describe("True if distress, confusion about a legal notice with <10 days left, or anything outside Medicaid paperwork"),
  reply: z.string().describe("SMS reply to the member: ≤320 chars, plain, warm, 6th-grade reading level, one clear ask"),
});
type ExtractionT = z.infer<typeof Extraction>;

const SYSTEM = `You are Kept, a text-message agent that helps Medicaid expansion adults keep their coverage under the 2027 community-engagement rules (80 hrs/month of work, volunteering, work program or half-time school, OR $${INCOME_EQUIVALENT}/month earned income, unless exempt).

Your job on each inbound text:
1. Extract any qualifying activity (hours, income, school) with the month it happened. Cash and gig work count. If only income is given, leave hours null.
2. Screen for exemptions FIRST. Many people who are "short" on hours are actually exempt: ${Object.entries(EXEMPTIONS).map(([k, v]) => `${k} = ${v.label}`).join("; ")}.
3. Write ONE short SMS reply that asks for the single most valuable next piece of proof (a photo is better than typing).

Hard rules:
- Never tell someone they will definitely keep or lose coverage; say what you'll file and what's still needed.
- Never ask for SSN, bank logins or passwords by text.
- Do not invent numbers. If unsure, ask.
- The eligibility decision is made by a separate rules engine, not by you.`;

let client: Anthropic | null = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  return (client ??= new Anthropic());
}

async function extractWithClaude(member: Member, history: Message[], text: string): Promise<ExtractionT | null> {
  const c = getClient();
  if (!c) return null;
  const a = assess(member, TODAY);
  const context = {
    today: TODAY.toISOString().slice(0, 10),
    member: { firstName: member.name.split(" ")[0], age: member.age, state: STATE_CONFIG[member.state].name, nextRenewal: member.nextRenewal, seasonalWorker: !!member.seasonalWorker, exemptionOnFile: member.exemption ?? null },
    currentAssessment: { status: a.status, headline: a.headline, missingProof: a.missingProof, gapHoursThisMonth: a.gapHours },
    recentThread: history.slice(-8).map((m) => `${m.direction === "in" ? "Member" : "Kept"}: ${m.text}`),
  };
  try {
    const res = await c.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(Extraction) },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `<context>${JSON.stringify(context)}</context>\n<inbound_sms>${text}</inbound_sms>` }],
    });
    if (res.stop_reason === "refusal") return null;
    return res.parsed_output ?? null;
  } catch (err) {
    if (err instanceof Anthropic.APIError) console.error(`[kept] Claude API ${err.status}: ${err.message}`);
    else console.error("[kept] extraction failed", err);
    return null;
  }
}

/** Deterministic fallback so the demo works with no API key. Deliberately conservative. */
export function extractHeuristic(member: Member, text: string): ExtractionT {
  const t = text.toLowerCase();
  const month = (() => {
    const names = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const idx = names.findIndex((n) => new RegExp(`\\b${n}`).test(t));
    const y = TODAY.getUTCFullYear();
    if (idx >= 0) return `${idx <= TODAY.getUTCMonth() ? y : y - 1}-${String(idx + 1).padStart(2, "0")}`;
    if (/last month/.test(t)) return new Date(Date.UTC(y, TODAY.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    return TODAY.toISOString().slice(0, 7);
  })();
  const doc = /\[(photo|pdf|image|file)/.test(t);
  const hours = Number(t.match(/(\d{1,3})\s*(hrs?|hours)/)?.[1] ?? NaN);
  const income = Number(t.match(/\$\s?(\d[\d,]*)/)?.[1]?.replace(/,/g, "") ?? NaN);
  const activities: ExtractionT["activities"] = [];
  if (/(college|school|class|credits|enrolled)/.test(t)) {
    activities.push({ month, type: "education_half_time", hours: null, grossIncome: null, source: doc ? "Enrollment document" : "Self-report: school", documentAttached: doc });
  } else if (!isNaN(hours) || !isNaN(income)) {
    const type = /(volunteer|food bank|church|shelter)/.test(t) ? "community_service" : "work";
    activities.push({ month, type, hours: isNaN(hours) ? null : hours, grossIncome: isNaN(income) ? null : income, source: doc ? "Pay document (photo)" : "Self-report", documentAttached: doc });
  }
  let possibleExemption: ExemptionCode | null = null;
  if (/(pregnan|due in|postpartum|just had a baby)/.test(t)) possibleExemption = "pregnant_postpartum";
  else if (/(my (son|daughter|kid|baby)|my kids|grandkid|take care of my (mom|dad|husband|wife))/.test(t)) possibleExemption = "caretaker_child_13_or_disabled";
  else if (/(disab|bipolar|depress|schizo|seizure|cancer|chemo|chronic|back problem|injur|see a doctor|rehab|recovery program|methadone|suboxone)/.test(t)) possibleExemption = /(rehab|recovery program|methadone|suboxone)/.test(t) ? "sud_treatment" : "medically_frail";
  else if (/(veteran|va rating)/.test(t)) possibleExemption = "disabled_veteran";
  else if (/(tribe|tribal|native american|ihs)/.test(t)) possibleExemption = "tribal_member";
  // Follow-up: a document sent while an exemption is pending is treated as that exemption's proof.
  if (!possibleExemption && doc && !activities.length && member.exemption && !member.exemption.verified) possibleExemption = member.exemption.code;
  const notice = /(letter|notice)/.test(t) ? TODAY.toISOString().slice(0, 10) : null;

  const first = member.name.split(" ")[0];
  let reply: string;
  if (possibleExemption && doc) reply = `Thank you ${first}! I've got the proof and I'm filing your exemption with the state now. You don't need to report hours. I'll text you when it's confirmed.`;
  else if (possibleExemption) reply = `Thanks ${first}. That may mean you don't have to meet the hours rule at all (${EXEMPTIONS[possibleExemption].label}). Can you text a photo of something that shows it? I'll file it for you.`;
  else if (activities.length && !doc) reply = `Got it, ${first}. I logged that. If you can, text a photo of a pay stub or app earnings screen for ${month}. That makes it stick with the state.`;
  else if (activities.length) reply = `Got it, thanks ${first}! I logged that for ${month}. I'll tell you if anything else is needed.`;
  else if (notice) reply = `Don't worry, ${first}. Letters like that usually give you 30 days to fix it. Did you work, volunteer or go to school last month? Rough hours are fine to start.`;
  else reply = `Hi ${first}, quick check: last month did you work (any job, gig or cash), volunteer, or take classes? Rough hours are fine.`;

  return { activities, possibleExemption, exemptionProofProvided: doc && !!possibleExemption, noticeOfNoncomplianceDate: notice, escalateToHuman: false, reply };
}

export interface InboundResult {
  engine: "claude" | "heuristic";
  reply: string;
  extracted: string[];
  statusBefore: string;
  statusAfter: string;
  queuedSubmission?: string;
  escalated: boolean;
}

/** Full loop: SMS in → extraction → evidence → deterministic re-assessment → reply (+ queue a state-portal filing). */
export async function handleInbound(memberId: string, text: string): Promise<InboundResult> {
  const m = db.members.find((x) => x.id === memberId);
  if (!m) throw new Error("unknown member");
  const history = db.messages.filter((x) => x.memberId === memberId);
  const before = assess(m, TODAY).status;

  const viaClaude = await extractWithClaude(m, history, text);
  const ex = viaClaude ?? extractHeuristic(m, text);

  const extracted: string[] = [];
  for (const a of ex.activities) {
    const act: Activity = { month: a.month, type: a.type, hours: a.hours ?? 0, grossIncome: a.grossIncome ?? undefined, source: a.source, verified: a.documentAttached };
    // A new report for the same month/type supersedes an earlier self-report (members restate, they don't add).
    const prior = m.activities.findIndex((x) => x.month === act.month && x.type === act.type && !x.verified);
    if (prior >= 0) m.activities.splice(prior, 1, act);
    else m.activities.push(act);
    extracted.push(`${a.month}: ${a.type.replace(/_/g, " ")}${a.hours ? `, ${a.hours} hrs` : ""}${a.grossIncome ? `, $${a.grossIncome}` : ""} (${a.documentAttached ? "document" : "self-report"})`);
  }
  if (ex.possibleExemption && (!m.exemption || m.exemption.code !== ex.possibleExemption || ex.exemptionProofProvided)) {
    m.exemption = { code: ex.possibleExemption, verified: ex.exemptionProofProvided, note: `From SMS ${TODAY.toISOString().slice(0, 10)}` };
    extracted.push(`Exemption: ${EXEMPTIONS[ex.possibleExemption].label}${ex.exemptionProofProvided ? " (proof attached)" : " (needs proof)"}`);
  }
  if (ex.noticeOfNoncomplianceDate && !m.noticeOfNoncomplianceDate) {
    m.noticeOfNoncomplianceDate = ex.noticeOfNoncomplianceDate;
    extracted.push(`State notice dated ${ex.noticeOfNoncomplianceDate}: 30-day cure clock started`);
  }

  const after = assess(m, TODAY);
  let queuedSubmission: string | undefined;
  if ((after.status === "exempt" || after.status === "compliant") && before !== after.status) {
    const kind = after.status === "exempt" ? "exemption" : "hours";
    queuedSubmission = `${kind} filing → ${STATE_CONFIG[m.state].portal}`;
    db.submissions.push({ id: `s${db.submissions.length + 1}`, memberId, at: TODAY.toISOString(), portal: STATE_CONFIG[m.state].portal, kind, status: "queued", summary: after.headline });
  }

  const now = new Date().toISOString();
  db.messages.push({ id: crypto.randomUUID(), memberId, at: now, direction: "in", text, extracted });
  db.messages.push({ id: crypto.randomUUID(), memberId, at: now, direction: "out", text: ex.reply });
  m.lastContact = TODAY.toISOString().slice(0, 10);

  return { engine: viaClaude ? "claude" : "heuristic", reply: ex.reply, extracted, statusBefore: before, statusAfter: after.status, queuedSubmission, escalated: ex.escalateToHuman };
}
