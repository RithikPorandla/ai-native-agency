/* End-to-end conversation tests on the deterministic engine (no API key needed). */
import assert from "node:assert/strict";
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_AUTH_TOKEN;

import { advanceClock, db, getMember, resetDemo } from "./store";
import { assess } from "./policy";
import { now } from "./store";
import * as flow from "./flow";
import { phiFilter, inQuietHours } from "./compliance";
import { heuristic } from "./understand";

const status = (id: string) => assess(getMember(id)!, now()).status;
const last = (id: string) => db().messages.filter((m) => m.memberId === id).at(-1)!;
const say = (id: string, t: string) => flow.handleInbound(id, t);
let passed = 0;
const test = async (name: string, fn: () => Promise<void> | void) => {
  resetDemo();
  await fn();
  passed++;
  console.log("✓", name);
};

(async () => {
  await test("Portuguese member: outreach → hours → YES → navigator files → covered", async () => {
    assert.equal(status("maria"), "not_started");
    const m = getMember("maria")!;
    assert.equal(await flow.startOutreach(m, "Ana"), true);
    assert.match(last("maria").text, /Responda com um número/);
    assert.equal(last("maria").status, "sent");
    await say("maria", "1");
    assert.equal(m.step, "ask_activity");
    await say("maria", "trabalhei 90 horas na Market Basket");
    assert.equal(m.step, "confirm");
    assert.match(last("maria").text, /Confirmo que em novembro de 2026 fiz cerca de 90 horas de trabalho na Market Basket/);
    await say("maria", "Sim");
    assert.equal(m.attestations.length, 1);
    assert.equal(m.attestations[0].sha256.length, 64);
    assert.equal(status("maria"), "ready_to_file");
    assert.match((await flow.fileAttestation(m, m.attestations[0].id, "Ana", "MassHealth online", "MH-1", false))!, /authorization/);
    assert.equal(await flow.fileAttestation(m, m.attestations[0].id, "Ana", "MassHealth online", "MH-1", true), null);
    assert.equal(status("maria"), "covered");
    assert.match(last("maria").text, /Feito, Maria/);
  });

  await test("Spanish caretaker exemption", async () => {
    const m = getMember("luz")!;
    await flow.startOutreach(m, "Ana");
    await say("luz", "2");
    assert.equal(m.step, "ask_child_age");
    await say("luz", "mi hijo tiene 6 años");
    assert.match(last("luz").text, /Confirmo que soy padre, madre o cuidador/);
    await say("luz", "sí");
    assert.equal(m.attestations[0].exemption, "caretaker");
  });

  await test("Answers out of order: facts before menu", async () => {
    const m = getMember("dennis")!;
    await flow.startOutreach(m, "Ana");
    await say("dennis", "i work at Walmart about 25 hrs a week");
    assert.equal(m.step, "confirm");
    assert.match(last("dennis").text, /about 108 hours of work at Walmart/);
  });

  await test("NO lets the member correct; short hours → short status", async () => {
    const m = getMember("dennis")!;
    await flow.startOutreach(m, "Ana");
    await say("dennis", "worked 90 hours");
    await say("dennis", "no");
    assert.equal(m.step, "menu");
    assert.equal(m.attestations.length, 0);
    await say("dennis", "30 hours");
    assert.equal(status("dennis"), "short");
    assert.match(last("dennis").text, /volunteering and job training count/);
  });

  await test("Income test: 48 hrs but $720 qualifies; statement uses income", async () => {
    await say("rui", "yes");
    const r = getMember("rui")!;
    assert.match(r.attestations[0].statementEn, /earned about \$720/);
  });

  await test("STOP is absolute; only START re-enables", async () => {
    const m = getMember("luz")!;
    await flow.startOutreach(m, "Ana");
    const r = await say("luz", "STOP");
    assert.equal(m.consent.sms, "opted_out");
    assert.equal(r.replies.length, 1);
    assert.equal((await say("luz", "hola tengo una pregunta")).replies.length, 0);
    assert.equal(status("luz"), "unreachable");
    assert.match(flow.recordConsent(m, "Ana", "Front desk, verbal", true)!, /STOP/);
    await flow.navigatorSend(m, "Ana", "hi");
    assert.equal(last("luz").status, "suppressed");
    await say("luz", "START");
    assert.equal(m.consent.sms, "opted_in");
  });

  await test("Quiet hours queue outreach until 8am ET, then flush", async () => {
    advanceClock(11 * 60); // 10am → 9pm ET
    assert.equal(inQuietHours(now()), true);
    const m = getMember("dennis")!;
    await flow.startOutreach(m, "Ana");
    assert.equal(last("dennis").status, "queued");
    assert.equal(await flow.flushOutbox(), 0);
    advanceClock(11 * 60); // 8am ET
    assert.equal(await flow.flushOutbox(), 2);
    assert.equal(last("dennis").status, "sent");
  });

  await test("No consent → nothing sent", async () => {
    const m = getMember("jean")!;
    assert.equal(await flow.startOutreach(m, "Ana"), false);
    assert.equal(status("jean"), "no_consent");
    assert.match(flow.recordConsent(m, "Ana", "Front desk", false)!, /not encrypted/);
    assert.equal(flow.recordConsent(m, "Ana", "Front desk, verbal via interpreter", true), null);
    await flow.startOutreach(m, "Ana");
    assert.equal(m.escalation?.kind, "interpreter");
  });

  await test("Health condition and distress escalate to a person", async () => {
    const m = getMember("dennis")!;
    await flow.startOutreach(m, "Ana");
    await say("dennis", "I have diabetes and bad back pain");
    assert.equal(status("dennis"), "needs_navigator");
    assert.equal(await flow.fileFrailtyForm(m, "Ana", "MH-9", true), null);
    assert.equal(status("dennis"), "covered");
    const l = getMember("luz")!;
    await flow.startOutreach(l, "Ana");
    await say("luz", "ya no puedo más, me quiero morir");
    assert.equal(l.escalation?.kind, "distress");
    assert.match(last("luz").text, /988/);
  });

  await test("Navigator takeover silences the agent", async () => {
    const m = getMember("maria")!;
    await flow.startOutreach(m, "Ana");
    flow.takeOver(m, "Ana");
    assert.equal((await say("maria", "1")).replies.length, 0);
    flow.handBack(m, "Ana");
    assert.equal((await say("maria", "1")).replies.length, 1);
  });

  await test("PHI filter redacts identifiers in navigator free text", async () => {
    assert.equal(phiFilter("Your ID is 100234567811 and SSN 123-45-6789").redacted.length, 2);
    const m = getMember("maria")!;
    await flow.startOutreach(m, "Ana");
    await say("maria", "1");
    await flow.navigatorSend(m, "Ana", "Confirming ID 100234567811");
    assert.match(last("maria").text, /\[removed\]/);
  });

  await test("One nudge after 48h of silence, never two", async () => {
    const m = getMember("dennis")!;
    await flow.startOutreach(m, "Ana");
    advanceClock(49 * 60);
    assert.equal(await flow.nudges(), 3); // dennis + seeded José and Rui, who also went quiet
    assert.ok(m.nudgedAt);
    assert.equal(db().messages.filter((x) => x.memberId === "dennis").length, 3);
    advanceClock(49 * 60);
    assert.equal(await flow.nudges(), 0);
  });

  await test("Heuristic extraction across languages", () => {
    assert.equal(heuristic("trabajé 20 horas por semana", "ask_activity", "es").hours, 87);
    assert.equal(heuristic("ganhei $650", "ask_activity", "pt").income, 650);
    assert.equal(heuristic("estou grávida", "menu", "pt").pregnant, true);
    assert.equal(heuristic("3", "menu", "en").menuChoice, 3);
    assert.equal(heuristic("got the blue envelope from masshealth", "menu", "en").renewalLetter, true);
  });

  console.log(`\n${passed} scenario tests passed`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
