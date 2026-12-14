# Kept: the texting agent that keeps people on Medicaid

**One line:** an AI agent that texts Medicaid patients, collects proof of work hours or exemptions from pay-stub photos and plain-English replies, files it with the state, and gets paid by the clinics and health plans that lose revenue every time a patient falls off.

**Why it's a company and not a feature:** on **Jan 1, 2027 (18 days from now)**, ~18–20M Medicaid expansion adults in 40+ states have to start proving 80 hours a month of work, volunteering or school, or proving an exemption, on a 6-month cycle. In Arkansas in 2018 this exact rule removed ~18,000 people in months, and most of them were working or exempt. **They failed the paperwork, not the rule.** Paperwork at scale over SMS is what AI agents are now good at.

---

## 1. Why this one (how it maps to what VCs are asking for)

| Signal | Source | How Kept hits it |
|---|---|---|
| **"Plaid for Government Benefits"**: verify income/hours once, reuse across programs, agents managing enrollment | YC RFS, Winter 2027 | Kept's evidence graph *is* that layer, starting with the highest-urgency program |
| **AI-native service companies**: AI does the work, priced on outcomes | YC RFS, Summer 2026 | Paid per member kept covered, not per seat |
| **Operating systems for physical / deskless work** | YC RFS, Fall 2026 | The users are hourly, gig and cash workers. SMS only, no app |
| **Compliance infrastructure** | YC RFS, Fall 2026 | Deterministic rules engine per state, with an audit trail |
| **Computer-use agents that work inside existing software** | a16z (Serafini, Oct 2026) | Filing goes into 40+ legacy state eligibility portals that have no APIs |
| **Agents that live in your texts** | Poke (acquired by Cognition, 2026), Pally (YC), Linq | Same form factor, aimed at a job with a budget behind it |

**What I rejected:** another coding agent (Cognition/Cursor own it), consumer companion bots (no business model), generic AI SDR or support (crowded), and "AI for City Hall" (12–24 month procurement).

## 2. Who pays, and why fast

The patient doesn't pay. **The organization that loses money when the patient loses coverage pays:**

| Buyer | What a lost member costs them | Why they buy now |
|---|---|---|
| **FQHCs / community health centers (wedge)** | ~$1,300–1,500/yr in Medicaid revenue per patient; ~half of FQHC patients are on Medicaid | They're already paying navigators to do this by hand. CFO-level decision, 30–60 day cycle. 1,400 FQHC orgs; each state has a Primary Care Association that buys for groups |
| Safety-net hospitals | Lapsed coverage becomes bad debt or charity care | Already pay eligibility vendors on contingency. Same budget line |
| Medicaid MCOs (expansion phase) | Capitation of ~$400–700 per member-month walks out the door | Huge contracts, but 6–12 month sales cycles. Go after them once there's outcome data |

**Pricing**
- **FQHC/hospital:** $3 per expansion-adult patient per month under management, or a $75 success fee per verified filing (their pick). Anchor: one retained patient-year is ~$1,400 to the clinic, against $36/yr for us.
- **MCO:** $1–2 PMPM on the expansion book, plus a retention bonus.

**Unit economics per member per month:** ~4 SMS turns + 1 doc extraction ≈ $0.08 LLM + $0.05 SMS. Human navigator escalation for ~5% of members ≈ $0.25. **COGS ≈ $0.40 against $3.00 price → ~87% gross margin.**

## 3. Path from $10k to $100k MRR

| Month | MRR | Milestone |
|---|---|---|
| 1 | **$10k** | One FQHC network with ~3,300 expansion adults × $3. Sell the deadline: *"Jan 1 is in 18 days and your navigators can't text 3,000 people."* |
| 2–3 | $25k | 3 FQHCs in 2 states. First Primary Care Association partnership (resells to 20–60 member clinics). |
| 4–6 | $50k | PCA channel live in 2 states. First hospital on success fee. Publish retention data: "X% of our at-risk patients kept coverage vs Y% state baseline." |
| 7–9 | $75k | First regional MCO pilot (~50k expansion adults × $1 PMPM ≈ $50k MRR on its own). |
| 10–12 | **$100k+** | ~35k covered lives across ~10 orgs. Add SNAP work requirements, which use the same evidence and the same members. |

That's ~10 customers, not 500. The first 90 days are founder-led sales through PCAs.

## 4. The moat

The LLM is not the moat. These four things are, and they compound:

1. **Per-state rules + portal agents.** 40+ states each set their own look-back, exemptions, notices and portal. Every state we encode and automate is months of work a competitor has to redo.
2. **Evidence graph.** Employer attestations ("Kroger #412 confirms 52 hrs in Nov"), verified once and reusable across members, months and programs. That's the Plaid-for-benefits endgame: one verification reused for Medicaid, SNAP and ACA.
3. **Provider embedding.** The trigger is the EHR schedule: patient checks in, Kept texts them. Fortuna-style consumer apps have to acquire users. We inherit them from the clinic, with consent already on file.
4. **Outcome data.** Which messages, asks and exemptions actually keep people covered, per state. That's what wins the MCO contracts.

## 5. Hard feedback (read this before building)

**"Why haven't 100 people done this?"** They're starting to. **Fortuna Health (YC, a16z-led $18M Series A)** is the real competitor: a consumer Medicaid navigation app that also sells to plans and providers. Others nearby: Propel (consumer benefits app), Cedar (patient payments), Lynx, and nonprofits like MyFriendBen. Benefits Data Trust, the biggest nonprofit here, shut down in 2024.

**Our angle against Fortuna:** they're consumer-first (acquire the user, monetize later). We're **provider-embedded and outcome-priced from day one**, with a texting-only UX and deep handling of gig/cash/informal workers (the hardest group to verify). That angle is real but not huge. If Fortuna moves hard into FQHCs before we sign the first 3, this becomes a knife fight. **Move in weeks, not months.**

**What kills it**
1. **Policy delay.** Litigation from 4 states, plus a reported optional CMS hold-harmless period through Jun 2027 (single source, verify). Mitigation: 6-month renewals for expansion adults happen regardless, and SNAP's expanded work requirements are already live. The engine is program-agnostic.
2. **States auto-verify well (ex parte data matching).** That would shrink the gap. The 2023–24 Medicaid unwinding says otherwise (~70% of disenrollments were procedural). Still, it caps upside in good-tech states. Pick states with weak systems first.
3. **Portal automation gets blocked.** Fallback: become a certified application counselor org and file as an authorized representative, or hand off to navigators with a pre-filled packet.
4. **Compliance surface.** HIPAA (BAA with every customer), TCPA/10DLC texting consent (inherited from the provider), and never giving legal advice. Budget for this in month 1.

**Kill criteria (be honest with yourself)**
- No signed paid pilot or LOI from 3 FQHCs/PCAs by **week 6** → stop.
- Member reply rate below **40%** within 72 hrs → the form factor fails. Fall back to navigator-copilot software, which is a smaller business.
- Retained-coverage rate not measurably above the state baseline by **month 4** → no outcome story, so no MCO deals.

## 6. What's built (this folder) and the next 2 weeks

**Built**
- [x] Deterministic rules engine: 80 hrs / $580 income test, half-time school, per-state look-back, seasonal 6-month averaging, 11 exemption classes, 30-day cure clock, revenue at risk. Tested.
- [x] SMS agent loop: inbound text → Claude structured extraction (Opus 5.5, Zod schema, low effort) → evidence → re-assessment → reply → queued state filing. Offline heuristic fallback when no API key is set.
- [x] Twilio-compatible webhook (`POST /api/inbound`, form fields `From`/`Body`/`NumMedia`, TwiML reply).
- [x] Provider dashboard: patients by risk, revenue at risk, next actions, cure deadlines. Patient page with a live thread you can role-play.

**Next 14 days**
1. Twilio 10DLC registration + real number (day 1–3; registration takes days, so start now)
2. Postgres + auth + BAA-ready hosting (day 2–4)
3. EHR roster CSV import + outbound campaign scheduler (day 4–6)
4. Vision extraction on real pay-stub/gig-screenshot images (day 5–7)
5. First state-portal filing agent, Ohio or Kentucky (day 7–12)
6. Policy-counsel review of `src/lib/rules.ts` (**before the first real patient**)

> Rule constants reflect OBBBA and CMS-2454-IFC as understood in Dec 2026, with state options as placeholders. This is a product prototype, not legal or benefits advice.
