import { NextResponse } from "next/server";
import { handleInbound } from "@/lib/agent";
import { db } from "@/lib/store";

/**
 * Inbound SMS. Accepts JSON {memberId, text} from the demo UI, or Twilio's
 * form-encoded webhook (From, Body), matched to a member by phone number.
 */
export async function POST(req: Request) {
  let memberId: string | undefined, text: string | undefined;
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    ({ memberId, text } = await req.json());
  } else {
    const form = await req.formData();
    const from = String(form.get("From") ?? "").replace(/\D/g, "").slice(-10);
    text = String(form.get("Body") ?? "");
    const media = Number(form.get("NumMedia") ?? 0);
    if (media > 0) text += ` [photo x${media}]`;
    memberId = db.members.find((m) => m.phone.replace(/\D/g, "").slice(-10) === from)?.id;
  }
  if (!memberId || !text?.trim()) return NextResponse.json({ error: "memberId/From and text/Body required" }, { status: 400 });
  try {
    const result = await handleInbound(memberId, text.trim());
    if (!ct.includes("application/json")) {
      const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${result.reply.replace(/[<&>]/g, (c) => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;" })[c]!)}</Message></Response>`;
      return new Response(xml, { headers: { "content-type": "text/xml" } });
    }
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
