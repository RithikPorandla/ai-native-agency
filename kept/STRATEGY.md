# Kept in Massachusetts: strategy

## The one-line bet
Starting 1/1/2027, MassHealth CarePlus adults (19–64) must show 80 hours of work, volunteering or training, $580 earned, or half-time school in **any one month** of their renewal period, or claim an exemption. About 310k members got letters. People who don't answer lose coverage, and their clinic loses the Medicaid revenue for every visit after that. Kept is the agent that gets every patient to answer correctly, in their language, before the deadline.

## What Massachusetts changes (the honest version)
| MA fact | What it does to the product |
|---|---|
| **Self-attestation allowed in 2027**, with no pay stubs or doctor's notes. That includes the Medical Frailty Self Attestation Form | No document collection is needed. The product becomes *getting a response* plus *getting the right statement*. Engineering is simpler, and the moat is weaker in MA in 2027 |
| **Hold-harmless grace period 1/1–6/30/2027** | No one loses coverage for this rule before July. Clinics will feel no pain until summer. **Sell the January pilot now, on the July cliff** |
| **One qualifying month per renewal period** | Most working patients qualify from a single question. Exemptions (caretaker, pregnant, frail) cover many of the rest |
| **Checked at first 2027 renewal** (blue envelope, ~45 days to respond) | Renewal notices are the real trigger. Kept watches for "I got a blue letter" and puts that patient at the top of the worklist |
| **From 2028, federal rules limit self-attestation** | The clinician notes and confirmed statements Kept stores now become the evidence later. That's the MA moat: be the system of record before documentation is required |

Bottom line: MA is the **design-partner state**, not the profit state. It's where we earn proof (response rates, retained revenue, a clean compliance record) cheaply and close to home. The money is in documentation-heavy states and in 2028+.

## Buyer and price
- **First buyer: community health centers (FQHCs).** About 30% of their patients are on MassHealth. New Bedford is around 66% MassHealth, with Spanish, Portuguese (Azorean), Cape Verdean Kriolu, K'iche' and Haitian Creole speakers. Front desks already have certified application counselors (CACs), who are the people Kept makes 5× more productive.
- **Second buyer: MassHealth ACOs and MCOs.** They carry the risk for every member who drops off. They pay more, but the sales cycle is slower. Go to them with FQHC data.
- **Price: $1.25 per CarePlus member per month** on the panel Kept manages, with a 90-day paid pilot at a fixed $2.5k. A mid-size CHC with about 6k CarePlus patients works out to $7.5k/month. Two CHCs is roughly $10k MRR.
- **ROI the CFO can check:** the app shows "revenue at risk" (≈$1,400/yr per CarePlus patient in visit revenue, which needs the clinic's own number). Keeping 1% of 6k patients pays for the year.

## Path in Massachusetts
1. **Dec 2026–Jan 2027:** one New Bedford CHC pilot on a 500-patient slice in Portuguese, Spanish and English. Success means 60%+ reply, 40%+ attested or exempt within 30 days, and zero compliance incidents.
2. **Feb–Jun 2027:** expand to the full panel and add 2–3 Southcoast and Fall River CHCs through the Mass League of Community Health Centers. That gets to about $25–35k MRR.
3. **Jul 2027 (the cliff):** terminations start. The case studies land just as every MA CHC feels the pain. Pitch the first ACO.
4. **Reaching 10× needs a second state.** MA alone tops out around ~50 CHCs, so the step after the cliff is a documentation-heavy state, where pay stubs and doctor's notes are actually needed.

## Why we win against Fortuna and others
- **Language and channel fit.** Plain SMS, no app, with Azorean Portuguese and Kriolu-aware routing. Fortuna-style member apps lose this population.
- **The navigator's tool, not a replacement.** CACs stay the ones who file. Kept does the chasing, and the CAC clicks "file". That clears the CAC-certification and liability question.
- **A compliance posture clinics can sign** (see docs/COMPLIANCE.md): legal text is never generated, STOP is absolute, and every attestation is hashed.

## What would kill this in MA
- MassHealth runs its own effective text and auto-verification outreach, using wage data matching for most workers. **Check this in the first 3 conversations with CHC eligibility leads.**
- CHCs decide CACs can do it with a spreadsheet because self-attestation is easy. Counter: response rate. A spreadsheet doesn't text 6k people in 5 languages and chase replies.
- A 10DLC or BAA delay pushes the pilot past January. Start both this week.

## Next 2 weeks
1. Book 5 calls with New Bedford and Fall River CHC eligibility and enrollment leads. Show the worklist and the Maria flow. Ask for current CarePlus counts, the CAC headcount, and whether texting consent is already captured at intake.
2. Register the 10DLC brand and campaign, and request BAAs (Twilio, LLM provider).
3. Send the Portuguese and Spanish templates for certified translation, and schedule an hour of MassHealth policy-counsel review on `policy.ts`.
4. Move the JSON store to Postgres with encryption at rest, then add staff login.
