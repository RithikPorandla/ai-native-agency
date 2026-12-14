"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as flow from "@/lib/flow";
import { advanceClock, db, getMember, NAVIGATORS, resetDemo, save } from "@/lib/store";
import type { Lang } from "@/lib/types";

const NAV = NAVIGATORS[0]; // signed-in navigator (auth comes with v1)
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function done(memberId?: string, err?: string | null) {
  save();
  revalidatePath("/", "layout");
  // Always land on a clean URL so a stale ?err banner never survives a successful retry.
  if (memberId) redirect(err ? `/members/${memberId}?err=${encodeURIComponent(err)}` : `/members/${memberId}`);
}

function member(f: FormData) {
  const m = getMember(str(f, "memberId"));
  if (!m) throw new Error("Unknown member");
  return m;
}

export async function demoReply(f: FormData) {
  const m = member(f);
  const text = str(f, "text");
  if (text) await flow.handleInbound(m.id, text);
  done(m.id);
}

export async function outreachAll() {
  for (const m of db().members) await flow.startOutreach(m, NAV);
  done();
}

export async function outreachOne(f: FormData) {
  const m = member(f);
  await flow.startOutreach(m, NAV);
  done(m.id);
}

export async function takeOver(f: FormData) {
  const m = member(f);
  flow.takeOver(m, NAV);
  done(m.id);
}

export async function handBack(f: FormData) {
  const m = member(f);
  flow.handBack(m, NAV);
  done(m.id);
}

export async function navigatorSend(f: FormData) {
  const m = member(f);
  const text = str(f, "text");
  if (text) await flow.navigatorSend(m, NAV, text);
  done(m.id);
}

export async function fileAttestation(f: FormData) {
  const m = member(f);
  const err = await flow.fileAttestation(m, str(f, "attId"), NAV, str(f, "channel"), str(f, "confirmation"), f.get("authorized") === "on");
  done(m.id, err);
}

export async function fileFrailty(f: FormData) {
  const m = member(f);
  const err = await flow.fileFrailtyForm(m, NAV, str(f, "confirmation"), f.get("authorized") === "on");
  done(m.id, err);
}

export async function resolveEscalation(f: FormData) {
  const m = member(f);
  flow.resolveEscalation(m, NAV, str(f, "note"));
  done(m.id);
}

export async function recordConsent(f: FormData) {
  const m = member(f);
  const err = flow.recordConsent(m, NAV, str(f, "method"), f.get("ack") === "on");
  done(m.id, err);
}

export async function setLanguage(f: FormData) {
  const m = member(f);
  flow.setLanguage(m, NAV, str(f, "lang") as Lang);
  done(m.id);
}

export async function clinicianNote(f: FormData) {
  const m = member(f);
  if (str(f, "clinician")) flow.addClinicianNote(m, str(f, "clinician"));
  done(m.id);
}

export async function completeRenewal(f: FormData) {
  const m = member(f);
  flow.completeRenewal(m, NAV);
  done(m.id);
}

export async function demoClock(f: FormData) {
  advanceClock(Number(f.get("minutes") ?? 0));
  await flow.tick();
  done();
}

export async function demoReset() {
  resetDemo();
  done();
}
