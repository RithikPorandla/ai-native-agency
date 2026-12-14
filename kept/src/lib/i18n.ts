/**
 * Every message that carries legal weight (disclosures, opt-out, attestation statements)
 * comes from these templates, never from the LLM. ES/PT are drafts pending certified
 * translator review (see Compliance page).
 */
import { LANGS, type Draft, type Lang } from "./types";
import { EXEMPTIONS } from "./policy";

type TL = "en" | "es" | "pt";
type Vars = Record<string, string | number | undefined>;

const T: Record<string, Record<TL, string>> = {
  intro: {
    en: "Hi {first}, this is Kept, the automated text assistant for {clinic}. MassHealth has a new work rule in 2027 and we can help you meet it for free. Most people already qualify or are exempt. Msg & data rates may apply. Reply STOP to opt out, AGENT for a person.",
    es: "Hola {first}, soy Kept, el asistente automático de mensajes de {clinic}. MassHealth tiene una nueva regla de trabajo en 2027 y le podemos ayudar gratis. La mayoría de las personas ya cumplen o están exentas. Pueden aplicar tarifas de mensajes y datos. Responda STOP para no recibir más, AGENTE para hablar con una persona.",
    pt: "Olá {first}, aqui é o Kept, o assistente automático de mensagens do {clinic}. O MassHealth tem uma nova regra de trabalho em 2027 e podemos ajudar gratuitamente. A maioria das pessoas já cumpre ou está isenta. Podem aplicar-se tarifas de mensagens e dados. Responda STOP para cancelar, AGENTE para falar com uma pessoa.",
  },
  menu: {
    en: "Which fits you best? Reply with a number:\n1 I work, volunteer, do job training or go to school\n2 I care for a child 13 or under, or a disabled person\n3 A health condition makes working hard\n4 I'm pregnant or just had a baby\n5 None of these / not sure",
    es: "¿Qué describe mejor su situación? Responda con un número:\n1 Trabajo, hago voluntariado, capacitación o estudio\n2 Cuido a un niño de 13 años o menos, o a una persona con discapacidad\n3 Un problema de salud me dificulta trabajar\n4 Estoy embarazada o acabo de dar a luz\n5 Ninguna / no estoy seguro",
    pt: "O que descreve melhor a sua situação? Responda com um número:\n1 Trabalho, faço voluntariado, formação ou estudo\n2 Cuido de uma criança de 13 anos ou menos, ou de uma pessoa com deficiência\n3 Um problema de saúde dificulta o meu trabalho\n4 Estou grávida ou tive um bebé há pouco tempo\n5 Nenhuma / não tenho a certeza",
  },
  ask_activity: {
    en: "About how many hours did you work, volunteer or train in {month}? A guess is OK. You can also tell me what you earned, like \"$700\". If you're in school, reply SCHOOL.",
    es: "¿Más o menos cuántas horas trabajó, hizo voluntariado o capacitación en {month}? Un cálculo aproximado está bien. También puede decirme cuánto ganó, por ejemplo \"$700\". Si estudia, responda ESCUELA.",
    pt: "Mais ou menos quantas horas trabalhou, fez voluntariado ou formação em {month}? Uma estimativa serve. Também pode dizer quanto ganhou, por exemplo \"$700\". Se estuda, responda ESCOLA.",
  },
  ask_child_age: {
    en: "How old is the youngest child you care for? If you care for a disabled adult, reply ADULT.",
    es: "¿Qué edad tiene el niño más pequeño que cuida? Si cuida a un adulto con discapacidad, responda ADULTO.",
    pt: "Que idade tem a criança mais nova de quem cuida? Se cuida de um adulto com deficiência, responda ADULTO.",
  },
  confirm: {
    en: "Please check this. MassHealth lets you confirm it yourself:\n\n\"{statement}\"\n\nReply YES if it's true, or NO to change it.",
    es: "Por favor revise esto. MassHealth le permite confirmarlo usted mismo:\n\n\"{statement}\"\n\nResponda SÍ si es verdad, o NO para cambiarlo.",
    pt: "Por favor confirme. O MassHealth permite que confirme isto por si próprio:\n\n\"{statement}\"\n\nResponda SIM se for verdade, ou NÃO para alterar.",
  },
  attested: {
    en: "Thank you, {first}. It's saved. Our team at {clinic} will send it to MassHealth and text you when it's done. Your next renewal is {renewal}. Text us anytime if things change.",
    es: "Gracias, {first}. Quedó guardado. Nuestro equipo de {clinic} lo enviará a MassHealth y le avisará por mensaje cuando esté listo. Su próxima renovación es {renewal}. Escríbanos si algo cambia.",
    pt: "Obrigado, {first}. Ficou guardado. A nossa equipa do {clinic} vai enviar ao MassHealth e avisa por mensagem quando estiver feito. A sua próxima renovação é {renewal}. Escreva-nos se algo mudar.",
  },
  fix: {
    en: "No problem, let's fix it.",
    es: "No hay problema, vamos a corregirlo.",
    pt: "Não há problema, vamos corrigir.",
  },
  short: {
    en: "Thanks. That's under the 80 hours (or $580) MassHealth needs for one month. Good news: volunteering and job training count too, and you only need one month before your renewal. You may also be exempt. Reply 1 to update hours, 2-4 if one fits, or AGENT for a person.",
    es: "Gracias. Eso es menos de las 80 horas (o $580) que MassHealth pide para un mes. Buenas noticias: el voluntariado y la capacitación también cuentan, y solo necesita un mes antes de su renovación. También podría estar exento. Responda 1 para actualizar horas, 2-4 si alguna aplica, o AGENTE para hablar con una persona.",
    pt: "Obrigado. Isso é menos do que as 80 horas (ou $580) que o MassHealth pede para um mês. Boa notícia: voluntariado e formação também contam, e só precisa de um mês antes da renovação. Também pode estar isento. Responda 1 para atualizar as horas, 2-4 se alguma se aplicar, ou AGENTE para falar com uma pessoa.",
  },
  health: {
    en: "Thank you for telling us. People with a disability or serious health condition can be exempt. In 2027 MassHealth only needs a simple self-attestation form, no doctor's note. A navigator from {clinic} will call you within 2 business days to fill it out with you.",
    es: "Gracias por decirnos. Las personas con una discapacidad o un problema de salud grave pueden estar exentas. En 2027 MassHealth solo pide un formulario sencillo de autodeclaración, sin nota del médico. Un navegador de {clinic} le llamará en 2 días hábiles para llenarlo con usted.",
    pt: "Obrigado por nos dizer. Pessoas com deficiência ou um problema de saúde grave podem estar isentas. Em 2027 o MassHealth só pede um formulário simples de autodeclaração, sem atestado médico. Um navegador do {clinic} vai ligar-lhe em 2 dias úteis para o preencher consigo.",
  },
  child_over: {
    en: "Thanks. Caring for a child over 13 isn't an exemption on its own. Reply 1 if you work, volunteer, train or study, or AGENT for a person.",
    es: "Gracias. Cuidar a un niño mayor de 13 años no es una exención por sí solo. Responda 1 si trabaja, hace voluntariado, capacitación o estudia, o AGENTE para hablar con una persona.",
    pt: "Obrigado. Cuidar de uma criança com mais de 13 anos não é, por si só, uma isenção. Responda 1 se trabalha, faz voluntariado, formação ou estuda, ou AGENTE para falar com uma pessoa.",
  },
  handoff: {
    en: "OK. A navigator from {clinic} will contact you within 1 business day. You can keep texting here.",
    es: "De acuerdo. Un navegador de {clinic} se comunicará con usted en 1 día hábil. Puede seguir escribiendo aquí.",
    pt: "Está bem. Um navegador do {clinic} vai contactá-lo dentro de 1 dia útil. Pode continuar a escrever aqui.",
  },
  distress: {
    en: "I'm sorry you're going through this. A person from {clinic} will call you today. If you are in danger or thinking of hurting yourself, call or text 988 now.",
    es: "Siento mucho que esté pasando por esto. Una persona de {clinic} le llamará hoy. Si está en peligro o piensa hacerse daño, llame o escriba al 988 ahora.",
    pt: "Lamento que esteja a passar por isto. Uma pessoa do {clinic} vai ligar-lhe hoje. Se estiver em perigo ou a pensar em fazer-se mal, ligue ou envie mensagem para o 988 agora.",
  },
  renewal_notice: {
    en: "Thanks for telling us about your MassHealth renewal letter. You usually have 45 days to respond. A navigator from {clinic} can do it with you. Meanwhile, let's get the work rule part ready.",
    es: "Gracias por avisarnos de su carta de renovación de MassHealth. Normalmente tiene 45 días para responder. Un navegador de {clinic} puede hacerlo con usted. Mientras tanto, preparemos la parte de la regla de trabajo.",
    pt: "Obrigado por nos falar da carta de renovação do MassHealth. Normalmente tem 45 dias para responder. Um navegador do {clinic} pode fazê-lo consigo. Entretanto, vamos preparar a parte da regra de trabalho.",
  },
  help: {
    en: "Kept helps {clinic} patients keep MassHealth. Reply AGENT for a person or STOP to opt out. Call {clinic}: {clinicPhone}. Msg & data rates may apply.",
    es: "Kept ayuda a los pacientes de {clinic} a mantener MassHealth. Responda AGENTE para hablar con una persona o STOP para cancelar. Llame a {clinic}: {clinicPhone}. Pueden aplicar tarifas.",
    pt: "O Kept ajuda os doentes do {clinic} a manter o MassHealth. Responda AGENTE para falar com uma pessoa ou STOP para cancelar. Ligue para o {clinic}: {clinicPhone}. Podem aplicar-se tarifas.",
  },
  stop: {
    en: "You're unsubscribed from {clinic} MassHealth texts. You won't get more messages. Reply START to subscribe again.",
    es: "Canceló los mensajes de MassHealth de {clinic}. No recibirá más mensajes. Responda START para suscribirse de nuevo.",
    pt: "Cancelou as mensagens do MassHealth do {clinic}. Não vai receber mais mensagens. Responda START para voltar a subscrever.",
  },
  start: {
    en: "You're subscribed again to {clinic} MassHealth texts. Reply HELP for help, STOP to opt out.",
    es: "Se suscribió de nuevo a los mensajes de MassHealth de {clinic}. Responda HELP para ayuda, STOP para cancelar.",
    pt: "Voltou a subscrever as mensagens do MassHealth do {clinic}. Responda HELP para ajuda, STOP para cancelar.",
  },
  didnt_get: {
    en: "Sorry, I didn't understand.",
    es: "Disculpe, no entendí.",
    pt: "Desculpe, não percebi.",
  },
  filed: {
    en: "Done, {first}! Your MassHealth work rule answer was sent on {date}. Nothing else is needed now. Your next renewal is {renewal}.",
    es: "¡Listo, {first}! Su respuesta sobre la regla de trabajo de MassHealth se envió el {date}. No necesita hacer nada más por ahora. Su próxima renovación es {renewal}.",
    pt: "Feito, {first}! A sua resposta sobre a regra de trabalho do MassHealth foi enviada a {date}. Não precisa de fazer mais nada por agora. A sua próxima renovação é {renewal}.",
  },
};

/** Attestation statements: the member confirms these word-for-word. */
const S: Record<string, Record<TL, string>> = {
  hours: { en: "I confirm that in {month} I did about {hours} hours of {act}{at}.", es: "Confirmo que en {month} hice unas {hours} horas de {act}{at}.", pt: "Confirmo que em {month} fiz cerca de {hours} horas de {act}{at}." },
  income: { en: "I confirm that in {month} I earned about ${income} from work{at}.", es: "Confirmo que en {month} gané unos ${income} trabajando{at}.", pt: "Confirmo que em {month} ganhei cerca de ${income} a trabalhar{at}." },
  school: { en: "I confirm that in {month} I was enrolled in school at least half-time.", es: "Confirmo que en {month} estaba inscrito en estudios al menos a medio tiempo.", pt: "Confirmo que em {month} estava inscrito nos estudos pelo menos a meio tempo." },
  caretaker: { en: "I confirm that I am the parent or caretaker of a child age 13 or younger, or of a person with a disability.", es: "Confirmo que soy padre, madre o cuidador de un niño de 13 años o menos, o de una persona con discapacidad.", pt: "Confirmo que sou pai, mãe ou cuidador de uma criança com 13 anos ou menos, ou de uma pessoa com deficiência." },
  pregnant_postpartum: { en: "I confirm that I am pregnant or gave birth in the last 12 months.", es: "Confirmo que estoy embarazada o di a luz en los últimos 12 meses.", pt: "Confirmo que estou grávida ou dei à luz nos últimos 12 meses." },
};
const ACT: Record<string, Record<TL, string>> = {
  work: { en: "work", es: "trabajo", pt: "trabalho" },
  volunteer: { en: "volunteering", es: "voluntariado", pt: "voluntariado" },
  training: { en: "job training", es: "capacitación laboral", pt: "formação profissional" },
};
const AT: Record<TL, string> = { en: " at {employer}", es: " en {employer}", pt: " na {employer}" };

const LOCALE: Record<TL, string> = { en: "en-US", es: "es-US", pt: "pt-PT" };

export const tl = (lang: Lang): TL => LANGS[lang].templates;

function fill(s: string, v: Vars) {
  return s.replace(/\{(\w+)\}/g, (_, k) => (v[k] === undefined ? "" : String(v[k])));
}

export function monthLabel(month: string, lang: Lang) {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(LOCALE[tl(lang)], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
}
export function dateLabel(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(LOCALE[tl(lang)], { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(iso.slice(0, 10) + "T12:00:00Z"));
}

/** Returns the message in the member's template language plus an English gloss for navigators. */
export function msg(key: keyof typeof T, lang: Lang, vars: Vars = {}) {
  const l = tl(lang);
  return { text: fill(T[key][l], vars), en: fill(T[key].en, vars) };
}

export function statement(d: Draft, lang: Lang): { text: string; en: string } {
  const build = (l: TL) => {
    const month = d.month ? monthLabel(d.month, l === "en" ? "en" : l) : "";
    const at = d.employer ? fill(AT[l], { employer: d.employer }) : "";
    if (d.kind === "exemption") return S[d.exemption === "pregnant_postpartum" ? "pregnant_postpartum" : "caretaker"][l];
    if (d.activity === "school") return fill(S.school[l], { month });
    // State the basis that actually satisfies the rule: hours if ≥80, else income if ≥$580.
    const useHours = d.hours && (d.hours >= 80 || !(d.income && d.income >= 580));
    if (useHours) return fill(S.hours[l], { month, hours: d.hours, act: ACT[d.activity ?? "work"][l], at });
    return fill(S.income[l], { month, income: d.income, at });
  };
  return { text: build(tl(lang)), en: build("en") };
}

export const exemptionLabel = (c: Draft["exemption"]) => (c ? EXEMPTIONS[c].label : "");
