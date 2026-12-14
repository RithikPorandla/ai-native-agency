import { STATUS_META, type Status } from "@/lib/policy";
import { LANGS, type Lang } from "@/lib/types";

const TONES: Record<string, string> = {
  red: "bg-red-50 text-red-700 ring-red-600/15",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
  sky: "bg-sky-50 text-sky-700 ring-sky-600/15",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  stone: "bg-stone-100 text-stone-600 ring-stone-500/15",
};

export function StatusPill({ status, size = "sm" }: { status: Status; size?: "sm" | "md" }) {
  const meta = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset ${TONES[meta.tone]} ${size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {meta.label}
    </span>
  );
}

export function LangBadge({ lang }: { lang: Lang }) {
  const l = LANGS[lang];
  return (
    <span title={l.note} className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${l.interpreter ? "bg-orange-50 text-orange-700" : "bg-stone-100 text-stone-600"}`}>
      {l.native}
      {l.interpreter && " · interpreter"}
    </span>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-stone-200 bg-white ${className}`}>
      {title && (
        <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">{title}</h2>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Button({ children, variant = "primary", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  const v = {
    primary: "bg-teal-700 text-white hover:bg-teal-800 shadow-sm",
    secondary: "bg-white text-stone-700 ring-1 ring-inset ring-stone-300 hover:bg-stone-50",
    danger: "bg-white text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-50",
    ghost: "text-stone-600 hover:bg-stone-100",
  }[variant];
  return <button {...p} className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 ${v} ${p.className ?? ""}`}>{children}</button>;
}

export const inputCls = "w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15";

export const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
export const maskId = (id: string) => "•••• " + id.slice(-4);
export const maskPhone = (p: string) => `(•••) •••-${p.slice(-4)}`;

export function fmtTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
export function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(new Date(iso.slice(0, 10) + "T12:00:00Z"));
}
