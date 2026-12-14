import { createHmac, timingSafeEqual } from "node:crypto";

const SID = process.env.TWILIO_ACCOUNT_SID;
const TOKEN = process.env.TWILIO_AUTH_TOKEN;
const FROM = process.env.TWILIO_MESSAGING_SERVICE_SID ?? process.env.TWILIO_FROM;

export const smsLive = () => Boolean(SID && TOKEN && FROM);

/** Sends through Twilio when configured; otherwise the message only lives in Kept (demo mode). */
export async function deliver(to: string, body: string): Promise<{ ok: boolean; sid?: string; error?: string }> {
  if (!smsLive()) return { ok: true };
  const params = new URLSearchParams({ To: to, Body: body });
  if (FROM!.startsWith("MG")) params.set("MessagingServiceSid", FROM!);
  else params.set("From", FROM!);
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${SID}:${TOKEN}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });
    const json = (await res.json()) as { sid?: string; message?: string };
    return res.ok ? { ok: true, sid: json.sid } : { ok: false, error: json.message };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Twilio request validation: HMAC-SHA1 over URL + sorted POST params. Rejects spoofed webhooks. */
export function validTwilioSignature(url: string, params: Record<string, string>, signature: string | null): boolean {
  if (!TOKEN) return true; // demo mode: no token configured
  if (!signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const expected = createHmac("sha1", TOKEN).update(data).digest("base64");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
