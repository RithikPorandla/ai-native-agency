import Link from "next/link";
import { KEYWORDS, QUIET } from "@/lib/compliance";
import { tick } from "@/lib/flow";
import { RULESET } from "@/lib/policy";
import { smsLive } from "@/lib/sms";
import { db, getMember } from "@/lib/store";
import { LANGS, type Lang } from "@/lib/types";
import { Card, fmtTime } from "@/components/ui";

const CHECKLIST: { item: string; why: string; done: boolean }[] = [
  { item: "BAA signed with SMS provider (Twilio) and LLM provider", why: "Texts and transcripts are PHI. Use zero-data-retention for the LLM", done: false },
  { item: "10DLC brand + campaign registration (healthcare use case)", why: "Carriers block unregistered A2P traffic", done: false },
  { item: "Twilio Advanced Opt-Out enabled, mirrored in Kept", why: "STOP must work even if Kept is down", done: false },
  { item: "Navigators certified as MA Certified Application Counselors", why: "Required to complete and submit on a member's behalf", done: false },
  { item: "Spanish and Portuguese templates reviewed by certified translator", why: "Section 1557 language access; attestation text must be exact", done: false },
  { item: "Ruleset reviewed by MassHealth policy counsel", why: `Constants in ${RULESET.version} are from public mass.gov guidance`, done: false },
  { item: "Encryption at rest + access logging on production database", why: "HIPAA Security Rule", done: false },
  { item: "Retention policy for transcripts and attestations (e.g. 6 years)", why: "Audits of self-attested exemptions are expected after 2027", done: false },
  { item: "Opt-out, quiet hours, PHI filter, attestation hashing, audit log", why: "Built into the product and covered by tests", done: true },
];

export default async function Compliance() {
  await tick();
  const d = db();
  const members = d.members;
  const by = (s: string) => members.filter((m) => m.consent.sms === s).length;
  const attestations = members.flatMap((m) => m.attestations.map((a) => ({ m, a })));
  const escalations = members.filter((m) => m.escalation);
  const queued = d.messages.filter((x) => x.status === "queued").length;
  const suppressed = d.messages.filter((x) => x.status === "suppressed").length;
  const langCounts = (Object.keys(LANGS) as Lang[]).map((l) => ({ l, n: members.filter((m) => m.lang === l).length })).filter((x) => x.n);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Compliance</h1>
        <p className="mt-0.5 text-sm text-stone-500">What Kept enforces automatically, what it records, and what must be done before go-live.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Consent & opt-out">
          <Stat n={by("opted_in")} label="opted in" /> <Stat n={by("opted_out")} label="opted out" /> <Stat n={by("unknown")} label="not recorded" />
          <ul className="mt-3 space-y-1 text-xs text-stone-600">
            <li>• No text without recorded consent + unencrypted-SMS acknowledgment</li>
            <li>• STOP keywords in all languages, handled before any AI: <span className="text-stone-400">{KEYWORDS.stop.join(", ")}</span></li>
            <li>• After STOP: one confirmation, then silence. Staff can&apos;t re-enable without new written consent</li>
            <li>• {suppressed} message{suppressed === 1 ? "" : "s"} blocked for missing consent</li>
          </ul>
        </Card>
        <Card title="Quiet hours">
          <Stat n={queued} label="queued now" />
          <ul className="mt-3 space-y-1 text-xs text-stone-600">
            <li>• Messages Kept starts (outreach, reminders, filing confirmations) only go out {QUIET.end}:00 AM–{QUIET.start - 12}:00 PM ET</li>
            <li>• Replies to a member&apos;s own text go out immediately</li>
            <li>• At most one reminder after 48h of silence, never a second</li>
          </ul>
        </Card>
        <Card title="Minimum necessary (PHI)">
          <Stat n={d.stats.phiRedactions} label="redactions" />
          <ul className="mt-3 space-y-1 text-xs text-stone-600">
            <li>• Templates never include IDs, dates of birth or diagnoses</li>
            <li>• Every outbound text is scanned; SSNs, MassHealth IDs, DOBs and ICD codes are removed</li>
            <li>• Staff screens mask phone and MassHealth ID</li>
            <li>• The agent never asks for SSN, bank logins or documents by text</li>
          </ul>
        </Card>
        <Card title="Member attestation integrity">
          <Stat n={attestations.length} label="attestations" /> <Stat n={attestations.filter((x) => x.a.filing.status === "filed").length} label="filed" />
          <ul className="mt-3 space-y-1 text-xs text-stone-600">
            <li>• The member confirms an exact, templated statement in their language by replying YES</li>
            <li>• The AI never writes or confirms a statement for anyone</li>
            <li>• Each record stores the statement, the member&apos;s reply ID, time, and a SHA-256 hash</li>
            <li>• Only a certified navigator files, and only after recording the member&apos;s authorization</li>
          </ul>
        </Card>
        <Card title="Human oversight">
          <Stat n={escalations.filter((m) => m.escalation!.open).length} label="open escalations" /> <Stat n={escalations.filter((m) => !m.escalation!.open).length} label="resolved" />
          <ul className="mt-3 space-y-1 text-xs text-stone-600">
            <li>• AGENT/PERSONA/PESSOA hands off to a navigator instantly</li>
            <li>• Health conditions, &quot;not sure&quot;, interpreter needs and distress always go to a person</li>
            <li>• Distress triggers a same-day call and the 988 crisis line</li>
            <li>• A navigator can take over any thread; the agent stays silent until handed back</li>
          </ul>
        </Card>
        <Card title="Transparency">
          <ul className="space-y-1 text-xs text-stone-600">
            <li>• The first text says it&apos;s an automated assistant from the clinic</li>
            <li>• Navigator messages are signed with the navigator&apos;s name</li>
            <li>• The agent never promises coverage outcomes</li>
            <li>• Rules engine: <b>{RULESET.version}</b>{RULESET.reviewed ? " (reviewed)" : " (pending counsel review)"}</li>
            <li>• SMS transport: {smsLive() ? "Twilio (live)" : "simulated (demo)"}; inbound webhooks verified by Twilio signature</li>
          </ul>
        </Card>
      </div>

      <Card title="Language access">
        <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
          {(Object.keys(LANGS) as Lang[]).map((l) => (
            <div key={l} className="flex items-start justify-between gap-3 text-sm">
              <div>
                <span className="font-medium">{LANGS[l].label}</span>
                <span className="ml-1 text-xs text-stone-400">{(() => { const n = langCounts.find((x) => x.l === l)?.n ?? 0; return `${n} patient${n === 1 ? "" : "s"}`; })()}</span>
                <div className="text-xs text-stone-500">{LANGS[l].note}</div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${l === "en" ? "bg-teal-50 text-teal-700" : LANGS[l].interpreter ? "bg-orange-50 text-orange-700" : "bg-amber-50 text-amber-700"}`}>{l === "en" ? "Source" : LANGS[l].interpreter ? "Interpreter" : "Review pending"}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Go-live checklist">
        <ul className="divide-y divide-stone-100">
          {CHECKLIST.map((c) => (
            <li key={c.item} className="flex items-start gap-3 py-2 text-sm">
              <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${c.done ? "border-teal-600 bg-teal-600 text-white" : "border-stone-300"}`}>{c.done ? "✓" : ""}</span>
              <div><div className="font-medium">{c.item}</div><div className="text-xs text-stone-500">{c.why}</div></div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={`Audit log · ${d.audit.length} events`}>
        <table className="w-full text-xs">
          <thead className="text-left text-[11px] uppercase tracking-wider text-stone-400">
            <tr><th className="pb-2 pr-3 font-semibold">Time (ET)</th><th className="pb-2 pr-3 font-semibold">Actor</th><th className="pb-2 pr-3 font-semibold">Patient</th><th className="pb-2 pr-3 font-semibold">Action</th><th className="pb-2 font-semibold">Detail</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {d.audit.slice(0, 60).map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums text-stone-500">{fmtTime(e.at)}</td>
                <td className="py-1.5 pr-3">{e.actor}</td>
                <td className="py-1.5 pr-3">{e.memberId ? <Link href={`/members/${e.memberId}`} className="text-teal-700 hover:underline">{getMember(e.memberId)?.name}</Link> : ""}</td>
                <td className="py-1.5 pr-3 font-mono text-[11px] text-stone-600">{e.action}</td>
                <td className="py-1.5 text-stone-600">{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return <span className="mr-3 inline-block"><span className="text-xl font-semibold tabular-nums">{n}</span> <span className="text-xs text-stone-500">{label}</span></span>;
}
