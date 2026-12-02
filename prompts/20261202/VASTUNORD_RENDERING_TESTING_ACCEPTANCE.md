# VastuNord — rendering activation acceptance and external-input checklist

**2 December 2026 · companion to VASTUNORD_RENDERING_TESTING_ACTIVATION.md**

This checklist records requirements and review findings, not completed implementation. At preparation, application 8e97b5b was deployed and live rendering remained closed. Update each row with the exact candidate, test/evidence link, result and timestamp. Use IMPLEMENTED / LOCALLY VERIFIED / LIVE CONFIGURED / LIVE OUTCOME OBSERVED / BLOCKED BY EXACT EXTERNAL INPUT. Do not tick a live observation on the strength of a fixture.

## A. Owner decisions already approved — do not ask again

- [x] Resolve the blockers, publish intended source, deploy to existing Production and perform bounded real testing.
- [x] Maximum three reference uploads/screenshots per request.
- [x] Maximum five generated images per verified identity per Europe/Oslo day, in singles or batches totalling five.
- [x] Company daily rendering cap USD 10, including outstanding cost commitments.
- [x] Free customer flow; no checkout or mandatory username/password account.
- [x] Thirty-day private results with a unique, revocable passwordless gallery link.
- [x] Every result downloadable at native resolution with watermark.
- [x] Horizontal centre glass watermark; actual logo bottom-right; contact-page QR bottom-left.
- [x] MNML rendering, existing GroqCloud Prana, existing protected admin and Production resources.

## B. Concrete external inputs — verify actual availability first

| ID | Item | Evidence at prompt preparation | Required action and who can close it |
|---|---|---|---|
| X1 | Real Turnstile site/secret pair | Both Production names missing in run 46932972738. | Codex configures/reuses through an authorised Cloudflare connection; otherwise the Cloudflare/Vercel administrator securely supplies a matching widget pair for the canonical hostname. Never paste secret values into chat. |
| X2 | Real MNML entitlement, balance and applicable unit price | Missing budget binding; this does NOT prove the provider balance is empty. | Operator verifies actual account, price, entitlement and funds; Codex provisions/reuses the durable approved budget and binds it. A genuinely empty balance requires owner-funded credit; no automatic purchase. |
| X3 | Permitted provider processing scope | Must be checked against current supplier evidence and chosen test inputs. | Use company-owned/licensed test media and the existing verified applicable terms. Ask a responsible business/privacy reviewer only for a concrete unresolved external permission or agreement. Do not invent clearance. |
| X4 | Controlled mailbox and human CAPTCHA | No live result email observed in the reviewed release. | Use the owner's authorised contact@vastu.no test mailbox or another explicitly controlled tester. Owner completes unavoidable human verification and confirms received mail when the executor cannot observe it. Never request passwords or tokens in chat. |
| X5 | Actual protected execution access | Existing GitHub workflow successfully deployed; this does not prove every future executor has every service permission. | Reuse the existing authorised GitHub/Vercel/Neon operator path. If denied, report the exact project, operation and role needed. No unrelated account or NRide fallback. |

The existing RESEND_API_KEY and AUTH_EMAIL_FROM were present, with sender/session-secret readiness passing. Do not demand new email credentials without diagnosing a real delivery failure.

VN_STUDIO_EMAIL_ENABLED, submission flags, the deployment override, guest wiring, output-count support, budget-row provisioning, migrations/grants and tests are engineering/configuration work once required access is available. They are not fresh business approvals.

## C. Codex implementation and configuration checklist

| ID | Acceptance requirement | Evidence/status to record |
|---|---|---|
| C01 | Actual branch/head, dirty work, live alias and rollback identified; newer work preserved. | Pending |
| C02 | Three total input attachments enforced independently on homepage, Studio and APIs. | Pending |
| C03 | Output selector offers 1–5 and its selected value reaches the authoritative batch manifest. | Pending |
| C04 | Actual model, ratio and quality correspond to the displayed supported choices. | Pending |
| C05 | Verified-email guest can create/recover a collection without conventional account login. | Pending |
| C06 | Guest intake/creation is implemented; obsolete unconditional 503 paths cannot break the active journey. | Pending |
| C06a | Draft-cookie/guest-cookie and verified-mailbox identity association is server-validated; no client identity substitution. | Pending |
| C07 | Every source/reference version and intended processing permission is bound to the batch. | Pending |
| C08 | Turnstile verifies hostname/action/session and enforces expiry/one-use rules on the server. | Pending |
| C09 | Email verification, resend limits, bounded guesses and one-time redemption work. | Pending |
| C10 | Five daily output units shared across guest/member identities; Oslo date/DST enforced by server. | Pending |
| C11 | Whole-batch quota/cost admission is atomic; insufficient capacity dispatches no children. | Pending |
| C12 | Parent/child IDs prevent identical outputs collapsing and prevent duplicate dispatch on replay. | Pending |
| C13 | Supported provider count:1 contract retained unless native multi-output independently proven. | Pending |
| C14 | USD 10 cap includes every relevant ledger, active reservation and unresolved earlier exposure. | Pending |
| C15 | Real provider budget row, verified quote, entitlement and protected binding are valid. | Pending |
| C16 | Overcharge/unknown outcome stops new risk and retains correct holds; no blind paid retry. | Pending |
| C17 | Queued/running/partial/failed/recovered states are durable and visible with useful copy. | Pending |
| C18 | Full-native-resolution deterministic watermark/brand/QR export implemented; no room regeneration. | Pending |
| C19 | Final encoded hash, MIME, dimensions and attachment download are correct. | Pending |
| C20 | Private scoped gallery link works without password; no unrelated collection exposure. | Pending |
| C21 | Result delivery is bound to verified mailbox and idempotent; support message does not leak private capability. | Pending |
| C22 | Thirty-day expiry, immediate revocation, deletion retry and supplier-retention evidence handled. | Pending |
| C23 | Separate optional publication consent, restriction/case handling and withdrawal are enforced. | Pending |
| C24 | Protected admin exposes all approved settings and real readiness/spend/holds with audit trails. | Pending |
| C25 | Reviewed additive migrations and scoped runtime grants applied through the protected procedure if needed. | Pending |
| C26 | Release workflow supports guarded activation; unconditional false overrides resolved without unconditional true. | Pending |
| C26a | Activation preflight enforces readiness rather than only logging it; operator/admin credentials excluded from serving Functions. | Pending |
| C27 | Effective build/runtime values verified in the actual activated candidate; closed rollback retained. | Pending |
| C28 | Final source and evidence committed/pushed; alias and deployed revision independently verified. | Pending |

## D. Focused local and integration proof

- [ ] Three reference attachments accepted; fourth rejected; output count remains independent.
- [ ] Five singles, batch-five and 2+2+1 share the five-unit daily allowance.
- [ ] With five units remaining, a completed/admitted three-output request makes another three-output batch fail as a whole.
- [ ] Independent concurrent requests cannot exceed the final user unit or USD 10 company capacity.
- [ ] Admission rollback creates no partial batch, cost hold, quota debit or external call.
- [ ] N identical variants create N distinct child jobs; replay creates no extra job or provider submission.
- [ ] Changed request under the same idempotency key conflicts; duplicate/out-of-order provider results settle once.
- [ ] Timeout after provider acceptance, process restart, partial failure and queued-job recovery retain correct states/holds.
- [ ] Captcha replay/expiry, unverified mailbox, changed/revoked source rights and forged client quotes are rejected.
- [ ] Guest/member same-email sharing and two-principal collection isolation pass.
- [ ] Oslo rollover/DST, earlier unresolved holds, exact cost boundary and overcharge behaviour pass.
- [ ] Native export dimensions/hash verified; final image QR decodes exactly to https://vastunord-web.vercel.app/en/contact.
- [ ] Reopening/downloading/comparing makes no provider creation call and no extra usage debit.
- [ ] Revoked/expired capability, stale download link and deletion failure/retry behave correctly.
- [ ] Gallery availability/passwordless recovery matches the 30-day retention promise; no unhandled 24-hour-link dead end.
- [ ] A mixed-completion-time gallery hides an expired/revoked item while preserving access to later unexpired items.
- [ ] Output entitlements, provider attempts and monetary liabilities remain separately traceable after failures/reconciliation.
- [ ] Required Prisma, production build, typecheck, lint and relevant tests pass on the exact candidate.
- [ ] Both languages/themes and mobile/desktop journeys have no broken focus, overflow or hidden Generate/Download action.

## E. Real Production observations — fixtures cannot close these

| ID | Live observation | Required evidence |
|---|---|---|
| L01 | Actual activation and alias | Deployment ID, source SHA, safe readiness predicates and canonical URL. |
| L02 | Human/mailbox verification | Real challenge outcome, provider delivery state and successful code redemption; recipient observation where needed. |
| L03 | Genuine single render | Approved source, safe request/job IDs, actual provider response/output and ledger entries. |
| L04 | Genuine multi-output batch | Actual number requested/completed, distinct children, per-item state and total reserved/settled cost. Use only legitimate remaining allowance. |
| L05 | Branded private gallery | Current-session display and reopening from emailed capability in a fresh browser without username/password. |
| L06 | Full-resolution file transfer | Actual downloaded bytes, dimensions, MIME/hash and decoded contact QR. |
| L07 | No duplicate debit | Reopen/compare/download/retry observations with unchanged render-unit and provider-creation counts. |
| L08 | Real result email | Provider acceptance/delivery evidence and received-message observation separately labelled. No private tokens in public records. |
| L09 | Admin and recovery | Actual budget/holds/status visible; authorised operator kill switch and compatible recovery reference. |
| L10 | Relevant lifecycle operations | Real worker invocation/alert delivery evidence where accessible; timed expiry itself remains unverified until actually observed. |
| L11 | Whole-site smoke | NO/EN home, Studio/redirects, Gallery, Knowledge, About, Contact, FAQ/legal, Prana/Tips/Film, themes and protected admin. |

Live tests are part of the same USD 10 cap and the tester's five-output allowance. Do not reset usage or create alternative identities to manufacture capacity. Use deterministic fixtures for broad boundary coverage and report the next eligible Oslo time if one particular genuine observation must wait.

## F. Final release record

Record:

- Actual live source SHA, deployment ID, canonical alias and compatible rollback.
- Reference limit 3, daily generated-unit limit 5, supported batch sizes/models and native sizes.
- Actual new and cumulative spend, settled charges, outstanding/uncertain holds and remaining daily capacity.
- Provider jobs/output count, real mailbox verification, result delivery, gallery reopening and downloaded-file verification.
- Changed code/configuration/migrations and meaningful local/integration checks.
- Precisely which live observations remain unverified, and the exact external action needed if any.
- Links to the updated project state, release record and this checklist. Keep all secrets, private links and customer images out of public evidence.

Do not mark the release complete while guest creation, actual output selection, atomic batching, effective activation or the live render-to-download journey remains an engineering stub.
