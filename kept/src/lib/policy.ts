/**
 * MassHealth community-engagement ("work and education") policy, encoded.
 * Deterministic and versioned: the LLM never decides eligibility.
 *
 * Sources (verify before go-live; counsel review required):
 *  - mass.gov "New work and education requirements for MassHealth members"
 *  - mass.gov "MassHealth announces six-month grace period" (hold harmless Jan 1 – Jun 30, 2027)
 *  - mass.gov "Work and education requirements: medical frailty" (self-attestation form, no docs in 2027)
 *  - CMS-2454-IFC (Jun 2026); OBBBA §71119
 */
import type { ActivityType, ExemptionCode, Member } from "./types";

export const RULESET = { version: "MA-2027.1-draft", reviewed: false };

export const HOURS_REQUIRED = 80;
export const INCOME_REQUIRED = 580; // 80 × federal minimum wage
export const PROGRAM_START = "2027-01-01";
export const GRACE_PERIOD_END = "2027-06-30"; // MassHealth hold-harmless
export const SELF_ATTESTATION_UNTIL = "2027-12-31"; // federal limits from 2028
export const RENEWAL_RESPONSE_DAYS = 45; // blue-envelope renewal notice window
export const ANNUAL_REVENUE_PER_MEMBER = 1400; // configurable per clinic

export const EXEMPTIONS: Record<ExemptionCode, { label: string; howToClaim2027: string }> = {
  caretaker: { label: "Parent or caretaker of a child 13 or younger, or of a disabled person", howToClaim2027: "Self-attest" },
  pregnant_postpartum: { label: "Pregnant or postpartum", howToClaim2027: "Self-attest" },
  medically_frail: { label: "Disability or serious health condition (medically frail)", howToClaim2027: "Medical Frailty Self Attestation Form. No doctor's note in 2027" },
  disabled_veteran: { label: "Veteran with a total disability rating", howToClaim2027: "Self-attest" },
  tribal_member: { label: "American Indian or Alaska Native", howToClaim2027: "Self-attest" },
  snap_tafdc: { label: "Meeting SNAP or TAFDC work rules", howToClaim2027: "Automatic data match; self-attest if missed" },
  sud_treatment: { label: "In substance-use treatment", howToClaim2027: "Self-attest" },
  recently_incarcerated: { label: "Released from jail or prison in the last 90 days", howToClaim2027: "Self-attest" },
  former_foster_youth: { label: "Former foster youth under 26", howToClaim2027: "Self-attest" },
};

export const qualifies = (a: { type?: ActivityType; activity?: ActivityType; hours?: number; income?: number }) =>
  (a.type ?? a.activity) === "school" || (a.hours ?? 0) >= HOURS_REQUIRED || (a.income ?? 0) >= INCOME_REQUIRED;

export const subjectToRule = (m: Member) => m.age >= 19 && m.age <= 64;

/** Any one qualifying month between the last renewal and the next one satisfies the rule. */
export function inPeriod(m: Member, month: string) {
  return month >= m.lastRenewal.slice(0, 7) && month < m.nextRenewal.slice(0, 7);
}

export type Status =
  | "needs_navigator"
  | "ready_to_file"
  | "renewal_due"
  | "short"
  | "unreachable"
  | "no_consent"
  | "in_conversation"
  | "not_started"
  | "covered"
  | "not_subject";

export const STATUS_META: Record<Status, { label: string; owner: "Navigator" | "Agent" | "Member" | "None"; order: number; tone: string }> = {
  needs_navigator: { label: "Needs navigator", owner: "Navigator", order: 0, tone: "red" },
  renewal_due: { label: "Renewal notice", owner: "Navigator", order: 1, tone: "red" },
  ready_to_file: { label: "Ready to file", owner: "Navigator", order: 2, tone: "violet" },
  short: { label: "Short on hours", owner: "Agent", order: 3, tone: "amber" },
  unreachable: { label: "Opted out", owner: "Navigator", order: 4, tone: "stone" },
  no_consent: { label: "Needs consent", owner: "Navigator", order: 5, tone: "stone" },
  in_conversation: { label: "Talking", owner: "Member", order: 6, tone: "sky" },
  not_started: { label: "Not contacted", owner: "Agent", order: 7, tone: "stone" },
  covered: { label: "Covered", owner: "None", order: 8, tone: "emerald" },
  not_subject: { label: "Not subject", owner: "None", order: 9, tone: "stone" },
};

export interface Assessment {
  status: Status;
  headline: string;
  next: string;
  due?: string;
  daysLeft?: number;
  revenueAtRisk: number;
  basis?: string; // which attestation satisfies the rule
}

const days = (from: Date, to: string) => Math.ceil((+new Date(to + "T12:00:00Z") - +from) / 86_400_000);
const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function assess(m: Member, now: Date): Assessment {
  const risk = ANNUAL_REVENUE_PER_MEMBER;
  const due = m.renewalNoticeDate ? addDays(m.renewalNoticeDate, RENEWAL_RESPONSE_DAYS) : m.nextRenewal;
  const base = { due, daysLeft: days(now, due), revenueAtRisk: risk };

  if (!subjectToRule(m)) return { ...base, status: "not_subject", headline: "Age outside 19–64", next: "Nothing to do", revenueAtRisk: 0 };

  const valid = m.attestations.filter((a) => a.kind === "exemption" || (a.month && inPeriod(m, a.month)));
  const filed = valid.find((a) => a.filing.status === "filed");
  const ready = valid.find((a) => a.filing.status === "ready");
  const describe = (a: (typeof valid)[number]) => (a.kind === "exemption" ? `Exempt: ${EXEMPTIONS[a.exemption!].label}` : `Attested ${a.month}: ${a.statementEn.replace(/^I confirm that /, "")}`);

  if (filed) return { ...base, status: "covered", headline: describe(filed), next: `Filed ${usDate(filed.filing.filedAt)}. Agent checks in before the ${usDate(m.nextRenewal)} renewal.`, revenueAtRisk: 0, basis: filed.id };
  if (m.escalation?.open) return { ...base, status: "needs_navigator", headline: m.escalation.reason, next: m.escalation.kind === "interpreter" ? `Call with ${m.lang === "quc" ? "K'iche'" : "Kreyòl"} interpreter` : "Call or text the member", revenueAtRisk: risk };
  if (ready) return { ...base, status: "ready_to_file", headline: describe(ready), next: "File with MassHealth (member's spoken authorization required)", revenueAtRisk: risk * 0.2, basis: ready.id };
  if (m.renewalNoticeDate) return { ...base, status: "renewal_due", headline: `Renewal notice (blue envelope) received ${usDate(m.renewalNoticeDate)}`, next: `Help complete renewal by ${usDate(due)}`, revenueAtRisk: risk };

  const shortMonths = m.activities.filter((a) => inPeriod(m, a.month) && !qualifies(a));
  if (m.consent.sms === "opted_out") return { ...base, status: "unreachable", headline: "Texted STOP. Agent can't contact", next: "Call or mail. Only the member can re-subscribe", revenueAtRisk: risk };
  if (m.consent.sms === "unknown") return { ...base, status: "no_consent", headline: "No SMS consent on file", next: "Ask at next visit or by phone", revenueAtRisk: risk };
  if (shortMonths.length && m.step !== "confirm") {
    const s = shortMonths[shortMonths.length - 1];
    return { ...base, status: "short", headline: `${s.month}: ${s.hours ?? 0} hrs${s.income ? ` / $${s.income}` : ""}, under 80 hrs and $580`, next: "Agent offers volunteering/training options and re-screens exemptions", revenueAtRisk: risk };
  }
  if (m.step === "not_contacted") return { ...base, status: "not_started", headline: "Consented, not contacted yet", next: "Send intro text (8am–8pm ET)", revenueAtRisk: risk };
  return {
    ...base,
    status: "in_conversation",
    headline: m.step === "confirm" ? "Waiting for member to confirm statement (YES/NO)" : "Screening in progress",
    next: m.agentPaused ? "Navigator has the thread" : "Agent follows up in 48h if no reply",
    revenueAtRisk: risk,
  };
}

function usDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso.length === 10 ? iso + "T12:00:00Z" : iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}
