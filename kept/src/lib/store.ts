import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { AuditEvent, Member, Message, Outbound } from "./types";
import { sha256 } from "./compliance";

export const CLINIC = {
  name: "Harborview Community Health",
  short: "Harborview Health",
  city: "New Bedford, MA",
  phone: "(508) 555-0140",
};

export const NAVIGATORS = ["Ana Medeiros", "Luis Ortega"];

export interface DB {
  members: Member[];
  messages: Message[];
  audit: AuditEvent[];
  outbox: Outbound[];
  stats: { phiRedactions: number };
}

/** Demo clock pinned to Mon Dec 14 2026, 10:00 ET. Set KEPT_CLOCK=live for real time. */
export function now(): Date {
  if (process.env.KEPT_CLOCK === "live") return new Date();
  const g = globalThis as unknown as { __keptOffset?: number };
  return new Date(Date.parse("2026-12-14T15:00:00Z") + (g.__keptOffset ?? 0));
}
export function advanceClock(minutes: number) {
  const g = globalThis as unknown as { __keptOffset?: number };
  g.__keptOffset = (g.__keptOffset ?? 0) + minutes * 60_000;
}

const at = (iso: string) => new Date(iso).toISOString();

function seed(): DB {
  const consent = (by: string, date: string, method = "Front desk, verbal + printed notice") => ({ sms: "opted_in" as const, at: at(date), by, method, unencryptedAck: true });
  const base = { activities: [], attestations: [], agentPaused: false } as const;
  const members: Member[] = [
    { ...base, activities: [], attestations: [], id: "maria", name: "Maria Fernandes", phone: "+15085550111", lang: "pt", age: 52, masshealthId: "100234567811", lastRenewal: "2026-03-01", nextRenewal: "2027-03-01", consent: consent("Front desk (Rita)", "2026-12-02T14:10:00Z"), step: "not_contacted" },
    { ...base, activities: [], attestations: [], id: "jose", name: "José Tavares", phone: "+15085550112", lang: "kea", age: 34, masshealthId: "100234567812", lastRenewal: "2026-02-01", nextRenewal: "2027-02-01", consent: consent("Front desk (Rita)", "2026-11-20T15:00:00Z"), step: "ask_activity", lastOutboundAt: at("2026-12-11T16:01:00Z") },
    { ...base, activities: [], id: "carmen", name: "Carmen Ruiz", phone: "+15085550113", lang: "es", age: 29, masshealthId: "100234567813", lastRenewal: "2026-01-15", nextRenewal: "2027-01-15", consent: consent("Luis Ortega", "2026-11-18T18:00:00Z"), step: "done",
      attestations: [{ id: "att-carmen-1", kind: "exemption", exemption: "caretaker", statement: "Confirmo que soy padre, madre o cuidador de un niño de 13 años o menos, o de una persona con discapacidad.", statementEn: "I confirm that I am the parent or caretaker of a child age 13 or younger, or of a person with a disability.", lang: "es", createdAt: at("2026-12-10T19:02:00Z"), confirmedAt: at("2026-12-10T19:04:00Z"), confirmMessageId: "c5", sha256: "", filing: { status: "ready" } }],
    },
    { ...base, activities: [], attestations: [], id: "tom", name: "Tom Sullivan", phone: "+15085550114", lang: "en", age: 58, masshealthId: "100234567814", lastRenewal: "2026-04-01", nextRenewal: "2027-04-01", consent: consent("Ana Medeiros", "2026-11-30T16:00:00Z"), step: "with_navigator",
      escalation: { reason: "Says COPD makes work hard. Medical frailty self-attestation form needed", kind: "health", at: at("2026-12-12T13:20:00Z"), open: true } },
    { ...base, activities: [], attestations: [], id: "ixchel", name: "Ixchel Tzoc", phone: "+15085550115", lang: "quc", age: 26, masshealthId: "100234567815", lastRenewal: "2026-05-01", nextRenewal: "2027-05-01", consent: consent("Luis Ortega", "2026-12-01T17:00:00Z", "Front desk, verbal via K'iche' interpreter"), step: "with_navigator",
      escalation: { reason: "K'iche' speaker: texts in Spanish not understood. Interpreter call needed", kind: "interpreter", at: at("2026-12-09T15:00:00Z"), open: true } },
    { ...base, activities: [], attestations: [], id: "kevin", name: "Kevin Pires", phone: "+15085550116", lang: "en", age: 41, masshealthId: "100234567816", lastRenewal: "2026-01-31", nextRenewal: "2027-01-31", consent: { sms: "opted_out", at: at("2026-12-05T20:12:00Z"), by: "Member (texted STOP)", method: "SMS keyword", unencryptedAck: true }, step: "menu" },
    { ...base, activities: [{ month: "2026-10", type: "school", source: "sms", messageId: "d3" }], id: "daniela", name: "Daniela Souza", phone: "+15085550117", lang: "pt", age: 23, masshealthId: "100234567817", lastRenewal: "2026-06-01", nextRenewal: "2027-06-01", consent: consent("Ana Medeiros", "2026-11-10T15:00:00Z"), step: "done",
      attestations: [{ id: "att-daniela-1", kind: "activity", month: "2026-10", statement: "Confirmo que em outubro de 2026 estava inscrito nos estudos pelo menos a meio tempo.", statementEn: "I confirm that in October 2026 I was enrolled in school at least half-time.", lang: "pt", createdAt: at("2026-11-12T22:00:00Z"), confirmedAt: at("2026-11-12T22:03:00Z"), confirmMessageId: "d5", sha256: "", filing: { status: "filed", filedAt: at("2026-11-14T15:30:00Z"), filedBy: "Ana Medeiros", channel: "MassHealth online, with member on phone", confirmation: "MH-7F3K21", authorization: "CAC designation on file + spoken authorization" } }],
    },
    { ...base, activities: [{ month: "2026-11", type: "work", hours: 48, income: 720, employer: "fish house (seasonal)", source: "sms", messageId: "r2" }], attestations: [], id: "rui", name: "Rui Medeiros", phone: "+15085550118", lang: "en", age: 61, masshealthId: "100234567818", lastRenewal: "2026-02-15", nextRenewal: "2027-02-15", renewalNoticeDate: "2026-12-07", consent: consent("Front desk (Rita)", "2026-11-25T14:00:00Z"), step: "confirm", lastInboundAt: at("2026-12-09T23:40:00Z"), lastOutboundAt: at("2026-12-09T23:40:10Z"),
      draft: { kind: "activity", activity: "work", month: "2026-11", hours: 48, income: 720, employer: "the fish house" } },
    { ...base, activities: [], attestations: [], id: "jean", name: "Jean-Baptiste Louis", phone: "+15085550119", lang: "ht", age: 45, masshealthId: "100234567819", lastRenewal: "2026-03-15", nextRenewal: "2027-03-15", consent: { sms: "unknown", unencryptedAck: false }, step: "not_contacted" },
    { ...base, activities: [], attestations: [], id: "luz", name: "Luz Hernández", phone: "+15085550120", lang: "es", age: 37, masshealthId: "100234567820", lastRenewal: "2026-02-20", nextRenewal: "2027-02-20", consent: consent("Front desk (Rita)", "2026-12-08T19:00:00Z"), step: "not_contacted" },
    { ...base, activities: [], attestations: [], id: "dennis", name: "Dennis Rocha", phone: "+15085550121", lang: "en", age: 44, masshealthId: "100234567821", lastRenewal: "2026-04-10", nextRenewal: "2027-04-10", consent: consent("Ana Medeiros", "2026-12-03T15:00:00Z"), step: "not_contacted" },
  ];

  const m = (id: string, memberId: string, iso: string, dir: "in" | "out", author: Message["author"], text: string, en?: string, notes?: string[]): Message => ({ id, memberId, at: at(iso), dir, author, text, en, status: dir === "out" ? "sent" : undefined, notes });
  const messages: Message[] = [
    m("j1", "jose", "2026-12-11T16:00:00Z", "out", "agent", "Olá José, aqui é o Kept, o assistente automático de mensagens do Harborview Health. O MassHealth tem uma nova regra de trabalho em 2027 e podemos ajudar gratuitamente. A maioria das pessoas já cumpre ou está isenta. Podem aplicar-se tarifas de mensagens e dados. Responda STOP para cancelar, AGENTE para falar com uma pessoa.", "Hi José, this is Kept, the automated text assistant for Harborview Health. MassHealth has a new work rule in 2027…"),
    m("j2", "jose", "2026-12-11T16:00:30Z", "out", "agent", "O que descreve melhor a sua situação? Responda com um número:\n1 Trabalho, faço voluntariado, formação ou estudo\n2 Cuido de uma criança de 13 anos ou menos, ou de uma pessoa com deficiência\n3 Um problema de saúde dificulta o meu trabalho\n4 Estou grávida ou tive um bebé há pouco tempo\n5 Nenhuma / não tenho a certeza", "Which fits you best? 1 work/volunteer/train/school · 2 caretaker · 3 health · 4 pregnant · 5 not sure"),
    m("j3", "jose", "2026-12-11T16:20:00Z", "in", "member", "1", undefined, ["Menu choice 1: works/volunteers/trains/studies"]),
    m("j4", "jose", "2026-12-11T16:20:05Z", "out", "agent", "Mais ou menos quantas horas trabalhou, fez voluntariado ou formação em novembro de 2026? Uma estimativa serve. Também pode dizer quanto ganhou, por exemplo \"$700\". Se estuda, responda ESCOLA.", "About how many hours did you work, volunteer or train in November 2026?…"),
    m("c1", "carmen", "2026-12-10T18:58:00Z", "in", "member", "2", undefined, ["Menu choice 2: caretaker"]),
    m("c2", "carmen", "2026-12-10T18:58:05Z", "out", "agent", "¿Qué edad tiene el niño más pequeño que cuida? Si cuida a un adulto con discapacidad, responda ADULTO.", "How old is the youngest child you care for?"),
    m("c3", "carmen", "2026-12-10T19:02:00Z", "in", "member", "mi hija tiene 3 años", undefined, ["Child age 3 (≤13): caretaker exemption"]),
    m("c4", "carmen", "2026-12-10T19:02:05Z", "out", "agent", "Por favor revise esto. MassHealth le permite confirmarlo usted mismo:\n\n\"Confirmo que soy padre, madre o cuidador de un niño de 13 años o menos, o de una persona con discapacidad.\"\n\nResponda SÍ si es verdad, o NO para cambiarlo.", "Please check this… \"I confirm that I am the parent or caretaker of a child age 13 or younger…\" Reply YES or NO."),
    m("c5", "carmen", "2026-12-10T19:04:00Z", "in", "member", "Sí", undefined, ["Member confirmed statement: attestation recorded"]),
    m("c6", "carmen", "2026-12-10T19:04:05Z", "out", "agent", "Gracias, Carmen. Quedó guardado. Nuestro equipo de Harborview Health lo enviará a MassHealth y le avisará por mensaje cuando esté listo. Su próxima renovación es 15 de enero de 2027. Escríbanos si algo cambia.", "Thank you, Carmen. It's saved. Our team will send it to MassHealth…"),
    m("t1", "tom", "2026-12-12T13:18:00Z", "in", "member", "3", undefined, ["Menu choice 3: health condition"]),
    m("t2", "tom", "2026-12-12T13:19:00Z", "in", "member", "i have copd and get winded walking to the mailbox", undefined, ["Health condition reported: medical frailty screen → navigator"]),
    m("t3", "tom", "2026-12-12T13:20:00Z", "out", "agent", "Thank you for telling us. People with a disability or serious health condition can be exempt. In 2027 MassHealth only needs a simple self-attestation form, no doctor's note. A navigator from Harborview Health will call you within 2 business days to fill it out with you."),
    m("k1", "kevin", "2026-12-05T20:10:00Z", "out", "agent", "Which fits you best? Reply with a number: 1 I work… 5 None of these / not sure"),
    m("k2", "kevin", "2026-12-05T20:12:00Z", "in", "member", "STOP", undefined, ["Opt-out keyword: consent revoked"]),
    m("k3", "kevin", "2026-12-05T20:12:02Z", "out", "system", "You're unsubscribed from Harborview Health MassHealth texts. You won't get more messages. Reply START to subscribe again."),
    m("r1", "rui", "2026-12-09T15:00:00Z", "out", "agent", "Which fits you best? Reply with a number:\n1 I work, volunteer, do job training or go to school\n2 I care for a child 13 or under, or a disabled person\n3 A health condition makes working hard\n4 I'm pregnant or just had a baby\n5 None of these / not sure"),
    m("r2", "rui", "2026-12-09T23:40:00Z", "in", "member", "worked at the fish house 48 hrs in november made about 720. also got a blue letter from masshealth", undefined, ["2026-11: work, 48 hrs, $720 (fish house): qualifies by income", "Renewal notice reported: 45-day window"]),
    m("r3", "rui", "2026-12-09T23:40:05Z", "out", "agent", "Thanks for telling us about your MassHealth renewal letter. You usually have 45 days to respond. A navigator from Harborview Health can do it with you. Meanwhile, let's get the work rule part ready."),
    m("r4", "rui", "2026-12-09T23:40:10Z", "out", "agent", "Please check this. MassHealth lets you confirm it yourself:\n\n\"I confirm that in November 2026 I earned about $720 from work at the fish house.\"\n\nReply YES if it's true, or NO to change it."),
  ];
  for (const mem of members) for (const a of mem.attestations) a.sha256 ||= sha256(JSON.stringify({ memberId: mem.id, statement: a.statement, confirmedAt: a.confirmedAt, confirmMessageId: a.confirmMessageId }));

  const audit: AuditEvent[] = [
    { id: randomUUID(), at: at("2026-12-05T20:12:00Z"), actor: "Kevin Pires", memberId: "kevin", action: "consent.opt_out", detail: "Texted STOP. Confirmation sent; no further messages" },
    { id: randomUUID(), at: at("2026-11-14T15:30:00Z"), actor: "Ana Medeiros", memberId: "daniela", action: "filing.filed", detail: "MassHealth online, with member on phone · MH-7F3K21" },
  ];
  return { members, messages, audit, outbox: [], stats: { phiRedactions: 0 } };
}

const FILE = process.env.KEPT_DATA ?? path.join(process.cwd(), ".data", "kept.json");
const g = globalThis as unknown as { __kept?: DB };

function load(): DB {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) as DB;
  } catch {
    return seed();
  }
}

export function db(): DB {
  return (g.__kept ??= load());
}

export function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db(), null, 1));
}

export function resetDemo() {
  g.__kept = seed();
  (globalThis as unknown as { __keptOffset?: number }).__keptOffset = 0;
  save();
}

export function getMember(id: string) {
  return db().members.find((m) => m.id === id);
}

export function audit(actor: string, action: string, detail: string, memberId?: string) {
  db().audit.unshift({ id: randomUUID(), at: now().toISOString(), actor, memberId, action, detail });
}

export const newId = () => randomUUID();
