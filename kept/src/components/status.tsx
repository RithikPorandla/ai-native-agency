import type { Status } from "@/lib/rules";

const STYLE: Record<Status, string> = {
  exempt: "bg-sky-50 text-sky-800 ring-sky-200",
  compliant: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  on_track: "bg-lime-50 text-lime-800 ring-lime-200",
  at_risk: "bg-amber-50 text-amber-800 ring-amber-200",
  noncompliant: "bg-red-50 text-red-800 ring-red-200",
  unknown: "bg-stone-100 text-stone-700 ring-stone-200",
};
export const LABEL: Record<Status, string> = { exempt: "Exempt", compliant: "Compliant", on_track: "On track", at_risk: "At risk", noncompliant: "Cure window", unknown: "Not screened" };

export function StatusPill({ status }: { status: Status }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLE[status]}`}>{LABEL[status]}</span>;
}

export const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
