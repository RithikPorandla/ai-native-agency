# How Kept is used: three people, one clinic

Clinic: a New Bedford community health center (fictional "Harborview" in the demo). Rule: MassHealth CarePlus work requirement, which starts 1/1/2027.

---

## 1. The patient: Maria, 52, Azorean Portuguese, works at a supermarket

**What she has:** a flip phone or Android, no app, wary of scams, maybe a blue envelope on the counter she hasn't opened.

| Step | What Maria sees | Why it's built this way |
|---|---|---|
| Consent | At the front desk, Rita asks: "Can we text you about keeping MassHealth? Texts aren't encrypted." Maria says yes | Consent is recorded together with an acknowledgment that texts aren't encrypted. Without it, Kept sends **nothing** |
| Intro (10 AM, never 8 PM–8 AM) | "Olá Maria, é o assistente automático da Harborview Health…" plus a 5-option menu. Ends with "PARAR para sair, PESSOA para falar com alguém" | Says up front it's automated and from *her clinic*, a name she trusts, not "MassHealth". Gives a numbered menu because free text is hard for some patients |
| Answers | Replies `1`, then "trabalhei 90 horas na Market Basket em novembro" | Out-of-order and approximate answers are fine ("25 hrs a week" → 108/mo). The AI only extracts numbers and facts |
| Confirms | Gets the **exact** statement in Portuguese: *"Confirmo que em novembro de 2026 fiz cerca de 90 horas de trabalho na Market Basket."* and replies `SIM` | The legally meaningful sentence is always a fixed, translated template. The member's own YES is the attestation, and it's hashed and stored |
| Done | "Obrigado… vamos enviar ao MassHealth", then later "Feito! … enviada a 14 de dezembro" | Two texts: *saved* and *actually filed*. Never "you're covered": the agent never promises an outcome |
| Next year | Reminder before her next renewal | One qualifying month per period, so the yearly touch is short |

**Edge paths the patient may take:**
- `PARAR`/`STOP`/`ALTO`: she gets one confirmation, then silence. Not even staff can text her until she sends `START` or signs new consent.
- `PESSOA`/`AGENT`: the agent hands off and stops talking. A navigator picks it up.
- "tenho COPD": the agent doesn't screen her for frailty itself. It explains that 2027 only needs a self-attestation form and that a navigator will call within 2 business days.
- "não aguento mais": she gets the 988 crisis line immediately and a same-day call is flagged.
- "recebi a carta azul": her case jumps to the top of the worklist with a deadline.
- Silence: one reminder after 48h, never a second. Then she's flagged for a call at her next visit.

---

## 2. The navigator / CAC: Ana, certified application counselor

**Her day before Kept:** a spreadsheet of CarePlus patients, phone tag, interpreter scheduling, and no idea who's at risk.

**With Kept, starting at the Worklist ("Needs me" tab):**
1. **Top of the list:** red rows are things only a human can do, sorted by urgency:
   - *Needs navigator*: Tom (COPD → frailty form) and Ixchel (K'iche' → interpreter call).
   - *Renewal notice*: Rui got the blue envelope. Help him renew by a set date.
   - *Ready to file*: Carmen confirmed a caretaker exemption.
2. **Open Carmen:** the left side shows exactly what Carmen saw on her phone, with English glosses. The *Next step* card shows the statement she confirmed, then **Channel → Confirmation # → "Carmen gave her spoken authorization" → Mark filed**. Kept refuses the filing without the authorization box.
3. **Open Tom:** call him, fill the Medical Frailty Self Attestation Form together, enter the MassHealth reference, tick "Tom personally attested" → Covered. Optionally log a clinician note ("2028 readiness").
4. **Take over** any thread: the agent goes silent, her messages show up signed "Ana (Harborview Health)", and she can **Hand back** when done.
5. **Agent working tab:** about 70% of patients that she never touches, but can watch.

The point: Ana spends her day on filing, phones and exemptions, not on chasing.

---

## 3. The clinic admin / compliance officer: the person who signs the contract

**Compliance page** answers "can I let this text my patients?":
- Live counts: opted in / opted out / no consent, messages blocked for missing consent, queued for quiet hours, PHI redactions, attestations and hashes, open escalations.
- **Language access** status per language, with *review pending* shown honestly until certified translation is done.
- **Go-live checklist:** BAAs, 10DLC, Twilio Advanced Opt-Out, CAC certification, translator review, counsel review, encryption at rest, retention. Today only the in-product controls are checked.
- **Audit log:** who did what to which patient, and when. Exportable for a MassHealth audit of self-attested exemptions.

The **Worklist header** is the CFO view: CarePlus patients, reply rate, % attested or exempt, filed, and **revenue at risk until filed**.

---

## What we still need to learn from real users (first 5 CHC calls)
1. Does the clinic already capture SMS consent at intake? If not, consent at the front desk is a workflow change and the biggest adoption risk.
2. How do CACs actually submit today: the MassHealth online portal, the phone line, or paper? That decides the filing channels list.
3. Will patients trust a text from the clinic about MassHealth? Test the intro copy with 10 Portuguese and Spanish speakers at the front desk.
4. How many CarePlus patients already qualify through wage data and need no action? If MassHealth auto-verifies most of them, Kept's list shrinks to the hard cases. That's fine, but pricing has to change.
