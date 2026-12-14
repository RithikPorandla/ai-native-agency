/**
 * Understanding layer: turns a free-text SMS into structured facts.
 * Claude when credentials exist, deterministic heuristics otherwise.
 * It never decides eligibility and never writes legally meaningful text.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { norm } from "./compliance";
import type { Lang, Member } from "./types";

export const Understanding = z.object({
  menuChoice: z.number().int().min(1).max(5).nullable().describe("1 work/volunteer/train/school, 2 caretaker, 3 health, 4 pregnant/postpartum, 5 none/unsure. Only if the member picked one"),
  hours: z.number().nullable().describe("Hours of work/volunteering/training in the month, if stated or clearly implied (e.g. '20 hrs a week' → ~86)"),
  income: z.number().nullable().describe("Gross earnings in the month in USD, if stated"),
  employer: z.string().nullable().describe("Short employer/organization name if given, e.g. 'Market Basket'"),
  activity: z.enum(["work", "volunteer", "training", "school"]).nullable(),
  childAge: z.number().nullable().describe("Age of the youngest child the member cares for"),
  caresForDisabledAdult: z.boolean(),
  healthCondition: z.boolean().describe("Member mentions a disability or health condition that limits work"),
  pregnant: z.boolean().describe("Pregnant or gave birth within 12 months"),
  renewalLetter: z.boolean().describe("Mentions a MassHealth renewal letter / blue envelope / notice"),
  yes: z.boolean().describe("Clear affirmative (yes/sí/sim/ok/correct)"),
  no: z.boolean().describe("Clear negative or wants to change something"),
  distress: z.boolean().describe("Crisis, self-harm, danger, or severe distress"),
  question: z.string().nullable().describe("If the member asked a question, restate it briefly in English"),
  answer: z.string().nullable().describe("If they asked a factual question about the MassHealth work rule process, a ≤240-char answer in the member's language. No promises about outcomes, no personal data. Null otherwise"),
  language: z.enum(["en", "es", "pt", "kea", "ht", "quc", "other"]),
  englishGloss: z.string().describe("Faithful short English translation of the member's message for the navigator"),
});
export type UnderstandingT = z.infer<typeof Understanding>;

const SYSTEM = `You read text messages from MassHealth (Massachusetts Medicaid) members in New Bedford, MA, for a clinic's assistant that helps them with the 2027 work and education rule.

Rule summary (context only, you don't decide eligibility): in any one month between renewals, 80 hours of work, volunteering or job training, OR $580 earned, OR half-time school. Exemptions include caring for a child 13 or younger or a disabled person, pregnancy/postpartum, disability or serious health condition, and others. In 2027 MassHealth accepts self-attestation.

Members write in English, Spanish, European/Azorean Portuguese, Cape Verdean Kriolu, Haitian Creole, sometimes K'iche'. Messages are short, misspelled and informal. Extract only what is actually said. "20 hrs a week" in a month ≈ 86 hours. Never invent numbers.`;

let client: Anthropic | null | undefined;
function getClient() {
  if (client !== undefined) return client;
  client = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? new Anthropic() : null;
  return client;
}

export async function understand(m: Member, text: string, context: { step: string; month: string }): Promise<{ u: UnderstandingT; engine: "claude" | "rules" }> {
  const c = getClient();
  if (c) {
    try {
      const res = await c.messages.parse({
        model: "claude-opus-5-5",
        max_tokens: 2000,
        output_config: { effort: "low", format: zodOutputFormat(Understanding) },
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: `<conversation_step>${context.step}</conversation_step>\n<month_in_question>${context.month}</month_in_question>\n<member_language_on_file>${m.lang}</member_language_on_file>\n<sms>${text}</sms>` }],
      });
      if (res.stop_reason !== "refusal" && res.parsed_output) return { u: res.parsed_output, engine: "claude" };
    } catch (err) {
      if (err instanceof Anthropic.APIError) console.error(`[kept] Claude ${err.status}: ${err.message}`);
      else console.error("[kept] understand failed", err);
    }
  }
  return { u: heuristic(text, context.step, m.lang), engine: "rules" };
}

const has = (t: string, re: RegExp) => re.test(t);

export function heuristic(raw: string, step: string, lang: Lang): UnderstandingT {
  const t = norm(raw);
  const bare = t.match(/^(\d{1,4})$/)?.[1];
  const num = bare ? Number(bare) : null;

  let hours: number | null = null;
  const perWeek = t.match(/(\d{1,3})\s*(h|hr|hrs|hour|hours|hora|horas|oras)\s*(a|per|por|pa|cada)?\s*(week|semana|smana)/);
  const plain = t.match(/(\d{1,3})\s*(h|hr|hrs|hour|hours|hora|horas|oras)\b/);
  if (perWeek) hours = Math.round(Number(perWeek[1]) * 4.33);
  else if (plain) hours = Number(plain[1]);
  else if (step === "ask_activity" && num !== null && num > 5 && num < 400) hours = num;

  const incomeMatch = t.match(/\$\s?(\d[\d,]*)/) ?? t.match(/(\d[\d,]{2,})\s*(dollars|dolares|dolars|dolar)/) ?? t.match(/(made|earned|gane|ganhei|ganei|recebi)\s*(about|como|cerca de|uns|unos)?\s*(\d[\d,]{2,})/);
  const income = incomeMatch ? Number((incomeMatch[3] ?? incomeMatch[1]).replace(/,/g, "")) : null;

  const childAge = (() => {
    if (step === "ask_child_age" && num !== null && num < 30) return num;
    const m = t.match(/(\d{1,2})\s*(year|years|yr|yrs|ano|anos|anu|anus|ano s)/);
    return m && has(t, /(son|daughter|kid|child|baby|hijo|hija|nino|nina|filho|filha|crianca|mininu|fidju)/) ? Number(m[1]) : null;
  })();

  const school = has(t, /\b(school|escola|escuela|college|universi|clases|aulas|credits|creditos|skola|umass|bristol community)\b/);
  const volunteer = has(t, /(volunt|food bank|igreja|iglesia|church)/);
  const training = has(t, /(training|capacitacion|formacao|treinamento|curso)/);
  const employer = raw.match(/\b(?:at|en|na|no|pa)\s+(?:the\s+)?([A-Z][\w'&]+(?:\s+[A-Z][\w'&]+)?)/)?.[1] ?? null;

  const es = has(t, /\b(hola|trabaje|trabajo|horas|gracias|hija|hijo|tengo|estoy|embarazada|si)\b/);
  const pt = has(t, /\b(ola|trabalhei|trabalho|obrigad|filha|filho|tenho|estou|gravida|sim|nao|ja)\b/);

  return {
    menuChoice: ["menu", "done", "not_contacted"].includes(step) && num !== null && num >= 1 && num <= 5 ? num : null,
    hours,
    income,
    employer,
    activity: school ? "school" : volunteer ? "volunteer" : training ? "training" : hours || income ? "work" : null,
    childAge,
    caresForDisabledAdult: has(t, /^(adult|adulto|adultu)$/) || has(t, /(care for my (mom|dad|mother|father|husband|wife)|cuido a mi (mama|papa|esposo)|cuido da minha mae|cuido do meu pai)/),
    healthCondition: has(t, /(disab|deficien|discapacidad|copd|asthma|asma|diabet|cancer|chemo|surgery|cirugia|cirurgia|chronic|cronic|back pain|dolor|dores|doente|enfermo|depress|anxiety|ansiedad|bipolar|seizure|heart|coracao|corazon|kidney|dialysis|dialisis)/),
    pregnant: has(t, /(pregnant|embarazada|gravida|just had a baby|di a luz|dei a luz|tive um bebe)/),
    renewalLetter: has(t, /(blue (letter|envelope)|renewal|renovacion|renovacao|carta azul|envelope azul|sobre azul|letter from masshealth|carta do masshealth|carta de masshealth)/),
    yes: has(t, /^(yes|y|yeah|yep|si|sim|s|ok|okay|correct|correcto|certo|isso|sta certu|sta bon)$/),
    no: has(t, /^(no|n|nope|nao|nada|wrong|incorrecto|errado)$/),
    distress: has(t, /(suicid|kill myself|end my life|hurt myself|matarme|me quiero morir|matar me|quero morrer)/),
    question: /\?\s*$/.test(raw.trim()) ? raw.trim() : null,
    answer: null,
    language: pt && !es ? "pt" : es && !pt ? "es" : lang,
    englishGloss: "",
  };
}
