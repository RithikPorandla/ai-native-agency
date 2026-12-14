"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Message } from "@/lib/store";

const SAMPLES = [
  "worked at walmart 3 weeks in nov, like 25 hrs a week [photo: pay stub]",
  "i volunteer at the food bank 10 hrs a week",
  "im pregnant, due in april",
  "got a letter from medicaid saying im not meeting requirements",
  "taking 2 classes at community college, 6 credits [photo: schedule]",
];

export function Thread({ memberId, firstName, initial }: { memberId: string; firstName: string; initial: Message[] }) {
  const router = useRouter();
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState<string | null>(null);

  async function send(body: string) {
    if (!body.trim() || busy) return;
    setBusy(true);
    const now = new Date().toISOString();
    setMsgs((m) => [...m, { id: "tmp", memberId, at: now, direction: "in", text: body }]);
    setText("");
    const res = await fetch("/api/inbound", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ memberId, text: body }) });
    const r = await res.json();
    setMsgs((m) => [...m.filter((x) => x.id !== "tmp"), { id: crypto.randomUUID(), memberId, at: now, direction: "in", text: body, extracted: r.extracted }, { id: crypto.randomUUID(), memberId, at: now, direction: "out", text: r.reply }]);
    setMeta(`${r.engine === "claude" ? "Claude" : "Offline heuristic"} · status ${r.statusBefore} → ${r.statusAfter}${r.queuedSubmission ? ` · queued ${r.queuedSubmission}` : ""}${r.escalated ? " · escalated to navigator" : ""}`);
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="flex h-[640px] flex-col rounded-xl border border-stone-200 bg-white">
      <div className="border-b border-stone-200 px-4 py-3 text-sm">
        <span className="font-medium">SMS thread</span> <span className="text-stone-500">· type as {firstName} to test the agent</span>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {msgs.map((m) => (
          <div key={m.id + m.at + m.text.slice(0, 8)} className={m.direction === "in" ? "flex flex-col items-start" : "flex flex-col items-end"}>
            <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${m.direction === "in" ? "bg-stone-100" : "bg-emerald-700 text-white"}`}>{m.text}</div>
            {m.extracted && m.extracted.length > 0 && (
              <div className="mt-1 max-w-[80%] space-y-0.5">
                {m.extracted.map((e, i) => <div key={i} className="rounded border border-dashed border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-900">＋ {e}</div>)}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="text-xs text-stone-400">Kept is reading…</div>}
      </div>
      {meta && <div className="border-t border-stone-100 px-4 py-1.5 text-xs text-stone-500">{meta}</div>}
      <div className="flex flex-wrap gap-1.5 border-t border-stone-100 px-4 pt-3">
        {SAMPLES.map((s) => <button key={s} onClick={() => send(s)} disabled={busy} className="rounded-full border border-stone-200 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-50 disabled:opacity-50">{s.length > 38 ? s.slice(0, 38) + "…" : s}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex gap-2 p-4">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Text Kept… (add [photo: pay stub] to simulate an attachment)" className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none" />
        <button disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Send</button>
      </form>
    </section>
  );
}
