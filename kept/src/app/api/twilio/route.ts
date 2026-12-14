import { handleInbound } from "@/lib/flow";
import { validTwilioSignature } from "@/lib/sms";
import { audit, db, save } from "@/lib/store";

/**
 * Twilio inbound SMS webhook. Verifies the X-Twilio-Signature, matches the sender to a
 * member by phone, and runs the conversation engine. Replies go out via the REST API
 * (so consent/quiet-hours/PHI checks apply uniformly); this returns empty TwiML.
 */
export async function POST(req: Request) {
  const form = await req.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => (params[k] = String(v)));
  const url = process.env.PUBLIC_URL ? new URL(new URL(req.url).pathname, process.env.PUBLIC_URL).toString() : req.url;
  if (!validTwilioSignature(url, params, req.headers.get("x-twilio-signature"))) {
    return new Response("invalid signature", { status: 403 });
  }
  const from = (params.From ?? "").replace(/\D/g, "").slice(-10);
  const member = db().members.find((m) => m.phone.replace(/\D/g, "").slice(-10) === from);
  const twiml = new Response('<?xml version="1.0" encoding="UTF-8"?><Response/>', { headers: { "content-type": "text/xml" } });
  if (!member) {
    audit("system", "sms.unknown_sender", `Inbound from unrecognized number ending ${from.slice(-4)}; not processed`);
    save();
    return twiml;
  }
  await handleInbound(member.id, params.Body ?? "", Number(params.NumMedia ?? 0));
  return twiml;
}
