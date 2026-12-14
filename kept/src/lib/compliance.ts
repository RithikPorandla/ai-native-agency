import { createHash } from "node:crypto";

/** Opt-out / help keywords (CTIA + carrier 10DLC requirements), in every supported language. */
export const KEYWORDS = {
  stop: ["stop", "stopall", "unsubscribe", "cancel", "end", "quit", "parar", "pare", "cancelar", "basta", "alto"],
  start: ["start", "unstop", "yes start", "comenzar", "iniciar", "comecar"],
  help: ["help", "info", "ayuda", "ajuda"],
  agent: ["agent", "agente", "person", "persona", "pessoa", "human", "humano", "navigator", "navegador"],
};

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}$ ]/gu, " ").replace(/\s+/g, " ").trim();

export function keyword(text: string): keyof typeof KEYWORDS | null {
  const t = norm(text);
  for (const k of ["stop", "start", "help", "agent"] as const) if (KEYWORDS[k].includes(t)) return k;
  return null;
}

/** Quiet hours for messages *we* initiate (outreach, navigator-initiated). Replies to a member's text go out immediately. */
export const QUIET = { start: 20, end: 8, tz: "America/New_York" };

export function etHour(d: Date) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: QUIET.tz, hour: "numeric", hourCycle: "h23" }).format(d));
}
export const inQuietHours = (d: Date) => {
  const h = etHour(d);
  return h >= QUIET.start || h < QUIET.end;
};
export function nextSendWindow(d: Date): Date {
  const out = new Date(d);
  while (inQuietHours(out)) out.setUTCMinutes(out.getUTCMinutes() + 30, 0, 0);
  return out;
}

/**
 * Minimum-necessary filter on every outbound SMS (SMS is unencrypted). Redacts identifiers that
 * should never travel by text. Templates never contain them; this guards navigator free-text
 * and LLM answers.
 */
const PHI_PATTERNS: { name: string; re: RegExp }[] = [
  { name: "SSN", re: /\b\d{3}-\d{2}-\d{4}\b|\b\d{9}\b/g },
  { name: "MassHealth ID", re: /\b\d{12}\b/g },
  { name: "Date of birth", re: /\b(dob|date of birth|fecha de nacimiento|data de nascimento)\b[:\s]*\S+/gi },
  { name: "Diagnosis code", re: /\b[A-TV-Z]\d{2}(\.\d{1,4})?\b/g },
];
export function phiFilter(text: string) {
  const redacted: string[] = [];
  let out = text;
  for (const p of PHI_PATTERNS) {
    out = out.replace(p.re, () => {
      redacted.push(p.name);
      return "[removed]";
    });
  }
  return { text: out, redacted };
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
