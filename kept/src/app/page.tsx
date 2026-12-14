import Link from "next/link";
import { assess, GRACE_PERIOD_END, PROGRAM_START, SELF_ATTESTATION_UNTIL, STATUS_META, subjectToRule, type Status } from "@/lib/policy";
import { inQuietHours } from "@/lib/compliance";
import { tick } from "@/lib/flow";
import { CLINIC, db, now } from "@/lib/store";
import { Button, LangBadge, StatusPill, fmtDate, usd } from "@/components/ui";
import { outreachAll } from "./actions";

const VIEWS = {
  me: { label: "Needs me", match: (s: Status) => STATUS_META[s].owner === "Navigator" },
  agent: { label: "Agent working", match: (s: Status) => ["Agent", "Member"].includes(STATUS_META[s].owner) },
  covered: { label: "Covered", match: (s: Status) => s === "covered" },
  all: { label: "All", match: () => true },
} as const;
type View = keyof typeof VIEWS;

const daysTo = (iso: string, t: Date) => Math.ceil((+new Date(iso + "T12:00:00Z") - +t) / 86_400_000);

export default async function Worklist({ searchParams }: { searchParams: { view?: string } }) {
  await tick();
  const t = now();
  const view: View = (searchParams.view as View) in VIEWS ? (searchParams.view as View) : "me";
  const members = db().members.filter(subjectToRule);
  const rows = members.map((m) => ({ m, a: assess(m, t) })).sort((x, y) => STATUS_META[x.a.status].order - STATUS_META[y.a.status].order || (x.a.daysLeft ?? 999) - (y.a.daysLeft ?? 999));
  const shown = rows.filter((r) => VIEWS[view].match(r.a.status));

  const consented = members.filter((m) => m.consent.sms === "opted_in");
  const replied = members.filter((m) => db().messages.some((x) => x.memberId === m.id && x.dir === "in"));
  const attested = rows.filter((r) => r.m.attestations.length > 0);
  const filed = rows.filter((r) => r.a.status === "covered");
  const atRisk = rows.reduce((s, r) => s + r.a.revenueAtRisk, 0);
  const toContact = members.filter((m) => m.consent.sms === "opted_in" && m.step === "not_contacted");
  const quiet = inQuietHours(t);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">{CLINIC.name} · {CLINIC.city}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">Worklist</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Milestone label="Rule starts" date={PROGRAM_START} days={daysTo(PROGRAM_START, t)} />
          <Milestone label="MA grace period ends" date={GRACE_PERIOD_END} days={daysTo(GRACE_PERIOD_END, t)} strong />
          <Milestone label="Self-attestation allowed until" date={SELF_ATTESTATION_UNTIL} days={daysTo(SELF_ATTESTATION_UNTIL, t)} />
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="CarePlus patients" value={members.length} sub={`${consented.length} consented to texts`} />
        <Kpi label="Replied" value={pct(replied.length, consented.length)} sub={`${replied.length} of ${consented.length} texted`} />
        <Kpi label="Attested or exempt" value={pct(attested.length, members.length)} sub={`${attested.length} patients, in their own words`} />
        <Kpi label="Filed with MassHealth" value={String(filed.length)} sub="Covered for this renewal" tone="good" />
        <Kpi label="Revenue at risk / yr" value={usd(atRisk)} sub="Until filed" tone="bad" />
      </div>

      {toContact.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3">
          <div className="text-sm">
            <span className="font-semibold">{toContact.length} patients consented but haven&apos;t heard from us.</span>{" "}
            <span className="text-stone-600">The agent introduces itself in their language, screens for exemptions first, then asks about hours.</span>
            {quiet && <span className="ml-1 text-indigo-700">It&apos;s quiet hours, so texts queue until 8:00 AM ET.</span>}
          </div>
          <form action={outreachAll}><Button>Send intro texts ({toContact.length})</Button></form>
        </div>
      )}

      <div>
        <div className="mb-3 flex gap-1 border-b border-stone-200">
          {(Object.keys(VIEWS) as View[]).map((v) => {
            const n = rows.filter((r) => VIEWS[v].match(r.a.status)).length;
            return (
              <Link key={v} href={v === "me" ? "/" : `/?view=${v}`} className={`-mb-px border-b-2 px-3 pb-2 text-sm font-medium ${view === v ? "border-teal-700 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"}`}>
                {VIEWS[v].label} <span className="ml-1 rounded-full bg-stone-100 px-1.5 text-xs text-stone-600">{n}</span>
              </Link>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          {shown.length === 0 ? (
            <div className="p-10 text-center text-sm text-stone-500">Nothing here. {view === "me" ? "The agent is handling everyone else." : ""}</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-stone-100 text-left text-[11px] uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Patient</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">What&apos;s going on</th>
                  <th className="px-4 py-2.5 font-semibold">Next</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {shown.map(({ m, a }) => (
                  <tr key={m.id} className="group relative hover:bg-stone-50/80">
                    <td className="px-4 py-3">
                      <Link href={`/members/${m.id}`} className="font-medium text-stone-900 after:absolute after:inset-0 group-hover:text-teal-800">{m.name}</Link>
                      <div className="mt-0.5 flex items-center gap-1.5"><LangBadge lang={m.lang} /><span className="text-xs text-stone-400">age {m.age}</span></div>
                    </td>
                    <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                    <td className="max-w-sm px-4 py-3 text-stone-700">{a.headline}</td>
                    <td className="max-w-xs px-4 py-3 text-stone-500">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-stone-400">{STATUS_META[a.status].owner}</span>
                      {a.next}
                    </td>
                    <td className={`whitespace-nowrap px-4 py-3 text-right tabular-nums ${a.status !== "covered" && (a.daysLeft ?? 99) <= 30 ? "font-semibold text-red-700" : "text-stone-500"}`}>
                      {a.due ? fmtDate(a.due) : ""}
                      <div className="text-xs font-normal text-stone-400">{a.daysLeft}d</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + "%" : "–");

function Kpi({ label, value, sub, tone }: { label: string; value: string | number; sub: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${tone === "good" ? "text-teal-700" : tone === "bad" ? "text-red-700" : ""}`}>{value}</div>
      <div className="mt-0.5 text-xs text-stone-500">{sub}</div>
    </div>
  );
}

function Milestone({ label, date, days, strong }: { label: string; date: string; days: number; strong?: boolean }) {
  return (
    <div className={`rounded-lg border px-2.5 py-1.5 ${strong ? "border-amber-300 bg-amber-50" : "border-stone-200 bg-white"}`}>
      <div className="text-stone-500">{label}</div>
      <div className="font-medium text-stone-800">{fmtDate(date)} <span className="font-normal text-stone-500">· {days}d</span></div>
    </div>
  );
}
