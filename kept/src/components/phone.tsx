"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { demoReply } from "@/app/actions";
import type { Message } from "@/lib/types";

const QUICK: Record<string, string[]> = {
  en: ["1", "I work at Market Basket about 25 hrs a week", "YES", "NO", "I have asthma and back pain", "AGENT", "STOP"],
  es: ["2", "mi hija tiene 4 años", "trabajé 90 horas en noviembre", "SÍ", "AGENTE", "STOP"],
  pt: ["1", "trabalhei 90 horas na fábrica de peixe", "estou grávida", "SIM", "NÃO", "STOP"],
};

export function Phone({ memberId, firstName, clinic, lang, messages, notes }: { memberId: string; firstName: string; clinic: string; lang: "en" | "es" | "pt"; messages: Message[]; notes: boolean }) {
  const [english, setEnglish] = useState(lang !== "en");
  const [showNotes, setShowNotes] = useState(notes);
  const end = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <div className="sticky top-6">
      <div className="mb-2 flex items-center justify-between text-xs text-stone-500">
        <span className="font-semibold uppercase tracking-wider">{firstName}&apos;s phone</span>
        <div className="flex gap-3">
          {lang !== "en" && <label className="flex cursor-pointer items-center gap-1"><input type="checkbox" checked={english} onChange={(e) => setEnglish(e.target.checked)} className="accent-teal-700" />English</label>}
          <label className="flex cursor-pointer items-center gap-1"><input type="checkbox" checked={showNotes} onChange={(e) => setShowNotes(e.target.checked)} className="accent-teal-700" />Agent notes</label>
        </div>
      </div>
      <div className="rounded-[2.6rem] bg-stone-900 p-2.5 shadow-xl shadow-stone-900/10">
        <div className="flex h-[620px] flex-col overflow-hidden rounded-[2.1rem] bg-white">
          <div className="relative border-b border-stone-100 bg-stone-50/80 px-4 pb-2 pt-7 text-center">
            <div className="absolute left-1/2 top-2 h-4 w-20 -translate-x-1/2 rounded-full bg-stone-900" />
            <div className="mx-auto mb-0.5 grid h-8 w-8 place-items-center rounded-full bg-teal-700 text-xs font-bold text-white">K</div>
            <div className="text-xs font-medium">{clinic}</div>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto px-3 py-3 text-[13px] leading-snug">
            {messages.map((m) => {
              const mine = m.dir === "in";
              return (
                <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                  {m.author === "navigator" && <span className="mb-0.5 ml-1 text-[10px] font-medium text-teal-700">{m.authorName} · {clinic}</span>}
                  <div className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-3 py-1.5 ${mine ? "rounded-br-md bg-blue-500 text-white" : m.status === "suppressed" ? "rounded-bl-md border border-dashed border-stone-300 bg-white text-stone-400 line-through" : m.author === "navigator" ? "rounded-bl-md bg-teal-50 text-stone-900 ring-1 ring-teal-200" : "rounded-bl-md bg-stone-100 text-stone-900"}`}>
                    {m.text}
                  </div>
                  {english && m.en && <div className={`mt-0.5 max-w-[82%] px-1 text-[11px] italic text-stone-400 ${mine ? "text-right" : ""}`}>EN: {m.en}</div>}
                  {m.status === "queued" && <span className="mt-0.5 text-[10px] text-indigo-600">Queued: quiet hours</span>}
                  {m.status === "suppressed" && <span className="mt-0.5 text-[10px] text-stone-400">Not sent: no consent</span>}
                  {showNotes && m.notes && m.notes.length > 0 && (
                    <div className="mt-1 max-w-[90%] space-y-0.5">
                      {m.notes.map((n, i) => <div key={i} className="rounded border border-dashed border-teal-300 bg-teal-50/60 px-1.5 py-0.5 text-[10.5px] text-teal-900">↳ {n}</div>)}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={end} />
          </div>
          <div className="border-t border-stone-100 p-2">
            <div className="mb-1.5 flex gap-1 overflow-x-auto pb-0.5">
              {QUICK[lang].map((q) => (
                <form key={q} action={demoReply} className="shrink-0">
                  <input type="hidden" name="memberId" value={memberId} />
                  <input type="hidden" name="text" value={q} />
                  <button className="rounded-full border border-stone-200 px-2 py-0.5 text-[11px] text-stone-600 hover:bg-stone-50">{q.length > 22 ? q.slice(0, 22) + "…" : q}</button>
                </form>
              ))}
            </div>
            <form ref={form} action={async (f) => { await demoReply(f); form.current?.reset(); }}>
              <input type="hidden" name="memberId" value={memberId} />
              <Composer firstName={firstName} />
            </form>
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-stone-400">Demo: type as {firstName} to see how the agent responds.</p>
    </div>
  );
}

function Composer({ firstName }: { firstName: string }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex items-center gap-1.5">
      <input name="text" placeholder={pending ? "Sending…" : `Text as ${firstName}`} disabled={pending} autoComplete="off" className="flex-1 rounded-full border border-stone-300 px-3 py-1.5 text-[13px] focus:border-blue-500 focus:outline-none" />
      <button disabled={pending} className="grid h-7 w-7 place-items-center rounded-full bg-blue-500 text-white disabled:opacity-40" aria-label="Send">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3}><path d="M12 19V5M5 12l7-7 7 7" /></svg>
      </button>
    </div>
  );
}
