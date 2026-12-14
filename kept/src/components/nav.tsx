"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Worklist", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/compliance", label: "Compliance", icon: "M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6l7-3z" },
];

export function Nav({ counts }: { counts: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {ITEMS.map((i) => {
        const active = i.href === "/" ? path === "/" || path.startsWith("/members") : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium ${active ? "bg-white text-stone-900 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:bg-white/60"}`}>
            <svg viewBox="0 0 24 24" className={`h-4 w-4 ${active ? "text-teal-700" : "text-stone-400"}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={i.icon} /></svg>
            <span className="flex-1">{i.label}</span>
            {counts[i.href] ? <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white">{counts[i.href]}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
