import Link from "next/link";
import { roster, db, TODAY } from "@/lib/store";
import { STATE_CONFIG, type Status } from "@/lib/rules";
import { StatusPill, usd, LABEL } from "@/components/status";

export const dynamic = "force-dynamic";

const ORDER: Status[] = ["noncompliant", "at_risk", "unknown", "on_track", "exempt", "compliant"];

export default function Dashboard() {
  const rows = roster().sort((x, y) => ORDER.indexOf(x.a.status) - ORDER.indexOf(y.a.status) || x.a.daysToRenewal - y.a.daysToRenewal);
  const atRisk = rows.filter((r) => ["noncompliant", "at_risk", "unknown"].includes(r.a.status));
  const revenueAtRisk = rows.reduce((s, r) => s + r.a.revenueAtRisk, 0);
  const secured = rows.filter((r) => ["compliant", "exempt"].includes(r.a.status)).length;
  const counts = ORDER.map((s) => ({ s, n: rows.filter((r) => r.a.status === s).length }));
  // Extrapolate the demo cohort to the whole expansion-adult panel.
  const scale = db.org.members / rows.length;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-stone-500">Work requirements take effect Jan 1, 2027 · {Math.ceil((+new Date("2027-01-01") - +TODAY) / 86_400_000)} days</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Coverage at risk</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Patients needing action" value={String(atRisk.length)} sub={`≈${Math.round(atRisk.length * scale).toLocaleString()} across the panel`} tone="amber" />
        <Stat label="Revenue at risk (annual)" value={usd(revenueAtRisk)} sub={`≈${usd(revenueAtRisk * scale)} across the panel`} tone="red" />
        <Stat label="Secured (compliant + exempt)" value={`${secured}/${rows.length}`} sub="Filed or auto-file at renewal" tone="emerald" />
        <Stat label="Filings queued" value={String(db.submissions.filter((s) => s.status === "queued").length)} sub={`${db.submissions.length} total to state portals`} />
      </div>

      <div className="flex flex-wrap gap-2">
        {counts.map(({ s, n }) => (
          <span key={s} className="rounded-md border border-stone-200 bg-white px-3 py-1.5 text-sm">
            <span className="font-semibold">{n}</span> <span className="text-stone-500">{LABEL[s]}</span>
          </span>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Why</th>
              <th className="px-4 py-3">Agent&apos;s next action</th>
              <th className="px-4 py-3 text-right">Renewal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map(({ member: m, a }) => (
              <tr key={m.id} className="hover:bg-stone-50">
                <td className="px-4 py-3">
                  <Link href={`/members/${m.id}`} className="font-medium text-emerald-800 hover:underline">{m.name}</Link>
                  <div className="text-xs text-stone-500">{STATE_CONFIG[m.state].name} · age {m.age}</div>
                </td>
                <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                <td className="px-4 py-3 text-stone-700">{a.headline}{a.cureDeadline && <div className="text-xs font-medium text-red-700">Cure by {a.cureDeadline}</div>}</td>
                <td className="max-w-xs px-4 py-3 text-stone-600">{a.nextAction}</td>
                <td className="px-4 py-3 text-right tabular-nums text-stone-600">{a.daysToRenewal}d</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "amber" | "red" | "emerald" }) {
  const c = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : tone === "emerald" ? "text-emerald-700" : "text-stone-900";
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${c}`}>{value}</div>
      <div className="mt-1 text-xs text-stone-500">{sub}</div>
    </div>
  );
}
