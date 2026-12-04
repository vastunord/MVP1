# VastuNord — rendering activation acceptance and external-input checklist

## 4 December public rollout update

The owner's current approval opens rendering to every user after Turnstile and email OTP. Paid-wallet status, the enforced provider limit, private scope and protected reservation accounting were verified. Public requests use the existing MNML funding and have no local funding campaign. The historical controlled campaign stays at five committed attempts and USD 0.495. The public composer and ordinary-email challenge passed live. The actual OTP email and a new public render were not exercised during release verification. [Current public release evidence](../../docs/GO_LIVE_EXECUTION.md)

**2 December 2026 · companion to VASTUNORD_RENDERING_TESTING_ACTIVATION.md**

This checklist separates implementation, isolated verification and canonical Production evidence. At the start of this execution, application 8e97b5b was deployed and live rendering remained closed. Update each row with the exact candidate, test/evidence link, result and timestamp. Use IMPLEMENTED / LOCALLY VERIFIED / LIVE CONFIGURED / LIVE OUTCOME OBSERVED / BLOCKED BY EXACT EXTERNAL INPUT. Do not tick a live observation on the strength of a fixture.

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
| X1 | Real Turnstile site/secret pair | LIVE CONFIGURED · Protected stage verified the presence of both settings without exposing their values. | Canonical challenge initialized and the real widget loaded. Human redemption remains open under X4. [Stage](https://github.com/vastunord/MVP1/actions/runs/46958094192) |
| X2 | Real MNML entitlement, balance and applicable unit price | LIVE CONFIGURED for controlled use. The protected probe verified v4.5-fast at USD 0.099, two design references and existing API balance for at least five units. | Protected Neon provisioned `noncommercial-vn-20261202-controlled` with five attempts / USD 0.495 and a 2 January UTC expiry. The controlled workflow binds it at build/runtime. Paid-balance provenance for ordinary public end-user output rights still requires the account-side record. [Provisioning](https://github.com/vastunord/MVP1/actions/runs/46935757864) |
| X3 | Permitted provider processing scope | The current MNML API Terms permit evaluation on a never-paid account and require arranging processing terms before sending personal data where applicable. | The controlled mode covers private synthetic evaluation without personal or third-party data. Ordinary public activation requires the actual account output-rights record and a reviewed supplier processing scope. [MNML API Terms](https://mnml.ai/legal/api-terms) |
| X4 | Controlled mailbox and human CAPTCHA | Controlled mode is live and accepts challenge initialization for the authorised mailbox. | The holder of `contact@vastu.no` has the synthetic input and must complete live CAPTCHA, code redemption and inbox observation. Keep codes and private links private. |
| X5 | Actual protected execution access | Existing GitHub workflow successfully deployed; this does not prove every future executor has every service permission. | LIVE OUTCOME OBSERVED · The existing GitHub, Vercel and pinned Frankfurt Neon path provisioned the scoped budget and promoted the closed candidate. No external migration credentials were needed. [Protected run](https://github.com/vastunord/MVP1/actions/runs/46935757864) |

The existing RESEND_API_KEY and AUTH_EMAIL_FROM were present, with sender/session-secret readiness passing. Do not demand new email credentials without diagnosing a real delivery failure.

VN_STUDIO_EMAIL_ENABLED, submission flags, the deployment override, guest wiring, output-count support, budget-row provisioning, migrations/grants and tests are engineering/configuration work once required access is available. They are not fresh business approvals.

## C. Codex implementation and configuration checklist

| ID | Acceptance requirement | Evidence/status to record |
|---|---|---|
| C01 | Actual branch/head, dirty work, live alias and rollback identified; newer work preserved. | LIVE OUTCOME OBSERVED · Started at remote `b8f1931` with a clean workspace. Initial canonical alias served `8e97b5b` / `dpl_AZt4EdTeCK9sboVCTfopQ1h4JkXQ`. |
| C02 | Three total input attachments enforced independently on homepage, Studio and APIs. | LOCALLY VERIFIED · Three attachments accepted and a fourth rejected by source intake, with the homepage and Studio limits shared. |
| C03 | Output selector offers 1–5 and its selected value reaches the authoritative batch manifest. | LOCALLY VERIFIED · The composer offers 1–5. The admission fixture checked five singles, one five-image batch and 2+2+1. |
| C04 | Actual model, ratio and quality correspond to the displayed supported choices. | IMPLEMENTED · Prajñā Lite uses MNML v4.5-fast; Auto, 1:1 and 16:9; provider-native dimensions. An original room image is required for this mode. |
| C05 | Verified-email guest can create/recover a collection without conventional account login. | IMPLEMENTED · Verified mailbox session, separate draft cookie, verified owner gallery lookup in a fresh browser, revocable emailed capability. |
| C06 | Guest intake/creation is implemented; obsolete unconditional 503 paths cannot break the active journey. | LOCALLY VERIFIED · Private intake, reservation, simulated single-output provider submissions and persisted delivery assets through the batch service. |
| C06a | Draft-cookie/guest-cookie and verified-mailbox identity association is server-validated; no client identity substitution. | LOCALLY VERIFIED · Batch and source access use the same workspace, project, session hash and verified mailbox. A foreign source is rejected. |
| C07 | Every source/reference version and intended processing permission is bound to the batch. | LOCALLY VERIFIED · The ordered immutable manifest includes each asset version hash, verified principal, purpose, parameters and supplier quote. Dispatch revalidates the versions. |
| C08 | Turnstile verifies hostname/action/session and enforces expiry/one-use rules on the server. | IMPLEMENTED · Separate mailbox and generation actions bind hostname, expiry, nonce and challenge token. The admission transaction consumes the generation receipt. The real canonical widget loaded after promotion. Human CAPTCHA redemption remains unobserved. |
| C09 | Email verification, resend limits, bounded guesses and one-time redemption work. | LOCALLY VERIFIED · The isolated mailbox suite exercises expiry, resend limits, bounded guesses and one-time redemption. Real delivery and redemption await X4. |
| C10 | Five daily output units shared across guest/member identities; Oslo date/DST enforced by server. | LOCALLY VERIFIED · Shared verified-email accounting uses the Oslo day. Pending earlier jobs retain capacity. The native contention fixture covers the last guest output unit. |
| C11 | Whole-batch quota/cost admission is atomic; insufficient capacity dispatches no children. | LOCALLY VERIFIED · Atomic batch holds; 3+3 fails entirely after a three-image batch. Failed admission leaves no children, holds or durable CAPTCHA consumption. |
| C12 | Parent/child IDs prevent identical outputs collapsing and prevent duplicate dispatch on replay. | LOCALLY VERIFIED · Distinct ordinal-derived jobs with replay-safe IDs and immutable manifests. A changed request conflicts, and repeated status/gallery access makes no supplier submission. |
| C13 | Supported provider count:1 contract retained unless native multi-output independently proven. | LOCALLY VERIFIED · The integration fixture sends two separate count:1 MNML-shaped requests, each with the original room image and two references. |
| C14 | USD 10 cap includes every relevant ledger, active reservation and unresolved earlier exposure. | LOCALLY VERIFIED · Existing cross-ledger database tests and native contention at USD 10, with earlier unresolved exposure counted. |
| C15 | Real provider budget row, verified quote, entitlement and protected binding are valid. | LIVE CONFIGURED · Current account quote and wallet capacity verified, with a five-unit USD 0.495 bounded Production row. Controlled deploy binds its verified ID. Public paid-balance provenance is separate. |
| C16 | Overcharge/unknown outcome stops new risk and retains correct holds; no blind paid retry. | LOCALLY VERIFIED · Existing ledger fixtures cover overrun, open uncertain exposure and no blind retry. Never-dispatched expired guest holds release at zero; uncertain ones remain. |
| C17 | Queued/running/partial/failed/recovered states are durable and visible with useful copy. | IMPLEMENTED · Durable per-item status and visible polling; the scheduled cleanup pass advances previously admitted batches, including their final running child. |
| C18 | Full-native-resolution deterministic watermark/brand/QR export implemented; no room regeneration. | LOCALLY VERIFIED · Brand contours, glass centre, bottom-right logo and QR decoded from two final encoded aspect ratios. |
| C19 | Final encoded hash, MIME, dimensions and attachment download are correct. | LOCALLY VERIFIED · Fixture preserves 960×720 and verifies the final downloaded bytes against the persisted SHA-256. |
| C20 | Private scoped gallery link works without password; no unrelated collection exposure. | LOCALLY VERIFIED · Scoped capability reopened after 24 hours; a mixed-expiry gallery still exposes the later item. |
| C21 | Result delivery is bound to verified mailbox and idempotent; support message does not leak private capability. | IMPLEMENTED · Verified mailbox binding and idempotent delivery, with no support copy of a new batch capability. Actual provider acceptance and inbox observation remain open. |
| C22 | Thirty-day expiry, immediate revocation, deletion retry and supplier-retention evidence handled. | LOCALLY VERIFIED · Per-image expiry, mixed expiry, link revocation and retryable private storage cleanup. Actual supplier deletion evidence remains outstanding. |
| C23 | Separate optional publication consent, restriction/case handling and withdrawal are enforced. | LOCALLY VERIFIED · Guest-owned source rights, per-image optional website publication review requests and withdrawal, immediate private restrictions and audited support-case quarantine. No guest image is automatically published; ordinary public editorial operation and supplier-side deletion remain unobserved. |
| C24 | Protected admin exposes all approved settings and real readiness/spend/holds with audit trails. | IMPLEMENTED · Protected admin shows the approved limits, current spend/holds/readiness, an auditable dispatch pause, recent guest output states, and support-case rights restrictions. Signed-in Production operation remains open. |
| C25 | Reviewed additive migrations and scoped runtime grants applied through the protected procedure if needed. | IMPLEMENTED · Uses the existing schema; no Production migration or grant mutation was performed for this candidate. Active grants are checked in preflight. |
| C26 | Release workflow supports guarded activation; unconditional false overrides resolved without unconditional true. | IMPLEMENTED · Deliberate closed/controlled/public staging, branch/head pinning, separate verified alias promotion. |
| C26a | Activation preflight enforces readiness rather than only logging it; operator/admin credentials excluded from serving Functions. | IMPLEMENTED · Activation requires protected account settings, expected runtime identity, quote/balance and permissions. Operator and direct migrator bindings are blanked for the build and Functions. |
| C27 | Effective build/runtime values verified in the actual activated candidate; closed rollback retained. | LIVE CONFIGURED · Controlled READY deployment `dpl_6eau4SE7e9MxwwF4Ez6rWL8X7UMn` passed scoped guest grants, exact five-attempt funded ledger, MNML price/balance and protected provider checks. Closed rollback `dpl_FZZkLrH43qkeHLHS4uz2BYx1Ss6T`. [Stage](https://github.com/vastunord/MVP1/actions/runs/46958094192) |
| C28 | Final source and evidence committed/pushed; alias and deployed revision independently verified. | LIVE OUTCOME OBSERVED · The exact published source and canonical deployment are recorded in [the release record](../../docs/GO_LIVE_EXECUTION.md). |

## D. Focused local and integration proof

- [x] Three reference attachments accepted; fourth rejected; output count remains independent.
- [x] Five singles, batch-five and 2+2+1 share the five-unit daily allowance.
- [x] With five units remaining, a completed/admitted three-output request makes another three-output batch fail as a whole.
- [x] Independent concurrent requests cannot exceed the final user unit or USD 10 company capacity.
- [x] Admission rollback creates no partial batch, cost hold, quota debit or external call.
- [x] N identical variants create N distinct child jobs; replay creates no extra job or provider submission.
- [x] Changed request under the same idempotency key conflicts; duplicate/out-of-order provider results settle once.
- [ ] Existing fixture verifies provider timeout and retained hold. The active browser fixture saw partial completion. Forced restarts between real MNML acceptance and commit remain unobserved.
- [x] Mailbox and generation challenge replay/expiry, verified principal binding, restricted source rights and forged quote rejection have deterministic coverage. No real Turnstile callback observed.
- [x] Guest/member same-email sharing and two-principal collection isolation pass.
- [ ] Earlier unresolved holds, midnight date guard, exact USD 10 boundary, independent admission contention and overcharge pass. Separate DST-boundary fixture remains open.
- [x] Native export dimensions/hash verified; final image QR decodes exactly to https://vastunord-web.vercel.app/en/contact.
- [x] Reopening/downloading/comparing makes no provider creation call and no extra usage debit.
- [x] Revoked/expired capability, stale download link and deletion failure/retry behave correctly.
- [x] Gallery availability/passwordless recovery matches the 30-day retention promise; no unhandled 24-hour-link dead end.
- [x] A mixed-completion-time gallery hides an expired/revoked item while preserving access to later unexpired items.
- [x] Output entitlements, provider attempts and monetary liabilities remain separately traceable after failures/reconciliation.
- [x] Required Prisma, production build, typecheck, lint and relevant tests pass on the exact candidate.
- [x] Canonical bilingual desktop/mobile smoke and reduced motion passed. The admitted UI using local doubles showed Generate, partial results and Download at 320px and 1440px. Live active mode remains open.

## E. Real Production observations — fixtures cannot close these

| ID | Live observation | Required evidence |
|---|---|---|
| L01 | Actual activation and alias | Deployment ID, source SHA, safe readiness predicates and canonical URL.  **LIVE OUTCOME OBSERVED** · Canonical alias serves controlled `942c587d44bb01812b48c33dee922659e88f7562` at `dpl_FRDZnu5bFVfnq5ktB6KHtTzArA4U`. [Readiness](https://github.com/vastunord/MVP1/actions/runs/46983951050) · [Promotion](https://github.com/vastunord/MVP1/actions/runs/46984191230) |
| L02 | Human/mailbox verification | Real challenge outcome, provider delivery state and successful code redemption; recipient observation where needed.  **LIVE OUTCOME OBSERVED** · Canonical challenge initialized and two controlled verified mailbox sessions were recorded. Verification email inbox and provider transport evidence were not independently inspected. [Read-only outcome snapshot](https://github.com/vastunord/MVP1/actions/runs/46983523056) |
| L03 | Genuine single render | **LIVE OUTCOME OBSERVED** · Two separately submitted and completed singles exist in the approved controlled ledger; USD 0.099 settled for each, no holds. The operator did not submit either during this refinement. [Read-only outcome snapshot](https://github.com/vastunord/MVP1/actions/runs/46983523056) |
| L04 | Genuine multi-output batch | **NOT OBSERVED** · Two existing single-output batches leave three approved attempts. A separate authorised human two-output batch is still pending. |
| L05 | Branded private gallery | Current-session display and reopening from emailed capability in a fresh browser without username/password.  **BLOCKED BY EXACT EXTERNAL INPUT** · An isolated fresh browser exchanged a fixture link and downloaded the native file. No live receipt exists. |
| L06 | Full-resolution file transfer | Actual downloaded bytes, dimensions, MIME/hash and decoded contact QR.  **BLOCKED BY EXACT EXTERNAL INPUT** · Native bytes/hash/QR were verified in fixtures. Two earlier stored marked WebP results are recorded at 2752×1536 and 2048×2048. A fresh-browser download and inspection of the actual bytes remain pending. |
| L07 | No duplicate debit | Reopen/compare/download/retry observations with unchanged render-unit and provider-creation counts.  **BLOCKED BY EXACT EXTERNAL INPUT** · Idempotent reads and dispatch were verified in isolation. |
| L08 | Real result email | **NOT OBSERVED** · Neither prior render has a recorded accepted result email. The updated auto-send path passed isolated testing. A human-verified render and inbox observation are still required. [Read-only outcome snapshot](https://github.com/vastunord/MVP1/actions/runs/46983523056) |
| L09 | Admin and recovery | Actual budget/holds/status visible; authorised operator kill switch and compatible recovery reference.  **LIVE CONFIGURED** · Scoped budget created, no active or uncertain holds. Anonymous admin access denied. Protected operator UI interaction awaits its own sign-in. |
| L10 | Relevant lifecycle operations | Real worker invocation/alert delivery evidence where accessible; timed expiry itself remains unverified until actually observed.  **IMPLEMENTED** · Authenticated cleanup/reconciliation/scheduled continuation have fixtures. Production authentication denies anonymous requests; automatic execution and alerts remain unobserved. |
| L11 | Whole-site smoke | NO/EN home, Studio/redirects, Gallery, Knowledge, About, Contact, FAQ/legal, Prana/Tips/Film, themes and protected admin.  **LIVE OUTCOME OBSERVED** · NO/EN and both themes, 320/390/1440px, public routes, empty private gallery, Studio redirects, Prana, and anonymous admin protection checked. |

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
