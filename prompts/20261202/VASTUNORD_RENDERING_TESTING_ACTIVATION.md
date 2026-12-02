# VastuNord — complete live rendering and Production testing

**Owner-authorised execution prompt · 2 December 2026 · Europe/Oslo**

Repository: https://github.com/vastunord/MVP1  
Application branch: feat/v7-brand-photo-entry  
Application directory: apps/web; run repository commands from the repository root.  
Production origin: https://vastunord-web.vercel.app  
Companion acceptance file: prompts/20261202/VASTUNORD_RENDERING_TESTING_ACCEPTANCE.md

## 1. Execute the work; the owner has approved activation

Act as the engineer accountable for completing the existing free-rendering product and making the whole VastuNord site ready for genuine Production testing. Implement the remaining changes, configure accessible authorised services, verify them, commit and push the intended source, deploy to the existing Production project and prove the customer journey. This is one continuous execution with internal safety gates, not another proposal or a series of owner-approval phases.

The owner's latest explicit instruction is: “I am providing explicit approval to fix all the blockers for the rendering to start and create a strong prompt for Codex to make the whole site live for testing.”

This authorises the necessary reversible code and configuration fixes, reviewed additive migrations through the existing protected procedure, scoped permission corrections, approved provider-budget provisioning, GitHub publication, Production release and bounded real rendering tests under the limits below. It does not authorise a new paid plan, extra spending, an account top-up, third-party contractual acceptance, destructive data changes, bypassing an access denial, fabricated consent or public release of customer images.

Do not ask again whether to implement the work, whether to use the existing MNML integration, or whether the approved limits are acceptable. Use the vastunord-production-recovery skill when available and resolve build, generated-client, provider, network and release errors at their cause. If a credential or human action is genuinely unavailable, finish every independent executable task, record that precise dependency once, and continue whenever the input becomes available. Do not misreport an implementation gap as an owner action.

Maintain a short durable execution record with completed changes, current candidate, outstanding checks and the exact next action. Resume from it after context compaction; do not restart the audit or require the owner to repeat this prompt. Parallelise independent read-only reviews where useful while keeping schema changes, shared-file integration and deployments under one coordinated owner. A session interruption is an interruption, not a completed release.

Completion means live testing is genuinely possible and the relevant live observations are recorded. A green build, fixture tests, a rendered homepage, a local checkpoint, a pushed commit, an enabled button or the mere presence of a key is not completion. Do not promise that unavailable credentials or human CAPTCHA/mailbox actions can be manufactured by a prompt.

## 2. Controlling product requirements

These clarified requirements supersede conflicting older project prompts and comments for this release. Preserve historical records and all applicable platform safeguards.

| Setting | Required behaviour |
|---|---|
| Reference uploads | Maximum **3 total input attachments per request**, including files, clipboard screenshots and drag-and-drop, in any combination. They are input references, not output credits. |
| Generated images | Maximum **5 output-image units per verified user identity per Europe/Oslo calendar day**. Five singles, one batch of five, or a mixture totalling five are equivalent. |
| Batch size | Select **1, 2, 3, 4 or 5 outputs**, constrained by remaining daily allowance and company capacity. Never silently reduce a requested batch. |
| Cost to user | Free. Customer checkout, Stripe, Vipps, wallets, subscription approval and paid-plan purchases must not gate this free testing journey. Preserve legitimate legacy records and obligations. |
| Company rendering cap | **USD 10 per Oslo day**, including admitted commitments, settled charges and unresolved exposure. No automatic top-up or cap increase. |
| Provider | Existing MNML adapter; enable only genuinely supported, configured models and parameters. Prana continues through the existing **GroqCloud** adapter. Do not replace it with xAI/Grok. |
| Customer identity | Verified email and proportionate first-party abuse controls. No mandatory account registration, username/password login or customer profile. Existing administrator authentication remains protected. |
| Result access | A unique, branded, private VastuNord gallery link that opens without a username/password. Possession of the scoped link is a capability, not public publication. |
| Private retention | 30 days for each newly completed result; show expiry and implement revocation and deletion as specified below. |
| Export quality | Every output is available at full provider-native resolution with its mandatory watermark. Thumbnails may be additional display derivatives. |
| Publication | Separate optional, initially unticked, image-specific consent and existing review controls. No automatic public gallery or social publishing. |
| Administration | Existing protected admin page controls the release settings and exposes real usage, holds, provider readiness, expiry, kill switches and audit history. |
| Presentation | Preserve the latest approved glass treatment, olive/sage palette, navigation transitions, mobile layout and simple homepage composer. Do not restart the redesign or restore the retired tool sidebar/account/billing journey. |
| Locale | Norwegian Bokmål and English; preserve both themes and accessible reduced-motion behaviour. |

The maximum of three references and the maximum of five generated images are different settings. Enforce both consistently on the homepage, Studio, upload APIs, generation APIs and admin. Do not change the reference limit back to five.

## 3. Read the current state, not an obsolete checkpoint

Read AGENTS.md, the newest entries in docs/PROJECT_STATE.md, docs/GREENFIELD_OVERRIDE.md, this entire prompt and the companion acceptance file. Then consult only the relevant sections of prompts/20261201/VASTUNORD_UNIFIED_PRODUCTION_PROMPT.md, its acceptance file, docs/compliance/TOOL_AND_SURFACE_COVERAGE.md and the current release/provider runbooks. This prompt replaces older conflicting limits and activation scope; it does not remove their compatible privacy, rights, integrity or recovery requirements.

Verify the actual Git remote, branch, dirty paths, current GitHub head and live deployment before editing. Preserve newer work and coordinate one owner for schema, shared files and release actions. Never discard an unpublished change to recreate an old commit. Keep NRide entirely outside this task.

Evidence baseline reviewed for this prompt:

- Application source 8e97b5b2be8d5e3737de92f237b2b614793a45c9 was promoted to deployment dpl_AZt4EdTeCK9sboVCTfopQ1h4JkXQ.
- GitHub evidence commit 2c5ab7c5f9d919c87667b4fa6ac068f635d1e9d9 then updated project memory without changing the application.
- [Production configuration check](https://github.com/vastunord/MVP1/actions/runs/46932972738), job 143646737014, recorded six absent Production environment names. RESEND_API_KEY and AUTH_EMAIL_FROM were present. Mailbox readiness reported enabled=false, sender=true, sessionSecret=true, captcha=false.
- [Promotion verification](https://github.com/vastunord/MVP1/actions/runs/46933048463), job 143647052388, verified the canonical alias and deployed source.
- These are observed historical facts, not a substitute for checking the actual execution-time state.

## 4. Known causal blockers: inspect and fix each one

| Blocker | Verified implementation/configuration evidence | Required resolution |
|---|---|---|
| Human verification is unconfigured | STUDIO_TURNSTILE_SITE_KEY and STUDIO_TURNSTILE_SECRET_KEY were absent. | Configure a real hostname-authorised Turnstile widget and server verification. Use no test keys on Production. |
| Verified mailbox flow is switched off | VN_STUDIO_EMAIL_ENABLED was absent, although sender settings and the session secret passed presence checks. | Enable and prove mailbox verification and real transactional delivery using the existing sender. |
| Free supplier funding is not bound | MNML_NONCOMMERCIAL_BUDGET_ID was absent. | Inspect actual account entitlement, price and balance; create/reuse a valid approved budget record and bind its real ID. Missing binding is not proof that the MNML account is unfunded. |
| Submission names are missing | MNML_SUBMISSION_ENABLED and MNML_GUEST_SUBMISSION_ENABLED were absent. | Configure the intended active Production values only after the complete preflight passes. |
| Every release forcibly closes dispatch | .github/workflows/stage-production.yml supplies both submission flags as false through both --env and --build-env. | Implement an explicit guarded activation path; do not leave these unconditional overrides or replace them with unconditional true. |
| Logged readiness does not enforce readiness | verify-production-target.mjs logs mailbox readiness; release-service-checks.ts does not enforce the complete mailbox/guest activation contract. | Add a required activation preflight that fails on missing prerequisites, while keeping ordinary closed-mode builds possible. |
| Guest creation is still a stub | apps/web/src/app/api/guest/studio/route.ts rejects its legacy upload operation and unconditionally returns “New rendering unavailable” for creation. | Wire the actual verified-email guest intake and submission path to the common protected render service. Retire obsolete endpoints safely or implement them; do not assume flags remove these code paths. |
| Output controls are not connected | home-composer.tsx offers 1/2/4 and passes no output count to HomeRender. home-render.tsx submits one signed-in job with a fixed fast engine. | Add real 1–5 output selection, wire it through the server, and make model/quality/ratio selections truthful. |
| Provider/funding contracts are single-output | mnml.ts builds count:1; assertFundedStill and reserveRetailSupply in retail-render-budget.ts reject other counts. | Implement atomic batch orchestration around supported single-output provider jobs, or use native multi-output only if independently verified and equally safe. Do not simply relax these guards. |
| Identical child jobs can collapse | Existing request hashing and queued-job deduplication can identify identical variations as the same request. | Scope batch and child idempotency explicitly so N requested outputs become N distinct, replay-safe child jobs. |
| Live delivery has not been observed | Four-field delivery form and private collection worked with fixtures; no live result email was sent. | Prove the real mailbox, scoped gallery link, reopening and full-resolution download. |

Relevant source includes apps/web/src/components/{free-studio,home-composer,home-render,guest-source}.tsx; apps/web/src/server/{mnml,studio-jobs,guest-studio,retail-render-budget,studio-daily-cost}.ts; apps/web/src/lib/render-entitlement.ts; apps/web/src/app/api/guest/studio/route.ts; apps/web/src/app/api/studio/renders/route.ts; and apps/web/scripts/noncommercial-budget.mjs. Locate any newer replacements before changing them.

## 5. Complete the anonymous visitor journey

The required sequence is: open the homepage → attach up to three references → describe the change or dictate → optionally improve with Prana → select a supported model/ratio and 1–5 outputs → submit and review the processing declaration → verify mailbox and human status when needed → generate → inspect all results → compare → download → receive/open the private gallery link.

Keep local thumbnails, typing and reference selection usable without a conventional account. Do not route a verified guest into member-only /api/projects or /api/studio/renders calls without a valid guest principal and server authorisation. Reuse the existing passwordless mailbox session and private-intake service where present. Use one shared domain service for admission, costs, rights and dispatch rather than divergent guest/member implementations.

Inspect the existing cookie split: private intake uses __Host-vn-studio-draft while the legacy guest route reads __Host-vn-guest, and the legacy actor does not carry the verified-mailbox token expected by guest admission/dispatch. Deliberately connect the verified mailbox, draft session, workspace, assets and batch on the server. Do not fix this by accepting client-supplied identities or simply removing the 503 returns. Update stale copy that describes a per-network/session allowance when the actual entitlement is per verified identity.

Bind every source and reference to the verified principal, collection and immutable source revision. Show which image supplies the room geometry and which supply design references; never silently treat three references as three requested outputs. Uploads accept the supported raster formats and clipboard screenshots, validate decoded type/dimensions/size, and reject unsafe or unsupported files clearly. Do not send local image bytes to a provider while merely previewing them.

The current intake declaration covers private storage/technical validation and accepts an owned-image basis. It is not interchangeable with provider-processing permission. Implement any intended licensed-input path under the existing policy; never translate licensed, unknown or unsure rights into owned. Every child must retain the exact source/reference assignment; do not blend different rooms without the user's explicit instruction.

Keep the actual image-processing permission at submission, as requested. Explain the actual provider and intended processing briefly. Preserve choices while verification is completed. A changed file, prompt, reference role, model, output count or other material parameter creates a fresh immutable request manifest and invalidates stale admission/consent bindings as appropriate.

The existing four-field contact/enquiry form may remain, but receipt of an already generated private result must not silently require marketing consent, public-gallery consent or an unrelated sales enquiry. Match link delivery to the verified mailbox. A support notification must not contain a private capability URL, images or sensitive prompt unless that disclosure is separately authorised. Showing contact@vastu.no is not evidence that mail was sent or delivered.

Support truthful states for missing files, invalid inputs, verification required, CAPTCHA failure, quota exhausted, company capacity reached, unsupported configuration, queued, running, partial batch, failed, uncertain outcome, expired and revoked. Use actionable copy in both languages; preserve the user's draft. Show a persistent, obvious Download result action on the first result screen at desktop and phone widths.

## 6. Verified email, CAPTCHA and secure configuration

First inspect the real Production environment using metadata or redacted predicates. Never print, commit, download into public artifacts or expose secret values. Do not ask the owner to paste secrets into chat.

Required configuration to resolve, reusing existing names where the code confirms them:

| Name | Intended activation |
|---|---|
| STUDIO_TURNSTILE_SITE_KEY | Real public widget key authorised for vastunord-web.vercel.app and any actually used allowed hostname. |
| STUDIO_TURNSTILE_SECRET_KEY | Matching server-only secret in protected Production settings. |
| VN_STUDIO_EMAIL_ENABLED | true after sender, database, session and CAPTCHA readiness pass. |
| MNML_NONCOMMERCIAL_BUDGET_ID | Actual validated funded-budget row ID, not a guessed value or an old expired test campaign. |
| MNML_SUBMISSION_ENABLED | true only in the explicitly activated candidate after all hard gates pass. |
| MNML_GUEST_SUBMISSION_ENABLED | true only when the verified guest path is implemented and independently ready. |

Inspect VN_STUDIO_PRIVATE_INTAKE and all current service readiness conditions rather than assuming the six names are exhaustive. RESEND_API_KEY and AUTH_EMAIL_FROM were already present; verify their function, do not replace them merely because activation is incomplete.

Current sender checks require AUTH_EMAIL_PROVIDER=resend and AUTH_EMAIL_FROM matching no-reply@vastu.no, optionally with the approved display name. Preserve the established BETTER_AUTH_SECRET (at least 32 characters); rotating it casually can invalidate identities and capabilities. Reuse the actual MNMLAPI/MNML_API_KEY, restricted DATABASE_URL, private Blob binding and CRON_SECRET after verifying their scope. Update .env.example and the existing environment inventory with safe names/explanations, never real secret values.

Use an authorised Cloudflare connection to configure/reuse Turnstile if available. Otherwise identify the exact widget/hostname/key pair the administrator must provide through protected settings, while completing all independent code and tests. Do not switch to fake, browser-only or disabled CAPTCHA. Validate response server-side, expected hostname and action, expiration, one-use/replay protection and the session/batch relationship. Human verification at email initiation does not automatically authorise every later provider dispatch. Reconcile fresh per-generation verification with asynchronous dispatch so a legitimately admitted durable job is not broken merely because its original challenge later expires.

The current email challenge specifically expects hostname vastunord-web.vercel.app and action studio_email, with a five-minute browser/mailbox-bound nonce. A unique deployment hostname is not automatically valid for this challenge. Implement a distinct generation-bound receipt/action as needed and verify the live human flow on the allowed canonical hostname. Consume generation verification atomically with batch admission, not repeatedly for every background child call.

Rate-limit verification, resend and code redemption; retain expiry, one-time redemption and bounded guesses. Keep authenticated/verified sessions distinct from a user-supplied email string. Use same-origin mutation protection and secure, appropriately scoped cookies. Use verified mailbox plus proportionate HMACed first-party signals for abuse prevention; shared IP alone is not proof of one person. Do not introduce invasive cross-site fingerprints or claim that every device/person can be identified perfectly.

Prove actual code delivery and redemption with the controlled tester, and actual result-email acceptance/delivery with the email provider. Record recipient observation separately where required. Do not claim inbox receipt from a provider API's accepted response. Never fabricate a human CAPTCHA pass or request passwords/private links in chat. Use the legitimate user handoff only for an unavoidable human step.

## 7. Implement atomic 1–5-image batches

Prefer preserving the verified MNML count:1 contract and orchestrating N single-output child jobs under one durable batch. Select a safe bounded dispatch concurrency from the actual provider contract; do not assume native count:5 support. Existing single-render fixtures must remain valid.

Admission requirements:

1. Validate an integer output count from 1 through 5, no more than the remaining user allowance. Validate maximum three input attachments independently.
2. Build a canonical immutable batch manifest: principal, source/reference IDs and versions/hashes, prompt and revision, actual provider model and parameters, output count, policy/consent versions, quote, and request idempotency key.
3. In one database transaction, acquire quota and company-budget locks in a consistent order; verify rights, eligibility, cost, active provider budget and the applicable Oslo day; create the parent, N child jobs, N output-unit reservations and conservative cost reservations; commit all or none.
4. Do not call the existing startJob N times if each call independently commits and dispatches. Separate durable admission from the external request phase. If the fifth reservation cannot fit, no part of that batch is dispatched.
5. Give each child a stable identity derived from the batch and ordinal. Replaying the same manifest/key returns that batch. A changed manifest under the same key is rejected. Identical intended variations remain distinct child jobs; queued requestHash deduplication must not collapse them.
6. Dispatch only committed admitted jobs, with one durable claim and provider idempotency per child. No external provider call occurs within an open database transaction.
7. Reconcile each job authoritatively. Retain uncertain holds and provider identifiers. Never retry a timeout as an unrelated new paid job. Recover partial completion and crashes between provider acceptance and local persistence.
8. Handle duplicate and out-of-order completions once. Successful siblings remain usable if another child fails. Display per-item outcome and batch totals; downloading, reopening or comparing must never submit a new render.

Count generated output units and admitted reservations, not browser requests, reference images, page loads or emails. Share the same allowance across guest and member routes for the same verified identity so signing in does not reset it. A batch of five consumes five units. A 2+2+1 sequence consumes five. A sixth output, including a concurrent request, is rejected before supplier dispatch.

Track output entitlement, chargeable attempts and monetary liability as separate quantities. Preserve the applicable bounded attempt controls and derive any daily provider-attempt ceiling conservatively from the approved funding and verified price; do not reinterpret the five-image user entitlement as unlimited paid retries. Store and expose the distinction so a chargeable failed attempt cannot erase money already spent.

For terminal failures, reconcile both output and financial status. Release unused user capacity only under an explicit, tested reconciliation rule; keep all actual provider charges in the financial ledger. Uncertain outcomes must not restore capacity automatically. No automatic replacement render may create unapproved output units or spending. Explain the resulting balance clearly.

Use server-side Europe/Oslo dates including daylight-saving boundaries. A queued job crossing midnight must be revalidated under a consistent admission/dispatch accounting rule, without losing earlier exposure, granting duplicate free capacity or blindly throwing away legitimate work. Cover that rule with a focused test.

## 8. Funded provider readiness and the USD 10 cap

The existing studio-daily-cost.ts guard defines 10,000,000 micro-USD, equivalent to USD 10. Preserve or deliberately strengthen that accounting. Store currency in integer micro-USD; avoid floating-point money and browser-supplied quotes.

Before activation, authenticate the intended MNML account, verify the actual supported model and maximum unit charge, paid-balance/API entitlement, available funds and applicable data-processing scope. An API key being present is insufficient. Conversely, an absent application budget ID is not evidence that the account lacks funds. Use the existing protected provisioning script and actual durable records rather than inventing a budget identifier.

Do not assume the historical USD 0.099 quote remains valid. The present supplier guard hardcodes 99,000 micro-USD and v4.5-fast; keep it closed until that quote is verified or implement a reviewed authoritative pricing change. Do not weaken pricing checks merely to make a different model appear supported.

The USD 10 company cap applies to all live acceptance tests and customer dispatch through every reachable path. Include reservations, settled charges and unresolved obligations across legacy and new ledgers, and preserve earlier unresolved exposure at a day rollover. A batch reserves the conservative cost of all its children before the first call. Detect provider charges above the reserved maximum, retain the liability and stop new admissions. Never reset old spending, remove holds or open a second budget to evade the cap.

This approval permits configuring the stated daily cap and activation against verified existing funds; it does not authorise purchasing more provider credit. If a funding script demands a finite campaign window, lifetime ceiling or another material business value that is not already approved/configured, reuse an existing valid authorised scope or implement the approved daily-cap model. Do not invent a long-term spend authorisation or block ordinary engineering because an obsolete script requires irrelevant campaign fields. Report a genuinely unavoidable missing value precisely.

The existing supported operator path is VN_NEON_OPERATOR=fund-noncommercial through apps/web/scripts/neon-production-release.mjs and production-migrations.mjs --fund-noncommercial, with the reviewed scripts/stage-release-demo.ps1 helper semantics. Its nonsecret inputs are MNML_NONCOMMERCIAL_BUDGET_ID, MNML_NONCOMMERCIAL_MAX_ATTEMPTS, MNML_NONCOMMERCIAL_MAX_SPEND_MICROUSD, MNML_NONCOMMERCIAL_STARTS_AT and MNML_NONCOMMERCIAL_EXPIRES_AT. It requires finite UTC timestamps and refuses conflicting, inactive or expired records. Inspect and preserve that ledger. A finite daily scope derived from the approved Oslo-day policy is permissible; any rollover must retain all prior liabilities and the global cap, not reset history. Merely provisioning this row does not purchase provider credit. Provider readiness for one USD 0.099 image is not proof of capacity for an entire requested batch.

## 9. Model, quality and output controls must describe reality

The current model, quality and output menus partly describe a downloadable design brief, while actual rendering forces Prajñā Lite/fast. Remove this mismatch for live testing.

Pass the actual selected supported model, ratio and output count through the manifest, validation, quote, reservation, dispatch and result metadata. Keep approved Prajñā model names. A visible unavailable model may be clearly disabled with a short reason. If only Prajñā Lite is genuinely configured and approved, make it the actual selected/default model and do not pretend other preferences change the result.

Expose only verified provider-native sizes and ratios for the selected model. Do not promise HD/2K/4K when the request or output does not support those dimensions. An output-count selector must have 1–5 choices and change the number of generated images. Explain any supported capability limits before charging the company's budget. Preserve prompt-improvement Undo and the conversation behaviour of Prana.

## 10. Private storage, full-resolution exports and branding

Use the existing private object store for image bytes and Neon for collections, ownership, immutable revisions, jobs, hashes, capabilities, consent and audit records. Do not put large image blobs into PostgreSQL or make a public object bucket just to avoid authentication. A random collection ID alone is not authorisation.

Give every batch an explicitly scoped private result set within the existing collection model, or a separate collection where needed, with a unique branded URL and opaque high-entropy, scoped, expiring, revocable viewer capabilities. Store only token hashes where practical. A gallery URL must allow viewing/downloading authorised results without username/password while excluding unrelated results. Use noindex, private/no-store caching, no-referrer behaviour and token-safe logging. Do not embed capability tokens in analytics, third-party assets or support mail. Keep creator-management/revocation authority separate from a view-only share capability.

Check capability lifetime independently from storage lifetime: existing delivery paths can use a 24-hour link while the underlying result is retained for 30 days. Make the new gallery's access/recovery behaviour match the promised 30-day private availability. Enforce each asset's own completion-based expiry and revocation on every gallery/download request; the gallery may continue exposing its remaining unexpired, unrevoked results. Short-lived asset URLs must not outlive that asset's expiry and must respect revocation; refresh them only through a valid scoped gallery grant. Do not leave a retained result inaccessible after 24 hours with no secure passwordless recovery route. Display actual expiry accurately in both languages and email. Changing a one-day cookie alone does not repair a one-day server grant.

Retain every result at full provider-native dimensions. Compute and persist SHA-256 after the final watermark and encoding; download the same verified bytes with a correct MIME type, file extension and attachment header. A lightweight preview is not the full-resolution download. Reopening and download consume zero new render units and no provider call.

Latest owner-approved watermark layout supersedes the old diagonal default:

- A horizontal, centred VastuNord emblem/wordmark using the supplied actual contours, with the preferred translucent ivory glass treatment.
- The actual VastuNord teal-and-ivory logo at bottom-right, proportional and undistorted.
- A real, deterministic QR code at bottom-left encoding https://vastunord-web.vercel.app/en/contact, with a high-contrast quiet zone; decode-test the final exported image.
- Retain the required truthful AI-visualisation disclosure and provenance record without claiming ownership of the underlying property or third-party photograph. A watermark does not create permission or guarantee that it cannot be removed.
- Composite deterministically onto provider output without regenerating the room, resizing the full-resolution result, changing its colours/geometry or cropping it. Scale marks to the actual image dimensions, keep them within safe margins and avoid needless obstruction. Check the brand assets from the repository, not an AI-redrawn substitute.

Re-use existing tracing to map source/reference versions → request/consent → batch/child → provider job → final encoded asset/hash → delivery/access events → publication/revocation/deletion. Do not log unnecessary personal data or turn a contact QR into an open private-gallery link.

Expire new private results after 30 days according to the existing completion-based policy. Revocation or expiry must immediately deny view/download, including stale signed URLs. The cleanup worker must remove originals/derivatives as applicable, retry storage failures and record supplier deletion or retention limitations truthfully. Do not prematurely erase financial/security evidence or apply a new retention rule retroactively to legitimate legacy data without its reviewed policy.

## 11. Rights, consent and admin controls are live-path requirements

Complete the compatible controls in the unified compliance specification across all reachable source intake, reference use, provider dispatch, export, email, gallery and surviving legacy routes. Bind the processing declaration to each affected immutable source revision and intended purpose. A screenshot, a public listing, a property ownership claim, a checkbox or a watermark is not itself proof of a licence. Prevent known prohibited, withdrawn or unresolved restricted uses from dispatch/publication. Do not promise automatic detection of all copyrighted content.

Keep private processing separate from optional publication and marketing. Implement owner management, complaint/case handling, restriction, withdrawal and audit evidence through the existing protected admin. Public descriptions must not invent property facts or credentials. Use synthetic/company-owned/licensed images for acceptance tests when provider processing terms do not yet authorise broader customer personal data; keep the broader affected use closed and finish the permitted testing path.

Admin must show real readiness predicates, remaining capacity, settled/held/uncertain spend, user output units, batch/child status, failures, retries, expiring/revoked collections and provider identifiers safe for operators. Expose separate controls for reference limit=3, output quota=5, max batch=5, timezone=Europe/Oslo, private retention=30 days and company daily cap=USD 10. Secrets stay outside the browser. Enforce values on the server and audit changes; no client-only cap, hidden test bypass or automatic increase beyond owner approval.

## 12. Fix the release workflow, then activate deliberately

Use only the existing Production resources. Do not create a new Preview, Development or payment-sandbox environment, buy a plan, create a new app, reset the database or restart the architecture. Local builds and isolated local database/provider fixtures are allowed.

Verify the VastuNord project/team before mutation. The reviewed release workflow pins project prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0 and team team_XXq1MkmBmNipFuTqB7Ozv6GV. Verify the Neon target against the existing protected project/branch records; use NeonCodexAdmin for administrative tasks only, never as a public runtime credential. Preserve applied checksums and use additive migrations and scoped grants through the approved migrator. Do not use migrate reset, destructive push or history rewriting.

Carry the reviewed operator-secret isolation into the cloud release workflow. The historical staging helper explicitly sets the serving runtime's NeonCodexAdmin value empty; the current workflow does not show that isolation. Inspect actual scope without disclosing the value and ensure neither the admin API binding nor a direct migrator URI is available to serving Functions. Keep VN_NEON_OPERATOR=off on ordinary builds and use the protected operator only for the deliberate scoped action. Preserve and deliberately update pinned migration manifests/baselines when adding reviewed migrations. This source finding is a reason to verify isolation, not proof that a secret was exposed.

Keep VN_PRANA_DIAGNOSTIC=0 unless its specific side effects are required and authorised; it is not a harmless configuration check. Separate read-only catalog/account/domain probes from actual Prana inference and MNML submissions. Real generation tests use the approved budget and clear evidence labels.

Replace the workflow's unconditional false submission overrides with a deliberate, auditable activation mode that defaults closed and only opens when the preflight succeeds. Preserve the ability to stage safely closed, preserve rollback identity, and ensure the activated deployment actually receives intended build-time AND runtime values. Project environment variables do not override an explicit deployment false value. Do not globally replace false with true or remove operational kill switches. Use repository/environment settings and the approved release mechanism rather than an unprotected public toggle.

After preflight, build the exact activated candidate with complete rights, mailbox, storage, budget and guest/batch implementation. Promote the verified candidate through the existing Production process, validate the canonical alias and source, and observe the actual effective flags/readiness without exposing secrets. A configuration change requires the appropriate fresh deployment; do not promote an old closed artifact and call it active.

Avoid a circular gate that demands a successful live render before any controlled live dispatch can be enabled. First pass code/integration/configuration preflight, then use a bounded controlled test rollout on the canonical origin, prove the real journey, and open the approved ordinary testing path once it is safe. These are internal execution steps, not fresh owner approvals. Any temporary tester restriction must be documented and must not remain silently in place after claiming the public testing journey is open.

Keep ordinary requests safe during rollout. On a live failure, stop new submissions, preserve existing jobs and holds, reconcile their outcomes and use a schema-compatible rollback if needed. Keep private result access and necessary reconciliation available. Do not roll back to an obsolete app that cannot safely handle the new admitted jobs.

## 13. Meaningful validation and live acceptance

Use the actual current repository scripts. The last known root sequence is pnpm install --frozen-lockfile, pnpm build, pnpm typecheck, pnpm lint, pnpm test; inspect current package scripts and run Prisma generation/validation and affected integration tests as required. Serialize commands that replace generated Prisma or Next files. Resolve binaries.prisma.sh or other genuine dependency-network access through supported environment allowances, never by disabling TLS/checksums or skipping code generation.

Complete the companion checklist. Essential deterministic/integration checks include:

- Three references accepted and a fourth rejected, independently of a 1–5 output selection.
- Five singles, batch five and 2+2+1 quota equivalence; 3+3 with only five remaining rejects the second whole batch. Race the final available unit and company capacity using independent database transactions/connections.
- No external dispatch after any failed whole-batch admission; no partial cost/unit reservation; distinct sibling jobs despite identical prompts; replay creates no extra child or provider request; conflicting manifest under the same key rejected.
- Guest/member same-email quota sharing; two controlled principals/collections cannot read or modify one another's private assets, mail delivery or management capabilities.
- Rights/source revision changed or revoked after intake; expired/replayed CAPTCHA; unverified mailbox; forged client quote; unsupported model/count; origin and upload validation.
- Exact USD 10 boundary, outstanding earlier holds, a provider overcharge, unknown response after submission, partial completion, crash recovery, out-of-order completion and Oslo day/DST boundaries.
- Native dimensions and final hashes, real QR decoding, attachment transfer, private gallery isolation/reopening, revoked and expired link denial, deletion retries and duplicate result-email handling.
- Queue polling/recovery for both queued and running jobs; durable completion survives leaving the page. Do not leave the UI polling only RUNNING while QUEUED jobs get stranded.

Then perform bounded live tests with a controlled verified mailbox and rights-cleared images, within the same USD 10 and five-output limits. First reconcile existing tester usage and holds. Prove the real anonymous entry → references → verification → one actual MNML render → durable watermark/export → private collection → email delivery → reopening from the link in a fresh browser → comparison and full-resolution file download. Also prove a real multi-output batch if remaining legitimate allowance permits; use local concurrency fixtures for boundary cases rather than wasting paid renders. Do not clear usage, rotate identities or fake timestamps to evade the cap. If daily capacity is legitimately exhausted, keep the site safely live, report the exact next eligible Oslo time and retain truthful unverified status for that particular observation.

Smoke-test all public routes and visible interactions affected by this release: Norwegian/English home, Studio entry and legacy redirects, Gallery, Knowledge, About, Contact, FAQ, privacy/terms, theme controls, Ask Prana conversation, Quick Tips, Film and protected admin. Verify Prana prompt improvement through Groq where configured, including failure/Undo. Check mobile 320×568, a representative phone and desktop, keyboard focus, accessible dialogs, reduced motion, layout overflow, readable glass contrast and a visible Generate/Download action. Preserve the already working site refinements. Do not rerun an unrelated exhaustive redesign audit.

Use authorised transactional email only for the controlled test and requested delivery/contact journeys. Do not send marketing, unrequested invitations or third-party messages. For any unavoidable human interaction, prepare the exact page and action, request it once, then resume the remaining work.

## 14. Required completion records and final report

Update docs/PROJECT_STATE.md, docs/GO_LIVE_EXECUTION.md, docs/v8-release/REMAINING_ACTIONS.md, the affected compliance coverage and the companion checklist. Preserve old evidence as historical, and stop leaving obsolete merchant requirements in the free-rendering owner queue.

Use distinct statuses: IMPLEMENTED, LOCALLY VERIFIED, LIVE CONFIGURED, LIVE OUTCOME OBSERVED, or BLOCKED BY EXACT EXTERNAL INPUT. For every remaining item name the exact setting/action/role, what was already tried, what evidence would close it, and the independent work completed. No generic “owner approval pending”: the activation and limits above are already approved.

Commit and push the intended source and updated evidence. Follow the existing Production deployment/recovery procedure, verify the public alias/source and effective configuration, and provide direct links to the tested homepage/gallery entry, GitHub source, deployment/run evidence and checklist. Do not include private gallery capabilities or secrets in public GitHub evidence.

The final response must state: what is actually live; the verified three-reference/five-output behaviour; real provider jobs and output counts; actual new/cumulative spend and unresolved holds; actual email and download observations; deployed source/deployment and rollback; and only the concrete remaining external inputs. If a feature is implemented but not observed live, say so plainly. Continue through recoverable errors until all authorised executable work is complete.

## 15. Acceptance contract

The release is ready for real customer-style testing only when a person without a conventional account can open the canonical site, submit a supported request with up to three references, generate the requested 1–5 watermarked native-resolution images within allowance, receive/open the private result link and download the correct files, while quota, USD 10 exposure, permissions, revocation, retention and recovery remain enforced.

Engineering gaps are Codex's work. Genuinely absent provider credentials, funds, applicable external rights/contracts or human verification are specific external inputs. Finish the first category and identify the second accurately. Do not substitute another frontend-only deployment for this acceptance contract.
