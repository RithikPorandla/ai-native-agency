# Compliance: what Kept enforces, and what's not done

Not legal advice. Ruleset `MA-2027.1-draft` comes from public mass.gov guidance and **has not been reviewed by counsel**.

## Enforced in code (covered by `npm test`)
| Control | Where | Behavior |
|---|---|---|
| Consent before any text | `flow.send()` | No `opted_in` consent means the message is stored as **suppressed** and not sent. Recording consent requires the acknowledgment that texts are unencrypted. Re-consent after STOP requires written or signed consent |
| STOP is absolute | `compliance.keyword()` → `flow.handleInbound()` | STOP/PARAR/ALTO/CANCELAR… (accent- and case-insensitive, exact match) is handled **before** any AI. One confirmation, then nothing, including navigator messages. Only START re-enables |
| HELP / AGENT | same | HELP returns the clinic name and phone. AGENT/PERSONA/PESSOA pauses the agent and opens an escalation |
| Quiet hours | `compliance.inQuietHours()` | Anything Kept starts (intros, reminders, "filed") between 8 PM and 8 AM ET is queued to the next send window. Replies to a member's own text go out immediately |
| No harassment | `flow.nudges()` | At most one reminder, after 48h of silence. Then it hands off to a human |
| Minimum necessary | `compliance.phiFilter()` | Every outbound text is scanned and SSNs, 12-digit MassHealth IDs, DOBs and ICD codes are redacted and audited. Templates never include them. Staff screens mask the phone and ID. The agent never asks for SSNs, logins or documents |
| AI can't make legal statements | `i18n.statement()`, `flow.attest()` | The statement the member confirms is a fixed template filled with extracted numbers. The AI only produces structured facts |
| Attestation integrity | `flow.attest()` | Stores the statement (member language + English), the reply message ID, time and a SHA-256 hash. Only the member's YES creates it |
| Human files, with authorization | `flow.fileAttestation()` | Requires a navigator, a channel, a confirmation number and an explicit authorization checkbox (CAC designation + spoken authorization, or an ARD) |
| Health and distress go to people | `flow.advance()` | Health conditions → navigator (frailty form). Distress words → 988 plus a same-day call. Interpreter languages (ht, quc) → interpreter call |
| Transparency | `i18n` intro | The first text says it's an automated assistant from the clinic. Navigator messages are signed with the navigator's name |
| Inbound authenticity | `api/twilio` | Twilio HMAC signature is checked with a timing-safe compare. Unknown senders are audited, not answered |
| Audit trail | `store.audit()` | Every consent change, outreach, attestation, filing, takeover and escalation is recorded |

## Not done: blockers before real patients
1. **BAAs** with Twilio and the LLM provider (use zero data retention). Until then, keep the `heuristic()` extractor, which sends no PHI to an LLM.
2. **10DLC** brand and campaign registration (healthcare use case, with sample messages taken from `i18n.ts`).
3. **Twilio Advanced Opt-Out** on the messaging service, so STOP works even if Kept is down. Mirror it into Kept.
4. **Certified translation** of the es/pt templates (Section 1557 language access). They are drafts now.
5. **MassHealth policy-counsel review** of `policy.ts` and the statement wording.
6. **Production data store:** Postgres with encryption at rest, staff SSO, role-based access, access logging. The JSON file is demo-only.
7. **Retention policy** for transcripts and attestations (proposed: 6 years, matching the expected audits of 2027 self-attestations).
8. **Staff training:** only certified CACs file. Kept doesn't certify anyone.
9. **TCPA review** of the consent language at intake, and whether the clinic's existing patient-communication consent covers this.

## Deliberate product choices
- The agent says "your clinic will send it", never "you're covered".
- No document upload in MA 2027, because it isn't needed and it's PHI we'd rather not hold. Clinician notes are logged as a pointer ("see chart, Dr. X, date"), not as content.
- The MassHealth phone number is **not** hardcoded because it isn't verified yet. HELP points to the clinic.
