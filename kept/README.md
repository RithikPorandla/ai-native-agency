# Kept: Massachusetts

Kept texts CarePlus patients of a community health center in their own language. It finds out whether each one meets the MassHealth work rule, either by working 80 hours in a month or by being exempt. The patient confirms a one-line statement by replying YES, and a certified navigator files it with MassHealth. The clinic sees one worklist that shows who needs a person today.

This version covers Massachusetts only. The design partner is a New Bedford community health center. The clinic in the demo, *Harborview Community Health*, is fictional.

- Strategy, pricing and the honest MA caveats: **[STRATEGY.md](./STRATEGY.md)**
- How each person uses it: **[docs/USER_JOURNEYS.md](./docs/USER_JOURNEYS.md)**
- What's enforced, and what must happen before go-live: **[docs/COMPLIANCE.md](./docs/COMPLIANCE.md)**

![Worklist](docs/worklist.png)

## Run

```bash
npm install
npm test        # 13 end-to-end scenario tests (writes to /tmp, not your demo data)
npm run build && npm start     # http://localhost:3100
```

The demo clock is pinned to **Mon Dec 14, 2026, 10:00 AM ET**. Use the sidebar to jump ahead 11h (into quiet hours) or 49h (to trigger reminders), or to reset. Set `KEPT_CLOCK=live` to use real time. State is stored in `.data/kept.json`.

To use Claude for understanding messages, run `ant auth login` or set `ANTHROPIC_API_KEY`. Without either, a deterministic en/es/pt extractor runs, so the demo always works. For real SMS, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_MESSAGING_SERVICE_SID` (or `TWILIO_FROM`), then point the number's webhook at `/api/twilio`. Set `PUBLIC_URL` when running behind a proxy so signature checks pass.

## Five-minute demo

1. **Worklist**: click **Send intro texts**. Maria (Portuguese), Luz (Spanish) and Dennis get the intro. Jean-Baptiste gets nothing because no consent is on file.
2. Open **Maria** and text as her: `1`, then `trabalhei 90 horas na Market Basket em novembro`, then `sim`.
3. She's now **Ready to file**. Click *Mark filed* without ticking authorization, and it's refused. Tick it and file, and she's **Covered** and receives a "filed" text in Portuguese.
4. **Tom** said COPD makes work hard, so the agent stopped and routed him to a navigator for the frailty form.
5. **Kevin** texted STOP. Nothing can reach him by text, including a navigator.
6. Click **Reset**, then **+11h** (9 PM), then **Send intro texts**: every intro is queued until 8 AM. Click **+49h**: silent patients get exactly one reminder.
7. **Compliance**: consent counts, redactions, attestation hashes, the go-live checklist and the audit log.

## Architecture

```
SMS in ─► keywords (STOP/START/HELP/AGENT, en/es/pt), handled before any AI   lib/compliance.ts
       ─► Claude structured extraction → facts only (hours, income, child age…) lib/understand.ts
       ─► deterministic flow + MA ruleset decide everything                      lib/flow.ts, lib/policy.ts
       ─► fixed, translated templates; the AI never writes legal text            lib/i18n.ts
       ─► PHI filter → consent check → quiet-hours queue → Twilio                 lib/flow.ts send()
```

- `policy.ts`: MA constants (80 hrs / $580 / half-time school, any one month in the period; grace period to 6/30/2027; self-attestation through 2027) and `assess()`, which sets each patient's status, owner and deadline.
- `flow.ts`: the conversation state machine, attestations (SHA-256 of the exact statement plus the member's reply), navigator actions, nudges and quiet hours.
- `app/`: worklist, member case page (phone view plus next step), compliance page and the Twilio webhook.
