import assert from "node:assert/strict";
import { assess, type Member } from "./rules";
import { extractHeuristic } from "./agent";

const today = new Date("2026-12-14T12:00:00Z");
const base: Member = { id: "t", name: "Test Person", phone: "", state: "OH", age: 30, medicaidId: "", nextRenewal: "2027-03-01", activities: [] };

// Unknown when nothing on file
assert.equal(assess(base, today).status, "unknown");
// 80 hrs verified in look-back month → compliant
assert.equal(assess({ ...base, activities: [{ month: "2026-11", type: "work", hours: 80, source: "stub", verified: true }] }, today).status, "compliant");
// Income test: 40 hrs but $600 ≥ $580 → qualifies
assert.equal(assess({ ...base, activities: [{ month: "2026-11", type: "work", hours: 40, grossIncome: 600, source: "stub", verified: true }] }, today).status, "compliant");
// Self-reported → on_track, not compliant
assert.equal(assess({ ...base, activities: [{ month: "2026-11", type: "work", hours: 90, source: "sms", verified: false }] }, today).status, "on_track");
// Short → at_risk
assert.equal(assess({ ...base, activities: [{ month: "2026-11", type: "work", hours: 30, grossIncome: 300, source: "stub", verified: true }] }, today).status, "at_risk");
// Michigan 3-month look-back: one short month fails
const mi = { ...base, state: "MI", activities: ["2026-09", "2026-10"].map((month) => ({ month, type: "work" as const, hours: 100, source: "stub", verified: true })) };
assert.equal(assess(mi, today).status, "at_risk");
// Notice + short → noncompliant with cure date 30 days later
const n = assess({ ...base, noticeOfNoncomplianceDate: "2026-12-01", activities: [{ month: "2026-11", type: "work", hours: 20, source: "x", verified: false }] }, today);
assert.equal(n.status, "noncompliant");
assert.equal(n.cureDeadline, "2026-12-31");
// Verified exemption → exempt; unverified → at_risk
assert.equal(assess({ ...base, exemption: { code: "pregnant_postpartum", verified: true, note: "" } }, today).status, "exempt");
assert.equal(assess({ ...base, exemption: { code: "pregnant_postpartum", verified: false, note: "" } }, today).status, "at_risk");
// Half-time school qualifies
assert.equal(assess({ ...base, activities: [{ month: "2026-11", type: "education_half_time", source: "enrollment", verified: true }] }, today).status, "compliant");

// Heuristic extractor
const e1 = extractHeuristic(base, "worked 85 hours in nov at target [photo: pay stub]");
assert.equal(e1.activities[0].hours, 85);
assert.equal(e1.activities[0].month, "2026-11");
assert.equal(e1.activities[0].documentAttached, true);
assert.equal(extractHeuristic(base, "im pregnant due in may").possibleExemption, "pregnant_postpartum");

console.log("all rules tests passed");
const pending: Member = { ...base, exemption: { code: "caretaker_child_13_or_disabled", verified: false, note: "" } };
const e2 = extractHeuristic(pending, "here is his birth certificate [photo]");
assert.equal(e2.possibleExemption, "caretaker_child_13_or_disabled");
assert.equal(e2.exemptionProofProvided, true);
console.log("follow-up proof test passed");
assert.equal(extractHeuristic(base, "i have bad back problems and see a doctor").possibleExemption, "medically_frail");
console.log("frailty screen test passed");
// Unverified exemption + qualifying verified hours → hours win
assert.equal(assess({ ...pending, activities: [{ month: "2026-11", type: "work", hours: 90, source: "stub", verified: true }] }, today).status, "compliant");
// Unverified exemption + no hours → at_risk with exemption proof as the ask
const pe = assess(pending, today);
assert.equal(pe.status, "at_risk");
assert.match(pe.nextAction, /Collect/);
console.log("exemption precedence tests passed");
