# Kept

A texting agent that keeps Medicaid patients covered under the 2027 work requirements. It's sold to the clinics and health plans that lose revenue when a patient's coverage lapses.

The thesis, market, pricing, path to $100k MRR and kill criteria are in **[STRATEGY.md](./STRATEGY.md)**.

![Dashboard](docs/dashboard.png)

## Run

```bash
npm install
npm test          # rules-engine + extractor tests
npm run dev       # http://localhost:3100
```

Optional: run `ant auth login` or set `ANTHROPIC_API_KEY` to use Claude for message understanding. Without credentials the agent uses a deterministic offline extractor, so the demo always works.

## How it works

```
SMS in (Twilio webhook or demo UI)
  → Claude structured extraction (activities, exemption, notice, reply)   src/lib/agent.ts
  → evidence written to the member record
  → deterministic rules engine re-assesses status                          src/lib/rules.ts
  → reply sent; state filing queued if newly compliant/exempt
```

The LLM never decides eligibility. It turns messy texts and pay-stub photos into structured facts, and versioned, tested rules decide what those facts mean.

## Try it

Open a patient (e.g. **Robert Hale**, who has a cure window) and text as them:
- `did 45 hrs of yard work in nov for cash` → logged as a self-report; the agent asks for proof
- `i have bad back problems and see a doctor` → medically-frail exemption screen
- `here is the doctor letter [photo]` → exemption verified, filing queued

Twilio-style test:

```bash
curl -X POST localhost:3100/api/inbound -d 'From=%2B13135550107&Body=here+is+his+birth+certificate&NumMedia=1'
```
