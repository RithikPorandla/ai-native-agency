import { assess, STATE_CONFIG, type Activity, type Member } from "./rules";

export interface Message {
  id: string;
  memberId: string;
  at: string;
  direction: "in" | "out";
  text: string;
  extracted?: string[]; // evidence the agent created from this message
}

export interface Submission {
  id: string;
  memberId: string;
  at: string;
  portal: string;
  kind: "exemption" | "hours" | "renewal";
  status: "queued" | "submitted" | "confirmed";
  summary: string;
}

interface DB {
  org: { name: string; type: string; members: number };
  members: Member[];
  messages: Message[];
  submissions: Submission[];
}

const act = (month: string, type: Activity["type"], hours: number, grossIncome: number | undefined, source: string, verified = true): Activity => ({ month, type, hours, grossIncome, source, verified });

function seed(): DB {
  const members: Member[] = [
    {
      id: "m-maria", name: "Maria Lopez", phone: "+1 614-555-0142", state: "OH", age: 34, medicaidId: "OH-77120938", nextRenewal: "2027-01-31",
      activities: [
        act("2026-11", "work", 52, 780, "Pay stub: Kroger #412"),
        act("2026-11", "work", 31, 410, "DoorDash earnings screenshot"),
      ],
      lastContact: "2026-12-09",
    },
    { id: "m-james", name: "James Carter", phone: "+1 502-555-0199", state: "KY", age: 41, medicaidId: "KY-44019231", nextRenewal: "2027-01-15", activities: [] },
    {
      id: "m-tanya", name: "Tanya Brooks", phone: "+1 313-555-0107", state: "MI", age: 29, medicaidId: "MI-90112874", nextRenewal: "2027-02-28",
      exemption: { code: "caretaker_child_13_or_disabled", verified: false, note: "Mentioned 4-year-old son in intake text" },
      activities: [], lastContact: "2026-12-11",
    },
    {
      id: "m-devon", name: "Devon Price", phone: "+1 602-555-0163", state: "AZ", age: 55, medicaidId: "AZ-31884410", nextRenewal: "2027-03-31", seasonalWorker: true,
      activities: [
        act("2026-06", "work", 172, 4128, "Pay stub: Sonoran Builders"),
        act("2026-07", "work", 168, 4032, "Pay stub: Sonoran Builders"),
        act("2026-08", "work", 160, 3840, "Pay stub: Sonoran Builders"),
        act("2026-09", "work", 96, 2304, "Pay stub: Sonoran Builders"),
        act("2026-10", "work", 24, 576, "Pay stub: Sonoran Builders"),
      ],
      lastContact: "2026-11-30",
    },
    {
      id: "m-aisha", name: "Aisha Rahman", phone: "+1 919-555-0118", state: "NC", age: 23, medicaidId: "NC-55210983", nextRenewal: "2027-01-10",
      activities: [
        act("2026-10", "education_half_time", 0, undefined, "Self-report: Wake Tech, 7 credits", false),
        act("2026-11", "education_half_time", 0, undefined, "Self-report: Wake Tech, 7 credits", false),
      ],
      lastContact: "2026-12-02",
    },
    {
      id: "m-robert", name: "Robert Hale", phone: "+1 216-555-0176", state: "OH", age: 61, medicaidId: "OH-12093377", nextRenewal: "2027-01-05",
      noticeOfNoncomplianceDate: "2026-12-01",
      activities: [act("2026-11", "work", 40, 520, "Self-report: handyman jobs, cash", false)],
      lastContact: "2026-12-03",
    },
    {
      id: "m-linh", name: "Linh Tran", phone: "+1 616-555-0131", state: "MI", age: 38, medicaidId: "MI-66218840", nextRenewal: "2027-05-31",
      activities: [
        act("2026-09", "work", 120, 1980, "Payroll connection: Meijer"),
        act("2026-10", "work", 124, 2046, "Payroll connection: Meijer"),
        act("2026-11", "work", 118, 1947, "Payroll connection: Meijer"),
      ],
      lastContact: "2026-12-01",
    },
  ];

  const messages: Message[] = [
    { id: "1", memberId: "m-maria", at: "2026-12-08T15:02:00Z", direction: "out", text: "Hi Maria, it's Kept from Riverbend Health. Ohio now checks work hours for Medicaid. I can handle the paperwork. Did you work in November? A photo of a pay stub is perfect." },
    { id: "2", memberId: "m-maria", at: "2026-12-09T01:14:00Z", direction: "in", text: "yes kroger and some doordash. [photo: pay stub] [photo: dasher earnings]", extracted: ["Nov: 52 hrs, $780 (Kroger stub)", "Nov: 31 hrs, $410 (DoorDash)"] },
    { id: "3", memberId: "m-maria", at: "2026-12-09T01:15:00Z", direction: "out", text: "Got both. That's 83 hours for November, so you're covered ✅ I'll file it with your renewal in January. Nothing else needed right now." },
    { id: "4", memberId: "m-tanya", at: "2026-12-11T18:20:00Z", direction: "in", text: "i cant work rn my son is 4 and daycare fell through", extracted: ["Possible exemption: caretaker of child ≤13"] },
    { id: "5", memberId: "m-tanya", at: "2026-12-11T18:21:00Z", direction: "out", text: "Thanks Tanya. Parents of kids 13 and under don't have to meet the hours rule at all. Can you text me a photo of anything showing your son's birthdate (birth cert, Medicaid card, school form)? I'll file the exemption for you." },
    { id: "6", memberId: "m-robert", at: "2026-12-03T14:00:00Z", direction: "in", text: "got a letter saying i might lose my medicaid?? i do odd jobs for cash", extracted: ["Notice of noncompliance dated 2026-12-01", "Nov: ~40 hrs self-employment (cash)"] },
    { id: "7", memberId: "m-robert", at: "2026-12-03T14:01:00Z", direction: "out", text: "You won't lose it if we act by Dec 31. Cash work counts. Can you list your November jobs (who, date, about how many hours)? Also: do you have any health condition that makes working hard? That can qualify for an exemption." },
  ];

  return {
    org: { name: "Riverbend Community Health", type: "FQHC network · 5 states", members: 3120 },
    members,
    messages,
    submissions: [
      { id: "s1", memberId: "m-linh", at: "2026-12-01T10:00:00Z", portal: STATE_CONFIG.MI.portal, kind: "hours", status: "confirmed", summary: "Sep–Nov hours (362 hrs, payroll-verified)" },
    ],
  };
}

const g = globalThis as unknown as { __kept?: DB };
export const db: DB = g.__kept ?? (g.__kept = seed());

export const TODAY = new Date("2026-12-14T12:00:00Z"); // pinned for a reproducible demo

export function member(id: string) {
  return db.members.find((m) => m.id === id);
}

export function roster() {
  return db.members.map((m) => ({ member: m, a: assess(m, TODAY) }));
}
