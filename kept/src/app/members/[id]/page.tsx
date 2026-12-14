import Link from "next/link";
import { notFound } from "next/navigation";
import { assess, EXEMPTIONS, HOURS_REQUIRED, INCOME_REQUIRED, inPeriod, qualifies, STATUS_META } from "@/lib/policy";
import { statement } from "@/lib/i18n";
import { tick } from "@/lib/flow";
import { CLINIC, db, getMember, now } from "@/lib/store";
import { LANGS, type Lang, type Member } from "@/lib/types";
import { Phone } from "@/components/phone";
import { Button, Card, LangBadge, StatusPill, fmtDate, fmtTime, inputCls, maskId, maskPhone } from "@/components/ui";
import * as A from "@/app/actions";

export default async function MemberPage({ params, searchParams }: { params: { id: string }; searchParams: { err?: string } }) {
  await tick();
  const m = getMember(params.id);
  if (!m) notFound();
  const t = now();
  const a = assess(m, t);
  const messages = db().messages.filter((x) => x.memberId === m.id);
  const events = db().audit.filter((e) => e.memberId === m.id).slice(0, 14);
  const ready = m.attestations.filter((x) => x.filing.status === "ready");
  const first = m.name.split(" ")[0];
  const Hidden = () => <input type="hidden" name="memberId" value={m.id} />;

  return (
    <div className="mx-auto max-w-[1280px]">
      <Link href="/" className="text-sm text-stone-500 hover:text-stone-800">← Worklist</Link>
      <header className="mb-5 mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{m.name}</h1>
            <LangBadge lang={m.lang} />
          </div>
          <p className="mt-0.5 text-sm text-stone-500">MassHealth CarePlus · age {m.age} · renewal {fmtDate(m.nextRenewal)}</p>
        </div>
        <div className="text-right">
          <StatusPill status={a.status} size="md" />
          <p className="mt-1 max-w-md text-sm text-stone-600">{a.headline}</p>
        </div>
      </header>

      {searchParams.err && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{searchParams.err}</div>}

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)_290px]">
        <Phone memberId={m.id} firstName={first} clinic={CLINIC.short} lang={LANGS[m.lang].templates} messages={messages} notes />

        <div className="space-y-4">
          <section className="rounded-xl border border-stone-200 bg-white">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-4 py-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Next step · {STATUS_META[a.status].owner}</div>
                <div className="mt-0.5 font-medium">{a.next}</div>
              </div>
              {a.due && a.status !== "covered" && <div className={`whitespace-nowrap text-right text-sm ${(a.daysLeft ?? 99) <= 30 ? "font-semibold text-red-700" : "text-stone-500"}`}>Due {fmtDate(a.due)}<div className="text-xs font-normal">{a.daysLeft} days</div></div>}
            </div>
            <div className="space-y-4 p-4">
              {ready.map((att) => (
                <form key={att.id} action={A.fileAttestation} className="space-y-3">
                  <Hidden />
                  <input type="hidden" name="attId" value={att.id} />
                  <Statement text={att.statement} en={att.statementEn} lang={att.lang} meta={`${first} replied "${messages.find((x) => x.id === att.confirmMessageId)?.text ?? "YES"}" · ${fmtTime(att.confirmedAt)} · sha256 ${att.sha256.slice(0, 12)}…`} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-xs text-stone-600">How you filed
                      <select name="channel" className={`${inputCls} mt-1`} defaultValue="MassHealth online, with member on phone">
                        <option>MassHealth online, with member on phone</option>
                        <option>MassHealth Customer Service call, member on the line</option>
                        <option>In person at {CLINIC.short}</option>
                        <option>Paper form, signed by member</option>
                      </select>
                    </label>
                    <label className="text-xs text-stone-600">MassHealth confirmation / reference
                      <input name="confirmation" placeholder="e.g. MH-4Q8T2" className={`${inputCls} mt-1`} />
                    </label>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-stone-600">
                    <input type="checkbox" name="authorized" className="mt-0.5 accent-teal-700" />
                    <span>I&apos;m a Certified Application Counselor with a designation form on file for {first}, and {first} gave spoken authorization to submit this today. (Or an Authorized Representative Designation form is on file.)</span>
                  </label>
                  <Button>Mark filed &amp; text {first}</Button>
                </form>
              ))}

              {a.status === "needs_navigator" && m.escalation && (
                <div className="space-y-3">
                  <div className={`rounded-lg px-3 py-2 text-sm ${m.escalation.kind === "distress" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"}`}>
                    <span className="font-medium">{m.escalation.reason}</span>
                    <span className="ml-1 text-xs opacity-70">· {fmtTime(m.escalation.at)}</span>
                    {m.escalation.kind === "interpreter" && <div className="mt-1 text-xs">Use the clinic&apos;s phone interpreter line. Screen with the same 5 questions, then file by phone.</div>}
                  </div>
                  {m.escalation.kind === "health" && (
                    <form action={A.fileFrailty} className="space-y-2 rounded-lg border border-stone-200 p-3">
                      <Hidden />
                      <div className="text-sm font-medium">Medical Frailty Self Attestation Form</div>
                      <p className="text-xs text-stone-500">In 2027 MassHealth needs no doctor&apos;s note: {first} self-attests on the form. Fill it out together by phone, then record the reference here.</p>
                      <input name="confirmation" placeholder="MassHealth confirmation / reference" className={inputCls} />
                      <label className="flex items-start gap-2 text-xs text-stone-600"><input type="checkbox" name="authorized" className="mt-0.5 accent-teal-700" /><span>{first} personally attested on the call and authorized submission.</span></label>
                      <Button>Record frailty form filed</Button>
                    </form>
                  )}
                  <form action={A.resolveEscalation} className="flex gap-2">
                    <Hidden />
                    <input name="note" placeholder="Outcome note (e.g. called, will text hours)" className={inputCls} />
                    <Button variant="secondary">Resolve</Button>
                  </form>
                </div>
              )}

              {a.status === "renewal_due" && (
                <div className="space-y-2 text-sm">
                  <p>{first} reported a <b>blue-envelope renewal notice</b> on {fmtDate(m.renewalNoticeDate!)}. MassHealth usually allows 45 days. Complete it together, including the work-rule questions.</p>
                  {m.step === "confirm" && m.draft && <Statement text={statement(m.draft, m.lang).text} en={statement(m.draft, m.lang).en} lang={m.lang} meta={`Waiting for ${first} to reply YES or NO`} pending />}
                  <form action={A.completeRenewal}><Hidden /><Button variant="secondary">Renewal submitted with {first}</Button></form>
                </div>
              )}

              {a.status === "not_started" && (
                <form action={A.outreachOne} className="flex items-center justify-between gap-3 text-sm">
                  <Hidden />
                  <span className="text-stone-600">Consent is on file. The agent will introduce itself in {LANGS[m.lang].label} and start screening.</span>
                  <Button>Send intro text</Button>
                </form>
              )}

              {(a.status === "no_consent" || a.status === "unreachable") && (
                <p className="text-sm text-stone-600">
                  {a.status === "unreachable" ? `${first} texted STOP on ${fmtDate(m.consent.at!)}. Kept will not text again unless ${first} texts START or signs new written consent. Call or mail instead.` : `Kept can't text ${first} until consent is recorded (right panel). Ask at the next visit or by phone${LANGS[m.lang].interpreter ? " with an interpreter" : ""}.`}
                </p>
              )}

              {(a.status === "in_conversation" || a.status === "short") && (
                <div className="space-y-2 text-sm text-stone-600">
                  <p>The agent is talking with {first}. Step: <b className="text-stone-800">{stepLabel(m)}</b>. {m.nudgedAt ? "One reminder already sent." : "If there's no reply in 48 hours it sends one reminder, then stops."}</p>
                  {m.step === "confirm" && m.draft && <Statement text={statement(m.draft, m.lang).text} en={statement(m.draft, m.lang).en} lang={m.lang} meta={`Waiting for ${first} to reply YES or NO`} pending />}
                </div>
              )}

              {a.status === "covered" && (
                <p className="text-sm text-stone-600">Nothing to do until the next renewal ({fmtDate(m.nextRenewal)}). The agent will check in before then.</p>
              )}
            </div>
          </section>

          <Card title="Conversation">
            {m.agentPaused ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-teal-800">You have this thread. The agent is paused.</span>
                  <form action={A.handBack}><Hidden /><Button variant="ghost">Hand back to agent</Button></form>
                </div>
                <form action={A.navigatorSend} className="space-y-2">
                  <Hidden />
                  <textarea name="text" rows={3} placeholder={`Message ${first} as yourself (${LANGS[m.lang].label}). IDs, SSNs and diagnoses are removed automatically.`} className={inputCls} />
                  <div className="flex items-center justify-between text-[11px] text-stone-500">
                    <span>Signed as you. Quiet hours apply unless {first} texted in the last 24h.</span>
                    <Button>Send</Button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-stone-600">The agent is handling this thread. Taking over pauses it, and {first} sees messages signed with your name.</span>
                <form action={A.takeOver}><Hidden /><Button variant="secondary" disabled={m.consent.sms !== "opted_in"} className="whitespace-nowrap">Take over</Button></form>
              </div>
            )}
          </Card>

          <Card title={`Work rule record · period ${fmtDate(m.lastRenewal)} – ${fmtDate(m.nextRenewal)}`}>
            <p className="mb-3 text-xs text-stone-500">One qualifying month in the period is enough: {HOURS_REQUIRED} hrs of work, volunteering or training, ${INCOME_REQUIRED} earned, or half-time school. Or an exemption.</p>
            {m.attestations.length === 0 && m.activities.length === 0 && <p className="text-sm text-stone-400">Nothing reported yet.</p>}
            <ul className="space-y-2">
              {m.attestations.map((att) => (
                <li key={att.id} className="rounded-lg border border-stone-200 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{att.kind === "exemption" ? `Exemption: ${EXEMPTIONS[att.exemption!].label}` : `Attested ${att.month}`}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${att.filing.status === "filed" ? "bg-teal-50 text-teal-700" : "bg-violet-50 text-violet-700"}`}>{att.filing.status === "filed" ? `Filed · ${att.filing.confirmation}` : "Ready to file"}</span>
                  </div>
                  <p className="mt-1 text-stone-600">{att.statementEn}</p>
                  <p className="mt-1 text-[11px] text-stone-400">Confirmed {fmtTime(att.confirmedAt)}{att.filing.filedAt ? ` · filed ${fmtTime(att.filing.filedAt)} by ${att.filing.filedBy} via ${att.filing.channel}` : ""}</p>
                </li>
              ))}
              {m.activities.map((x, i) => (
                <li key={i} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-sm">
                  <span>{x.month} · {x.type}{x.employer ? ` · ${x.employer}` : ""}</span>
                  <span className={qualifies(x) && inPeriod(m, x.month) ? "text-teal-700" : "text-amber-700"}>{x.type === "school" ? "half-time school" : `${x.hours ?? 0} hrs${x.income ? ` · $${x.income}` : ""}`} {qualifies(x) ? "✓" : "short"}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Patient">
            <dl className="space-y-1.5 text-sm">
              <Row k="Mobile" v={maskPhone(m.phone)} />
              <Row k="MassHealth ID" v={maskId(m.masshealthId)} />
              <Row k="Plan" v="CarePlus (expansion adult)" />
              <Row k="Period" v={`${fmtDate(m.lastRenewal)} → ${fmtDate(m.nextRenewal)}`} />
            </dl>
            <form action={A.setLanguage} className="mt-3 flex items-end gap-2">
              <Hidden />
              <label className="flex-1 text-xs text-stone-500">Language
                <select name="lang" defaultValue={m.lang} className={`${inputCls} mt-1`}>
                  {(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l}>{LANGS[l].label}</option>)}
                </select>
              </label>
              <Button variant="secondary">Save</Button>
            </form>
            <p className="mt-1.5 text-[11px] text-stone-400">{LANGS[m.lang].note}</p>
          </Card>

          <Card title="Text consent">
            <div className="text-sm">
              <div className={`font-medium ${m.consent.sms === "opted_in" ? "text-teal-700" : m.consent.sms === "opted_out" ? "text-red-700" : "text-stone-600"}`}>
                {m.consent.sms === "opted_in" ? "Opted in" : m.consent.sms === "opted_out" ? "Opted out (STOP)" : "Not recorded"}
              </div>
              {m.consent.at && <p className="mt-1 text-xs text-stone-500">{m.consent.method} · {m.consent.by} · {fmtTime(m.consent.at)}</p>}
              {m.consent.sms === "opted_in" && <p className="mt-1 text-xs text-stone-500">{m.consent.unencryptedAck ? "✓ Acknowledged texts aren't encrypted" : "⚠ Unencrypted-text acknowledgment missing"}</p>}
            </div>
            {m.consent.sms !== "opted_in" && (
              <form action={A.recordConsent} className="mt-3 space-y-2 border-t border-stone-100 pt-3">
                <Hidden />
                <select name="method" className={inputCls} defaultValue={m.consent.sms === "opted_out" ? "New signed written consent" : "Front desk, verbal + printed notice"}>
                  <option>Front desk, verbal + printed notice</option>
                  <option>Phone call with navigator</option>
                  <option>Front desk, verbal via interpreter</option>
                  <option>New signed written consent</option>
                </select>
                <label className="flex items-start gap-2 text-xs text-stone-600"><input type="checkbox" name="ack" className="mt-0.5 accent-teal-700" /><span>{first} was told texts aren&apos;t encrypted, may include MassHealth information, and agreed. They can text STOP anytime.</span></label>
                <Button variant="secondary" className="w-full">Record consent</Button>
              </form>
            )}
          </Card>

          {(m.escalation?.kind === "health" || m.attestations.some((x) => x.exemption === "medically_frail")) && (
            <Card title="2028 readiness">
              <p className="text-xs text-stone-500">From 2028, federal rules limit self-attestation. A clinician note in the chart now means the frailty exemption holds later.</p>
              {m.clinicianNote ? (
                <p className="mt-2 text-sm text-teal-700">✓ Documented by {m.clinicianNote.by}, {fmtTime(m.clinicianNote.at)}</p>
              ) : (
                <form action={A.clinicianNote} className="mt-2 flex gap-2"><Hidden /><input name="clinician" placeholder="Clinician name" className={inputCls} /><Button variant="secondary">Log</Button></form>
              )}
            </Card>
          )}

          <Card title="Activity">
            <ol className="space-y-2.5">
              {events.map((e) => (
                <li key={e.id} className="text-xs">
                  <div className="text-stone-700"><span className="font-medium">{e.actor}</span> · {e.action}</div>
                  <div className="text-stone-500">{e.detail}</div>
                  <div className="text-[10px] text-stone-400">{fmtTime(e.at)}</div>
                </li>
              ))}
              {events.length === 0 && <li className="text-xs text-stone-400">No activity yet</li>}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-2"><dt className="text-stone-500">{k}</dt><dd className="text-right font-medium text-stone-800">{v}</dd></div>;
}

function Statement({ text, en, lang, meta, pending }: { text: string; en: string; lang: Lang; meta: string; pending?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${pending ? "border-dashed border-stone-300 bg-stone-50" : "border-violet-200 bg-violet-50/50"}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">{pending ? "Statement sent for confirmation" : "Member attestation"} · {LANGS[lang].label}</div>
      <p className="mt-1 text-sm font-medium">&ldquo;{text}&rdquo;</p>
      {text !== en && <p className="mt-0.5 text-xs italic text-stone-500">{en}</p>}
      <p className="mt-1.5 text-[11px] text-stone-400">{meta}</p>
    </div>
  );
}

function stepLabel(m: Member) {
  return { not_contacted: "not contacted", menu: "choosing an option", ask_activity: "asked for hours or earnings", ask_child_age: "asked child's age", confirm: "confirming statement", done: "finished", with_navigator: "with navigator" }[m.step];
}
