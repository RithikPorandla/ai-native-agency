import Link from "next/link";
import { notFound } from "next/navigation";
import { assess, EXEMPTIONS, STATE_CONFIG, HOURS_REQUIRED, INCOME_EQUIVALENT } from "@/lib/rules";
import { db, member, TODAY } from "@/lib/store";
import { StatusPill, usd } from "@/components/status";
import { Thread } from "./thread";

export const dynamic = "force-dynamic";

export default function MemberPage({ params }: { params: { id: string } }) {
  const m = member(params.id);
  if (!m) notFound();
  const a = assess(m, TODAY);
  const cfg = STATE_CONFIG[m.state];
  const messages = db.messages.filter((x) => x.memberId === m.id);
  const subs = db.submissions.filter((s) => s.memberId === m.id);

  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-stone-500 hover:text-stone-800">← All patients</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{m.name}</h1>
          <p className="text-sm text-stone-500">{cfg.name} Medicaid · {m.medicaidId} · {m.phone} · renewal {m.nextRenewal} ({a.daysToRenewal}d)</p>
        </div>
        <div className="text-right">
          <StatusPill status={a.status} />
          <div className="mt-1 text-sm text-stone-600">{a.headline}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3"><Thread memberId={m.id} firstName={m.name.split(" ")[0]} initial={messages} /></div>

        <div className="space-y-4 lg:col-span-2">
          <Card title="Next action">
            <p className="text-sm">{a.nextAction}</p>
            {a.cureDeadline && <p className="mt-2 text-sm font-medium text-red-700">30-day cure deadline: {a.cureDeadline}</p>}
            {a.revenueAtRisk > 0 && <p className="mt-2 text-xs text-stone-500">Annual revenue at risk if coverage lapses: {usd(a.revenueAtRisk)}</p>}
          </Card>

          {m.exemption && (
            <Card title="Exemption">
              <p className="text-sm">{EXEMPTIONS[m.exemption.code].label}</p>
              <p className="mt-1 text-xs text-stone-500">Proof: {EXEMPTIONS[m.exemption.code].proof} · {m.exemption.verified ? "✅ on file" : "⏳ requested"}</p>
            </Card>
          )}

          <Card title={`Look-back (${m.seasonalWorker ? "6-mo average, seasonal" : `${cfg.lookbackMonths} mo, ${cfg.name} option`})`}>
            {a.months.length === 0 ? <p className="text-sm text-stone-500">Not applicable</p> : (
              <ul className="space-y-1.5 text-sm">
                {a.months.map((mo) => (
                  <li key={mo.month} className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-stone-500">{mo.month}</span>
                    <span className={mo.qualifies ? "text-emerald-700" : "text-amber-700"}>{mo.basis}{mo.qualifies && !mo.verified ? " · self-report" : ""}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-stone-500">Rule: {HOURS_REQUIRED} hrs/mo of work, volunteering, work program or half-time school, or ${INCOME_EQUIVALENT}/mo earned income.</p>
          </Card>

          <Card title="Evidence on file">
            {m.activities.length === 0 ? <p className="text-sm text-stone-500">None yet</p> : (
              <ul className="space-y-1 text-sm">
                {m.activities.map((x, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{x.month} · {x.source}</span>
                    <span className="shrink-0 text-stone-500">{x.hours ? `${x.hours}h` : ""}{x.grossIncome ? ` $${x.grossIncome}` : ""} {x.verified ? "📄" : "💬"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={`State filings · ${cfg.portal}`}>
            {subs.length === 0 ? <p className="text-sm text-stone-500">Nothing filed yet</p> : (
              <ul className="space-y-1 text-sm">
                {subs.map((s) => <li key={s.id} className="flex justify-between gap-2"><span>{s.kind}: {s.summary}</span><span className="text-stone-500">{s.status}</span></li>)}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      {children}
    </section>
  );
}
