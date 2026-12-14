export type Lang = "en" | "es" | "pt" | "kea" | "ht" | "quc";

/** Which template set each language uses, and whether SMS alone is adequate (Section 1557 meaningful access). */
export const LANGS: Record<Lang, { label: string; native: string; templates: "en" | "es" | "pt"; interpreter: boolean; note: string }> = {
  en: { label: "English", native: "English", templates: "en", interpreter: false, note: "Source text" },
  es: { label: "Spanish", native: "Español", templates: "es", interpreter: false, note: "Draft: needs certified translator review" },
  pt: { label: "Portuguese", native: "Português", templates: "pt", interpreter: false, note: "Draft (European PT, Azorean community): needs certified translator review" },
  kea: { label: "Cape Verdean Kriolu", native: "Kriolu", templates: "pt", interpreter: false, note: "Sends Portuguese (Cabo Verde's written language). Kriolu voice support via navigator" },
  ht: { label: "Haitian Creole", native: "Kreyòl", templates: "en", interpreter: true, note: "Short English texts + interpreter phone call by navigator" },
  quc: { label: "K'iche'", native: "K'iche'", templates: "es", interpreter: true, note: "Mostly oral language: Spanish texts + K'iche' interpreter call" },
};

export type ExemptionCode =
  | "caretaker"
  | "pregnant_postpartum"
  | "medically_frail"
  | "disabled_veteran"
  | "tribal_member"
  | "snap_tafdc"
  | "sud_treatment"
  | "recently_incarcerated"
  | "former_foster_youth";

export type ActivityType = "work" | "volunteer" | "training" | "school";

export interface Activity {
  month: string; // YYYY-MM
  type: ActivityType;
  hours?: number;
  income?: number;
  employer?: string;
  source: "sms" | "navigator";
  messageId?: string;
}

/** A statement waiting for the member's own YES. The agent never attests for anyone. */
export interface Draft {
  kind: "activity" | "exemption";
  month?: string;
  activity?: ActivityType;
  hours?: number;
  income?: number;
  employer?: string;
  exemption?: ExemptionCode;
}

export interface Filing {
  status: "ready" | "filed";
  filedAt?: string;
  filedBy?: string;
  channel?: string;
  confirmation?: string;
  authorization?: string; // e.g. "CAC designation on file + spoken authorization"
}

export interface Attestation {
  id: string;
  kind: "activity" | "exemption";
  month?: string;
  exemption?: ExemptionCode;
  statement: string; // exactly what the member saw, in their language
  statementEn: string;
  lang: Lang;
  createdAt: string;
  confirmedAt: string;
  confirmMessageId: string; // the member's own "YES"
  sha256: string;
  filing: Filing;
}

export type Step = "not_contacted" | "menu" | "ask_activity" | "ask_child_age" | "confirm" | "done" | "with_navigator";

export interface Member {
  id: string;
  name: string;
  phone: string;
  lang: Lang;
  age: number;
  masshealthId: string;
  lastRenewal: string; // start of the current compliance period
  nextRenewal: string; // first 2027 renewal
  renewalNoticeDate?: string; // blue-envelope notice received → 45-day response window
  consent: {
    sms: "opted_in" | "opted_out" | "unknown";
    at?: string;
    by?: string;
    method?: string;
    unencryptedAck: boolean;
  };
  step: Step;
  agentPaused: boolean;
  draft?: Draft;
  activities: Activity[];
  attestations: Attestation[];
  escalation?: { reason: string; kind: "interpreter" | "health" | "person" | "distress" | "short" | "other"; at: string; open: boolean; resolvedNote?: string };
  clinicianNote?: { by: string; at: string }; // 2028-readiness: chart documentation backing a frailty exemption
  lastInboundAt?: string;
  lastOutboundAt?: string;
  nudgedAt?: string;
}

export interface Message {
  id: string;
  memberId: string;
  at: string;
  dir: "in" | "out";
  author: "member" | "agent" | "navigator" | "system";
  authorName?: string;
  text: string;
  en?: string; // English gloss for navigators
  status?: "sent" | "queued" | "suppressed";
  notes?: string[]; // what the agent understood / did
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  memberId?: string;
  action: string;
  detail: string;
}

export interface Outbound {
  id: string;
  memberId: string;
  messageId: string;
  notBefore: string;
}
