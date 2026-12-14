import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";
import { CLINIC, NAVIGATORS, db, now } from "@/lib/store";
import { assess, STATUS_META } from "@/lib/policy";
import { inQuietHours } from "@/lib/compliance";
import { smsLive } from "@/lib/sms";
import { demoClock, demoReset } from "./actions";

export const metadata: Metadata = { title: "Kept · MassHealth work rule", description: "Keeps MassHealth patients covered under the 2027 work and education requirements." };
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const t = now();
  const needsMe = db().members.filter((m) => STATUS_META[assess(m, t).status].owner === "Navigator").length;
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(t);
  const quiet = inQuietHours(t);
  const nav = NAVIGATORS[0];

  return (
    <html lang="en">
      <body className="font-sans">
        <div className="flex min-h-screen">
          <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-stone-200 bg-stone-100/70 px-3 py-4">
            <div className="mb-6 flex items-center gap-2 px-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-teal-700 text-sm font-bold text-white">K</span>
              <div className="leading-tight">
                <div className="font-semibold tracking-tight">Kept</div>
                <div className="text-[11px] text-stone-500">MassHealth work rule</div>
              </div>
            </div>
            <Nav counts={{ "/": needsMe }} />
            <div className="mt-auto space-y-3">
              <div className="rounded-lg border border-dashed border-stone-300 p-2.5 text-[11px] text-stone-500">
                <div className="mb-1.5 font-semibold uppercase tracking-wider">Demo controls</div>
                <div>Clock: <span className="font-medium text-stone-700">{clock} ET</span>{quiet && <span className="ml-1 rounded bg-indigo-100 px-1 text-indigo-700">quiet hours</span>}</div>
                <div>SMS: <span className="font-medium text-stone-700">{smsLive() ? "Twilio live" : "simulated"}</span></div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[{ m: 60 * 11, l: "+11h" }, { m: 60 * 49, l: "+49h" }].map((b) => (
                    <form key={b.l} action={demoClock}><input type="hidden" name="minutes" value={b.m} /><button className="rounded border border-stone-300 bg-white px-1.5 py-0.5 hover:bg-stone-50">{b.l}</button></form>
                  ))}
                  <form action={demoReset}><button className="rounded border border-stone-300 bg-white px-1.5 py-0.5 hover:bg-stone-50">Reset</button></form>
                </div>
              </div>
              <div className="flex items-center gap-2 px-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-100 text-xs font-semibold text-teal-800">{nav.split(" ").map((s) => s[0]).join("")}</span>
                <div className="leading-tight">
                  <div className="text-sm font-medium">{nav}</div>
                  <div className="text-[11px] text-stone-500">Navigator (CAC) · {CLINIC.short}</div>
                </div>
              </div>
            </div>
          </aside>
          <main className="min-w-0 flex-1 px-8 py-7">{children}</main>
        </div>
      </body>
    </html>
  );
}
