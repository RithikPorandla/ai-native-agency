/**
 * Kept — Medicaid community-engagement ("work requirement") rules engine.
 *
 * Deterministic and versioned. The LLM never decides eligibility: it only turns
 * texts, pay-stub photos and gig screenshots into structured Evidence. This file
 * decides what that evidence means.
 *
 * RULESET 0.1-draft — encodes OBBBA §71119 / CMS-2454-IFC (Jun 2026) as
 * understood in Dec 2026. State options (look-back months, optional hardship
 * exemptions) live in STATE_CONFIG. Requires policy-counsel review before any
 * member relies on it.
 */

export const RULESET_VERSION = "0.1.0-draft";

export const HOURS_REQUIRED = 80; // per month
export const FED_MIN_WAGE = 7.25;
export const INCOME_EQUIVALENT = HOURS_REQUIRED * FED_MIN_WAGE; // $580/month
export const CURE_DAYS = 30;
export const RENEWAL_MONTHS = 6;

export type ExemptionCode =
  | "age"
  | "pregnant_postpartum"
  | "caretaker_child_13_or_disabled"
  | "medically_frail"
  | "disabled_veteran"
  | "tribal_member"
  | "snap_tanf_compliant"
  | "sud_treatment"
  | "recently_incarcerated"
  | "former_foster_youth_under_26"
  | "short_term_hardship";

export const EXEMPTIONS: Record<ExemptionCode, { label: string; proof: string }> = {
  age: { label: "Under 19 or 65+", proof: "Date of birth on file" },
  pregnant_postpartum: { label: "Pregnant or postpartum", proof: "Provider attestation or claims data" },
  caretaker_child_13_or_disabled: { label: "Parent/caretaker of a child ≤13 or a disabled individual", proof: "Household composition on case" },
  medically_frail: { label: "Medically frail (SMI, SUD, disabling or complex condition, blind/disabled)", proof: "Clinician attestation or diagnosis codes" },
  disabled_veteran: { label: "Veteran with total disability rating", proof: "VA rating letter" },
  tribal_member: { label: "American Indian / Alaska Native", proof: "Tribal enrollment or IHS eligibility" },
  snap_tanf_compliant: { label: "Meeting SNAP or TANF work requirements", proof: "SNAP/TANF case match" },
  sud_treatment: { label: "Participating in SUD treatment", proof: "Treatment provider attestation" },
  recently_incarcerated: { label: "Released from incarceration within 90 days", proof: "Release paperwork" },
  former_foster_youth_under_26: { label: "Former foster youth under 26", proof: "Foster care record" },
  short_term_hardship: { label: "Short-term hardship (inpatient stay, disaster area, high-unemployment county, travel for care)", proof: "Varies by state option" },
};

export type ActivityType = "work" | "community_service" | "work_program" | "education_half_time";

export interface Activity {
  month: string; // YYYY-MM
  type: ActivityType;
  hours?: number;
  grossIncome?: number;
  source: string; // "Pay stub — Kroger", "DoorDash earnings screenshot", "Employer text attestation"
  verified: boolean; // a document backs it, not just self-report
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  state: string;
  age: number;
  medicaidId: string;
  nextRenewal: string; // ISO date
  seasonalWorker?: boolean;
  exemption?: { code: ExemptionCode; verified: boolean; note: string };
  activities: Activity[];
  lastContact?: string;
  noticeOfNoncomplianceDate?: string; // state sent notice → 30-day cure clock
}

export interface StateConfig {
  name: string;
  lookbackMonths: number; // months that must be compliant before renewal (state chooses 1–3)
  pmpm: number; // avg Medicaid revenue per member-month to the provider org (used for $ at risk)
  portal: string;
}

export const STATE_CONFIG: Record<string, StateConfig> = {
  OH: { name: "Ohio", lookbackMonths: 1, pmpm: 118, portal: "benefits.ohio.gov" },
  AZ: { name: "Arizona", lookbackMonths: 1, pmpm: 124, portal: "healthearizonaplus.gov" },
  MI: { name: "Michigan", lookbackMonths: 3, pmpm: 112, portal: "newmibridges.michigan.gov" },
  KY: { name: "Kentucky", lookbackMonths: 1, pmpm: 109, portal: "kynect.ky.gov" },
  NC: { name: "North Carolina", lookbackMonths: 2, pmpm: 121, portal: "epass.nc.gov" },
};

export type Status = "exempt" | "compliant" | "on_track" | "at_risk" | "noncompliant" | "unknown";

export interface MonthResult {
  month: string;
  hours: number;
  income: number;
  qualifies: boolean;
  basis: string;
  verified: boolean;
}

export interface Assessment {
  status: Status;
  headline: string;
  months: MonthResult[];
  gapHours: number; // hours still needed this month
  daysToRenewal: number;
  cureDeadline?: string;
  nextAction: string;
  revenueAtRisk: number; // annualized provider revenue if coverage is lost
  missingProof: string[];
}

const monthKey = (d: Date) => d.toISOString().slice(0, 7);
function prevMonths(today: Date, n: number): string[] {
  const out: string[] = [];
  for (let i = n; i >= 1; i--) out.push(monthKey(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1))));
  return out;
}
const daysBetween = (a: Date, b: Date) => Math.ceil((+b - +a) / 86_400_000);

export function scoreMonth(acts: Activity[], month: string): MonthResult {
  const m = acts.filter((a) => a.month === month);
  const hours = m.reduce((s, a) => s + (a.hours ?? 0), 0);
  const income = m.filter((a) => a.type === "work").reduce((s, a) => s + (a.grossIncome ?? 0), 0);
  const halfTimeEd = m.some((a) => a.type === "education_half_time");
  const verified = m.length > 0 && m.every((a) => a.verified);
  let qualifies = false,
    basis = "No qualifying activity reported";
  if (halfTimeEd) [qualifies, basis] = [true, "Enrolled at least half-time"];
  else if (hours >= HOURS_REQUIRED) [qualifies, basis] = [true, `${hours} hrs ≥ ${HOURS_REQUIRED}`];
  else if (income >= INCOME_EQUIVALENT) [qualifies, basis] = [true, `$${income.toFixed(0)} income ≥ $${INCOME_EQUIVALENT} (80 × federal min wage)`];
  else if (m.length) basis = `${hours} hrs / $${income.toFixed(0)}: short of 80 hrs and $${INCOME_EQUIVALENT}`;
  return { month, hours, income, qualifies, basis, verified };
}

export function assess(member: Member, today = new Date()): Assessment {
  const cfg = STATE_CONFIG[member.state];
  const renewal = new Date(member.nextRenewal);
  const daysToRenewal = daysBetween(today, renewal);
  const revenueAtRisk = cfg.pmpm * 12;
  const base = { daysToRenewal, revenueAtRisk, gapHours: 0, months: [] as MonthResult[], missingProof: [] as string[] };

  const pendingExemption = (): Assessment => {
    const ex = EXEMPTIONS[member.exemption!.code];
    return {
      ...base,
      status: member.exemption!.verified ? "exempt" : "at_risk",
      headline: member.exemption!.verified ? `Exempt: ${ex.label}` : `Likely exempt (${ex.label}), proof not filed`,
      nextAction: member.exemption!.verified ? "None. Re-check exemption at renewal." : `Collect: ${ex.proof}. Submit exemption to ${cfg.portal}.`,
      missingProof: member.exemption!.verified ? [] : [ex.proof],
      revenueAtRisk: member.exemption!.verified ? 0 : revenueAtRisk * 0.5,
    };
  };
  // A verified exemption ends the analysis. An unverified one is only the fallback when hours don't qualify.
  if (member.exemption?.verified) return pendingExemption();

  // Look-back months that must be compliant before renewal. Seasonal workers: 6-month average.
  const lookback = member.seasonalWorker ? 6 : cfg.lookbackMonths;
  const months = prevMonths(today, lookback).map((m) => scoreMonth(member.activities, m));
  const current = scoreMonth(member.activities, monthKey(today));
  let qualifies: boolean;
  if (member.seasonalWorker) {
    const avgH = months.reduce((s, m) => s + m.hours, 0) / months.length;
    const avgI = months.reduce((s, m) => s + m.income, 0) / months.length;
    qualifies = avgH >= HOURS_REQUIRED || avgI >= INCOME_EQUIVALENT;
  } else qualifies = months.every((m) => m.qualifies);
  const unverified = months.filter((m) => m.qualifies && !m.verified).map((m) => `Proof for ${m.month} (currently self-reported)`);
  const gapHours = current.qualifies ? 0 : Math.max(0, HOURS_REQUIRED - current.hours);

  let cureDeadline: string | undefined;
  if (member.noticeOfNoncomplianceDate) {
    const d = new Date(member.noticeOfNoncomplianceDate);
    d.setUTCDate(d.getUTCDate() + CURE_DAYS);
    cureDeadline = d.toISOString().slice(0, 10);
  }

  if (cureDeadline && !qualifies) {
    return {
      ...base, months, gapHours, cureDeadline, status: "noncompliant",
      headline: `Notice received: cure by ${cureDeadline}`,
      nextAction: `Document ${gapHours || HOURS_REQUIRED} hrs (or $${INCOME_EQUIVALENT} income) or an exemption before ${cureDeadline}. Escalate to a human navigator.`,
      missingProof: months.filter((m) => !m.qualifies).map((m) => `Hours/income for ${m.month}`),
    };
  }
  if (!qualifies && member.exemption) return { ...pendingExemption(), months, gapHours, cureDeadline, status: cureDeadline ? ("noncompliant" as const) : ("at_risk" as const) };
  if (months.every((m) => m.hours === 0 && m.income === 0) && !member.activities.length) {
    return { ...base, months, gapHours, status: "unknown", headline: "No activity on file", nextAction: "Text member: screen for exemptions first, then ask about work/school/volunteering.", missingProof: ["Exemption screen", "Hours or income"] };
  }
  if (!qualifies) {
    return {
      ...base, months, gapHours, status: "at_risk",
      headline: `Short for ${months.filter((m) => !m.qualifies).map((m) => m.month).join(", ")}`,
      nextAction: `Re-screen for exemptions (most "short" members qualify for one), then help find ${gapHours} more hrs this month (volunteering counts).`,
      missingProof: months.filter((m) => !m.qualifies).map((m) => `Hours/income for ${m.month}`),
    };
  }
  if (unverified.length || daysToRenewal <= 30) {
    return {
      ...base, months, gapHours, status: "on_track",
      headline: unverified.length ? "Qualifies, but proof is self-reported" : `Qualifies. Renewal in ${daysToRenewal} days`,
      nextAction: unverified.length ? "Ask for a pay stub photo or gig earnings screenshot." : `Package proof and file renewal on ${cfg.portal}.`,
      missingProof: unverified,
    };
  }
  return { ...base, months, gapHours, status: "compliant", headline: "Compliant, with verified proof", nextAction: `Auto-file at renewal (${member.nextRenewal}).`, missingProof: [], revenueAtRisk: 0 };
}
