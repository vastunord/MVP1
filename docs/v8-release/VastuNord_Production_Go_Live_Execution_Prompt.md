Vastu Nord — Production go-live execution prompt

Dashboard, account activation, rendering, credits and live billing

Prepared 29 November 2026, Europe/Oslo. This is a continuation of V8/V8.1/V8.2, not a new architecture or a claim that the remaining services are already live.

Owner instruction to Codex

Continue the existing Vastu Nord implementation until all authorized executable Production work is complete. The immediate practical goal is that I can sign in, understand my account and allowance, upload my own image, run an authorized real MNML render, see correct usage, reopen the saved result and then test an actually configured live payment provider.

The user account dashboard is a primary deliverable. Complete it as a useful personal workspace, not a collection of links to settings or public examples. Preserve the approved branding and all 17 Studio tools.

This is one continuous execution. Do not stop after planning, a checkpoint, local tests, a homepage update, a successful migration or another frontend-only deployment. Complete independent work while isolating genuine external dependencies. Do not request permissions already provided. Obtain only genuinely missing business decisions, credentials through protected input, or user-only sign-in/payment consent.

Fixed targets and constraints

• Repository: https://github.com/vastunord/MVP1
• Existing working branch: feat/v7-brand-photo-entry, or its verified legitimate successor. Preserve newer and uncommitted work.
• Production: https://vastunord-web.vercel.app and https://vastunord-web.vercel.app/app/
• Vercel: existing vastu-nord / vastunord-web project, recorded ID prj_LyZA1xMnM4efg5U8SIAfGD4GIDc0. Verify its actual account/team binding before writes.
• Neon: project morning-morning-84319525, Production branch br-wild-unit-bhin6sli, database neondb.
• Use NeonCodexAdmin as the authorized protected access binding for all Neon operator/API work. Obtain SQL access through the existing protected procedure. The Neon API key is not a PostgreSQL connection string; preserve the separate restricted runtime DATABASE_URL and existing limited migrator.
• Production resources and actual live providers only. Create or use no new Preview, Development, cloud-test or payment-sandbox environments. Local deterministic fixtures and local Production-mode validation remain allowed.
• Preserve existing data, applied migration history, original SQL checksums, recovery reference, project history and NRide isolation.
• No automatic hosting-plan purchases, invented merchant credentials, invented prices, manufactured payer consent or fake successful transactions. A custom domain is not a prerequisite.
• Authentication remains Better Auth with Google and email/password only.
• Prana remains on the existing GroqCloud adapter. The owner’s shorthand “grok API” does not authorize silently replacing it with xAI Grok.

1. Resume from the newest evidence

Read the available AGENTS.md, newest entry of docs/PROJECT_STATE.md, docs/GREENFIELD_OVERRIDE.md, docs/v8-release/00_MASTER_EXECUTION.md, applicable V8.2 closure instructions, and only the supporting files needed for the affected work. If an older prompt file is absent, locate its existing local copy or equivalent current record. Continue from this instruction and the verified project/release documents; record the missing reference without making it a blocker, recreating the architecture or repeating completed audits.

Use the vastunord-production-recovery skill if available. If it is absent locally, use the existing repository recovery procedure; absence of an installed personal skill is not itself a release blocker. Diagnose the first causal error, make a focused fix, verify it and continue.

The last inspected branch head was evidence commit 095862171da44a5b65229c5620bb036b0c554df1. Its reported deployed application was 3491271f139fd57ee86e93f20f1b482dcbf56ba2, deployment dpl_2eBMYv5hMpTJtoXSwJLaZ82P8ES5. Treat these as a recorded baseline and verify whether a newer candidate exists.

The latest record says all eight reviewed migrations applied and the restricted runtime passed auth, asset and render permissions. The old Neon 401 and role-creation requests are closed unless new evidence demonstrates another failure. Do not rotate the key, recreate roles or rerun completed migrations to solve an unrelated account problem.

Outstanding evidence at that checkpoint:

• The controlled verified tester was not found at the recorded 15:01 Oslo check; enrollment stopped before mutation.
• No owned live private render and fresh-sign-in reopening had been observed.
• The billing record contained no VIPPS, STRIPE or BILLING variable names and no approved retail offer or supplier budget. Recheck current configuration metadata; this dated inventory is not proof it remains unchanged.
• A fresh public browser check showed payment unavailable and anonymous rendering disabled. These observations do not establish the current signed-in user’s state.
• The owner’s screenshot has an older demo strip and lacks newer account controls. Current public Studio did not show that strip. Reconcile origin, served revision and stale client state; do not assume a cache problem without evidence.
• The deployed AccountScreen does not preload the display name. A blank field therefore does not prove a missing account.
• The dashboard is mostly introductory content and recent project links. The wallet exposes paid balances but does not expose the engineering campaign’s remaining allowance.

Latest owner instructions supersede historical “billing deferred,” “noncommercial demo only,” and mandatory Preview directions. Preserve those entries as history and add a clear current status.

2. Use the actual Figma reference

Reference: https://www.figma.com/board/V3sARNNp4q0bw68tpa42q7/Final-Ecosystem-Map–For-Dev-?node-id=5-13185

The URL selects Group A. Use all relevant journey groups:

|Group                       |Node   |Apply to                                                           |
|----------------------------|-------|-------------------------------------------------------------------|
|A — Entry & Access          |5:13185|Signup, email verification, login, recovery, account eligibility   |
|B — Home / Visualization Hub|0:1    |Personal dashboard, first visit, recent work, search, notifications|
|C — Projects & Workspaces   |2:1902 |Independent workspaces, project organization and ownership         |
|D — Space Visualization     |5:3157 |Existing 17-tool registry and supported tool journeys              |
|E — Delivery & Sharing      |7:23305|Comparison, saved results, export/download and recovery            |
|F — Billing & Subscription  |7:24070|Paid access, invoices, renewals, cancellation, payment recovery    |
|G — Account & Settings      |7:24071|Profile, password, preferences, defaults and support               |
|H — Platform Resilience     |7:24072|Loading, upload/render/payment failure and session recovery        |

Reuse docs/release-execution/reference-evidence/FIGJAM_ACCESS_AND_JOURNEY_FINDINGS.md, FIGJAM_JOURNEY_NODES_AND_EDGES.json, docs/JOURNEY_PARITY_MATRIX.md and the existing designer-parity record. Query relevant nodes rather than rereading the entire board.

Useful anchors: home entry 8:32234; continue work 8:32236; first-time experience 8:32240; profile 7:31223; notification preferences 7:31280; export defaults 7:31309; invoices 7:25243; renewals 7:25287; cancellation 7:25309; session recovery 7:30399.

Interpret the source accurately:

• FigJam establishes journeys and states; it is not a pixel-perfect dashboard screenshot. Use accessible approved rendered design references and existing Vastu Nord design tokens for appearance. Record any missing visual baseline honestly.
• Independent work is intentional. Starting a visualization must not require manually creating a named project; create/reuse a secure internal ownership container.
• First-time guidance has a Skip action. Preserve selected tool and return destination through onboarding.
• “Example: 25 Credits” and “Example: 14 Day Expiry” are not approved entitlements or prices.
• Proposed browser-history collection, device fingerprinting, extra fraud flows and future email-change workflows are not automatic launch requirements.
• Generic retry arrows do not authorize duplicate paid requests.
• Keep Hardscape and Outdoor Visualization separate despite the documented naming ambiguity.
• Unsupported high-resolution exports, top-ups, multiple plans, social publishing and collaboration must not be presented as working. Complete approved capabilities; record capability-specific dependencies without making unrelated optional features block rendering.

3. Make the account dashboard the main authenticated experience

Preserve /app/ as the public gallery of all 17 tools. Make /app/dashboard the personal home after sign-in when no valid original destination exists. Preserve existing routes and deep links.

Build the dashboard from the authenticated user’s authoritative records. Do not substitute sample projects, fixed balances, fabricated activity or another user’s data.

Required dashboard panels

|Panel                    |Required content and actions                                                                                                                   |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
|Identity and readiness   |Actual display name, email, verified status, Google-link status, personal workspace and the next action needed to use the account              |
|Quick start              |Start visualization, choose a tool, upload a private image, or continue recent work; first-use guidance can be skipped                         |
|Continue working         |Owned project/workspace thumbnails, tool, last saved time, latest version and draft/running/completed/failed status; resume the correct context|
|Current renders          |Real queued/running/completed/failed jobs with durable status, useful error/recovery action and no invented progress percentages               |
|Credits and usage        |Purchased allowance separately from authorized test allowance; allocated, used, reserved/held and available units, expiry and per-job history  |
|Subscription and billing |Actual plan/state, price/currency/period, next renewal or cancellation date when known, receipts and available verified payment methods        |
|Personal library         |Owned source images, references and saved renders; compare, download, filter/search and reopen across sessions                                 |
|Notifications and support|Real render/payment/account events, mark-read/deep links where implemented, clear empty state, relevant FAQ/tutorial/support access            |

Make the most important information visible without scrolling through marketing content: identity, available allowance, Start/Continue, and active jobs. Move public inspiration into an explicitly labeled secondary section.

Profile, preferences and security

• Load existing profile data before editing. Show loading, validation, save, failure and persisted success states.
• Expose email and verification status in the account view. Distinguish email/password from linked Google without auto-merging identities.
• Preserve password recovery/change, sign-out, sign-out on all devices, account export and deletion-request handling.
• Implement real preference persistence for language/theme and supported generation/credit/product notifications. Marketing consent is separate. Do not offer toggles that silently disable required transactional/security communications.
• Export defaults must match supported formats, actual output resolution and available naming/branding behavior. Do not advertise fake 4K/8K or unsupported PDF export.
• Every visible control either performs its promised action or presents a precise truthful availability state. Do not use generic “under development” messaging as a substitute for finishing the requested account work.

Design quality

Apply the substantial glassmorphism treatment to the dashboard, sidebar, account forms, wallet, billing, projects, dialogs, job cards, notifications and mobile navigation. Reuse restrained glass layers, readable typography, consistent spacing, relevant thumbnails and clear selected/focus states.

Preserve the latest approved living-room homepage banner, centered Open Studio action, rotating 17-tool corner card and the synchronized original/concept comparison under The possibility. Preserve the compact Prajñā selector and truthful Lite/Core/Pro availability.

Support Norwegian by default and English, light/dark themes, keyboard and touch, reduced motion, readable glass-surface contrast and narrow screens. Show local dates consistently, NOK correctly and customer-friendly messages. Keep database/provider implementation details out of customer UI.

Additional visual references: build original Vastu Nord billing and profile pages

Use the four owner-supplied screenshots as visual inspiration alongside FigJam. Their filenames are image(20261129-142950).png, image(20261129-142958).png, image(20261129-143012).png and image(20261129-143035). Use their hierarchy, spacing and interaction ideas; create original Vastu Nord components and copy. Do not embed the screenshots into the product or publish raw account/billing reference screenshots in GitHub.

Use Vastu Nord’s teal/ivory palette, restrained glass layers and compact readable type in both themes. Do not copy the reference’s black/blue/purple branding. Keep the already established navigation and route structure; extend it only where a distinct personal-profile view is needed.

Shared account header. Provide account-scoped search across owned projects, renders and supported workflows, an allowance badge linked to the wallet, the appropriate plans/manage-billing action, notifications and profile access. Display real units with a clear source. A loading or failed balance lookup must not show a fabricated number or misleading zero. Never merge supplier funds into the customer’s badge.

Plans and credits selector. Build a reusable accessible dialog or page reached from Billing and the allowance badge. Show only approved plan names, NOK prices, actual included units, period, terms and supported capabilities. Reuse the same approved catalogue in pricing, checkout and the dashboard. If only one monthly plan is approved, present one honest offer. Monthly/annual switching, credit packs, recommended labels and annual savings require real approved offers; the screenshots do not authorize them.

The selector may include relevant billing FAQ content. It must preserve the selected offer and return context, trap and restore focus, close with Escape, and adapt to a full-height mobile sheet without clipped controls. Opening or closing it must never create a charge or new checkout session.

Billing page. Organize the page into Subscription, Credits & usage, and Invoices/receipts. Use a compact subscription summary with actual plan/status, provider, renewal or cancellation effect and the correct next action. Distinguish no subscription, pending checkout, active paid period, failed renewal, cancellation scheduled and expired access. An unpaid agreement is not a paid plan.

Use large readable balance figures with funding-source labels, supporting period/expiry text and a separate view of held work. Place the usage chart and recent ledger beneath the summary. The subscription action must lead to a verified configured gateway or explain the exact customer-visible availability state.

Usage chart and activity ledger. Provide useful date ranges such as 7, 30 and 90 days using real owned ledger data. Use consistent Europe/Oslo dates and period boundaries. The chart must reconcile to the same settled usage/adjustment rules as the wallet. A reservation and its settlement are not two consumptions. Pending holds and refunds/adjustments must remain distinguishable.

Provide readable axes, an accessible text/table equivalent and genuine loading, empty and error states. Never reproduce the example spike, 156-credit balance or 50-credit usage.

The activity table should include activity, funding source, safe job/reference, signed unit change, state, timestamp and a relevant owned-result action. Distinguish “Render” from its “Purchased allowance” or “Authorized test allowance” source. Support filtering and pagination where needed. Copy buttons may copy only the user’s safe record references, not credentials or private signed URLs. Reopening a history row cannot rerender the image.

Invoices and receipts. Show real date, document/period reference, plan or transaction, provider, amount/currency, payment/refund status and download/view action. Retrieve the authentic existing document. “Generate invoice” from the reference must not create a new collectible invoice, payment or credit grant. Clearly distinguish a receipt from a legally issued invoice.

My profile. Provide a personal profile overview, preferably /app/profile if no existing owned-profile route serves this purpose, with /app/settings retained for security/preferences. Apply the same server-side authentication and ownership protections as other private account routes.

Use an original branded cover treatment, avatar or initials fallback, actual name, optional bio and actual join date when available. Edit Profile must load existing values, validate changes, save and survive refresh/fresh sign-in. Photo/cover uploads use the existing private-media validation and ownership controls.

Below the profile header, show the user’s own render gallery and relevant project/workspace navigation with real thumbnails, counts, filters and statuses. Show a workflow tab only when saved workflows are actually supported. No hardcoded handles, dates, render counts or placeholder personal work.

An optional completion card can suggest a photo or short bio and reflect real completion state. It must be dismissible and must not block rendering, credits, payments or access to saved work.

The reference profile is public; Vastu Nord’s personal profile and render collection remain private by default. Label privacy clearly. Do not show “public renders” or “Copy public link” unless a separately implemented, explicit sharing choice actually permits that publication. A link to a protected account route must not imply anonymous access.

Visual acceptance. Verify the new profile, billing, wallet and plans views together on desktop and narrow mobile screens in both themes/languages. Keep consistent component styling, clear status hierarchy, responsive tables, useful empty states and usable chart labels. Confirm that every displayed metric comes from the signed-in account and changes consistently after real render/payment events.

Do not copy the reference’s dollar prices, three-tier names, 1,000/3,000/10,000 allocations, “2 months free,” video limits, parallel-render counts, 8K upscaling, DXF export, commercial licence or “no model training” assurances. Such claims require actual approved terms and provider capabilities. The screenshots authorize design inspiration, not those commercial promises.

4. Resolve the actual account and onboarding discrepancy

Use the existing authenticated browser session and canonical Production origin. Read /api/account and the server-side Better Auth session, correlate their user ID with the pinned Production database and owned workspace. Report safe identity/verification predicates, never cookies, session tokens or passwords.

If the session is absent, unverified, expired or scoped to another hostname, identify that exact condition. If the account exists, use it; do not ask the owner to create duplicate accounts because the name input is blank. Verify whether AUTH_ACCESS_MODE remains invitation-only.

Complete ordinary public Google and email/password onboarding when its Production readiness checks pass. Make the transition from controlled onboarding an intentional, verified launch configuration change under this task. Keep engineering campaign enrollment and spending restrictions separate from public authentication. Public registration grants an owned workspace, not invented free renders. Verify a genuine second authorized customer sees a truthful zero or purchased balance, cannot consume the engineering campaign and cannot access another account’s assets or billing. Do not leave invitation-only authentication silently blocking the launch.

Prove email signup, delivery/verification, returning login, safe logout, password recovery and intended-destination restoration. Prove Google consent/callback, returning sign-in, cancellation and deliberate same-account linking. Preserve existing passwords, email verification rules, anti-enumeration and session isolation.

Use an existing configured transactional sender. Verify delivery to the controlled mailbox and real callback URLs at the Production origin. Request user participation only for mailbox/Google steps that genuinely require it. Do not falsify emailVerified or reset the owner’s password for automation.

5. Complete protected Production activation

Use the existing NeonCodexAdmin protected binding in the authorized operator context. If a local process cannot read a Vercel Secret, use the existing supported protected execution path; do not print the secret, weaken its protection or keep asking for a replacement key.

Confirm target, current schema/history, roles and recovery reference through read-only checks first. Apply only reviewed, tested, non-destructive additive changes genuinely needed for the dashboard/features. Never edit applied SQL/checksums or mark unapplied migrations as applied. Preserve Git blob bytes through Windows packaging.

Use the existing limited migrator for DDL and restricted runtime for application requests. Verify the actual grants needed for account preferences, jobs, usage, payments and private assets. Keep administrative capability out of public handlers.

6. Activate controlled real MNML rendering first

Do not make merchant activation a dependency for the already-authorized bounded engineering render test.

Inspect the existing protected enrollment procedure, including apps/web/scripts/enroll-release-tester.mjs and its approved operator wrapper. Verify the genuine controlled account before enrollment. The recorded controlled address is contact@vastu.no; if the actual account differs, reconcile the intended identity and authorization without weakening verification or silently broadening the allowlist.

Preserve campaign mnml-674349-release-acceptance and historical job 674349 at US$0.099. The recorded conservative remaining ceiling is at most five further v4.5-fast single-image attempts at US$0.099 each, US$0.495 aggregate, subject to current ledger reconciliation. This is not a new allocation. Preserve existing holds, expiry and attempts; do not renew/reset an expired campaign or increase its limit.

Verify MNML_SUBMISSION_ENABLED, MNML_TEST_CAMPAIGN_ID, account eligibility, exact model/quote, available supplier funds, private-media access and runtime permissions before exposing Generate to the authorized tester.

Show server-derived readiness reasons and the corrective action: sign in, verify email, account allowance unavailable/expired/exhausted, job already processing, invalid image or provider temporarily unavailable. Keep operator-only secrets/configuration out of customer messages.

Prove one real journey using a user-approved image:

1. Sign in and create/reuse an owned workspace.
2. Upload the actual private source and supported references; validate file type, size and ownership.
3. Select a supported tool/Prajñā Lite configuration and show the exact customer units required before submission.
4. Record explicit provider-processing consent and reserve the authorized allowance atomically with the job.
5. Dispatch one MNML request; preserve idempotency key and real provider job ID.
6. Reconcile progress and final provider outcome, save the result privately and persist requested/resolved settings.
7. Compare original/result, download the actual file and see the ledger change.
8. Sign out, start a fresh session and reopen the same saved result without another charge.

Queued or uncertain work retains the appropriate hold. Reconcile the same provider job before any retry. Polling, reopening, comparison, downloading and storage recovery must never create another paid render. Apply final success/failure/refund accounting once; customer-unit release must not silently replenish engineering attempts or supplier budgets.

Keep all 17 tools navigable and accurately classified. Paid capability tests must remain within the existing allowance; do not claim 17 real renders were tested with a five-attempt ceiling.

7. Make credits understandable and correct

Maintain three separate concepts:

• Authorized engineering/test allowance.
• Purchased customer subscription units.
• Operator-approved supplier spending capacity.

Expose the user’s entitlement source, period, used units, reserved units, available units and expiry. For a tester without a subscription, show the actual test allowance instead of an unexplained empty wallet or invented paid balance.

Provide a timestamped usage ledger linked to owned jobs, with pending, settled, released and adjusted states as supported. Handle duplicates, concurrent submissions, exhaustion and reconciliation transactionally. Treat monetary amounts as integer minor units and provider costs using the existing precise accounting representation.

Private account data must not be cached across users. Refresh dashboard balances after provider/webhook outcomes. An unavailable API response is not a zero balance. Reauthentication must restore server-authorized state without leaking another user’s drafts.

8. Verify Prana on the existing GroqCloud adapter

Keep Prana, Quick tips and Film tabs, the stationary floating panel and relevant Studio brief-improvement actions. Preserve existing credential precedence and supported model unless verified current compatibility requires an authorized change.

Verify a real Production visitor consultation and authenticated tool-context response within existing limits. Confirm complete streaming/nonstreaming responses, meaningful errors, timeouts, persistent per-user/aggregate limits and no automatic duplicate inference after an uncertain request.

Keep API secrets server-only. Send only necessary user-provided context; private assets must not be sent to another provider implicitly. Verify Film links/embeds and consent behavior. Do not substitute xAI Grok merely because the owner’s shorthand says “grok.”

9. Finish live Vipps and Stripe independently

Audit current protected configuration/readiness, approved offer and merchant status. Use real Vastu Nord accounts, never NRide merchant credentials.

The actual owner-approved offer must specify plan identity/name, monthly NOK amount in øre, included image units, supported expiry/rollover policy, verified tax treatment, Norwegian/English renewal/cancellation/refund terms and version. Reuse an existing approval if present. If absent, prepare one concise decision sheet; do not invent a price, free trial, top-up, proration or extra plan.

Required integrations:

• Vipps: actual Production sales unit with Recurring enabled; correct merchant serial number, client ID/secret, subscription key, webhook configuration and supported charge/refund operations.
• Stripe: actual live account, correct secret key, matching approved live monthly Price and endpoint-specific webhook secret.
• Common: approved BILLING_APPROVED_PLAN, paid usage/checkout flags, protected reconciliation/scheduling and funded retail capacity. Inspect existing variable names and helpers instead of inventing parallel conventions.
• Retail: valid MNML_RETAIL_BUDGET_ID and active operator-approved supplier-budget row with appropriate model/quote/dates/aggregate ceilings and capacity for the promised offer. The migration created tables, not a funded budget.

Verify each gateway separately. A missing prerequisite for one gateway blocks that gateway only. Continue controlled rendering, dashboard work and a ready independent gateway. Do not switch gateways after an ambiguous charge.

Payment correctness and lifecycle

• Use hosted checkout and actual payer acceptance of the displayed approved terms. Never store raw card details.
• A return URL, completed checkout screen or Vipps ACTIVE agreement does not prove a paid charge.
• Verify merchant, customer, subscription/agreement, invoice/charge, amount, currency and billing period through authenticated provider state and valid events before granting paid units.
• Preserve raw-body signature/authentication checks, idempotency, replay protection, durable processing, duplicate/out-of-order handling and transaction rollback.
• Match Stripe endpoint event format/API version to the implemented handler. The existing adapter pins 2024-06-20; do not silently select incompatible thin events or upgrade schemas.
• Verify Vipps future-charge creation by the protected scheduler and its actual execution. Stripe recurring collection must not be duplicated by the merchant scheduler.
• Reconcile abandoned checkout, pending authentication, declined/failed payments, renewals, cancellation, expiry, refunds, partial refunds and disputes. Preserve original references and financial history.
• Use the actual supported merchant administration/API refund path; do not assume every provider portal has a refund button.
• Reuse the original receipt/invoice and payment reference. Regenerating a document must not create another collectible invoice, charge or credit grant.
• Display authentic plan/period, next scheduled action, cancellation effect, receipts, paid/refunded amounts and payment-method management in the account.
• Only expose upgrades, downgrades or top-ups supported by an approved catalogue and correct accounting. Do not fabricate them from FigJam example flows.

When one provider is ready, prepare the real approved purchase for the owner to complete. Actual payment/refund consent and provider requirements remain necessary. Observe genuine settlement, credit grant and a subsequent authorized render debit. Never manufacture a live transaction just to mark a test passed.

10. Complete the necessary launch operations

• Verify private media storage, ownership checks, short-lived download access, input validation, safe remote-source handling and separate public-gallery consent.
• Verify email recovery/delivery, request limits, protected scheduled jobs, application error reporting and job/payment reconciliation. Logs must use safe correlation IDs and exclude credentials, full payment data and private image URLs.
• Keep terms, privacy, AI processing disclosures, pricing, renewal/refund information and support contact consistent with actual business facts and enabled features. Remove obsolete generic demo/noncommercial/pre-launch wording while preserving truthful availability and AI limitations.
• Verify account export and the existing deletion/retention process, including revocation of sessions and treatment of private assets versus required financial records. Do not delete real owner data for testing.
• Check private routes are not indexed or cached publicly, public metadata/canonical links work, images load, the 17-tool navigation is intact and error/empty states offer recovery.
• Before enabling commercial checkout, verify that the actual hosting account is eligible for this use. Record a genuine applicable restriction as a commercial-release dependency while continuing permitted owner testing and independent implementation. Do not buy a plan or invent a paid-plan technical dependency.
• Preserve a compatible application rollback and database recovery reference. Document recovery steps without performing a destructive restore.
• Complete operational readiness for renewals that occur after today; report scheduler verification now and real future-renewal observation separately. Do not fabricate elapsed billing cycles.

11. Validate the final candidate meaningfully

Use affected tests to resolve concrete risks. Serialize builds/type generation/migration artifacts. Historical “94 tests passed” is not evidence for newly edited code.

|Acceptance         |Required proof                                                                                                                |
|-------------------|------------------------------------------------------------------------------------------------------------------------------|
|Account identity   |Canonical Production session matches active verified user and owned workspace                                                 |
|Onboarding         |Public Google/email registration, real verification, correct return destination, recovery and separate engineering eligibility|
|Dashboard          |Real profile, owned recent work, current jobs, allowances, billing state and useful empty/error states                        |
|Profile/preferences|Values load, save and persist after refresh/fresh sign-in                                                                     |
|Test allowance     |Authorized remaining/held/used allowance and expiry displayed correctly                                                       |
|Private rendering  |Real upload → MNML → saved result → compare → download → fresh-sign-in reopening                                              |
|Accounting         |One dispatch/debit under duplicates; conservative uncertainty; correct final settlement                                       |
|Private access     |Anonymous and another authorized user cannot access the first user’s assets, jobs or billing                                  |
|Prana              |Real Production response, correct tab/panel behavior and persistent limits                                                    |
|Vipps              |Verified live merchant/callback/scheduler configuration; genuine payment evidence when consented                              |
|Stripe             |Verified live account/Price/compatible webhook; genuine payment evidence when consented                                       |
|Paid credits       |Only confirmed paid period grants units; actual subsequent usage updates balance once                                         |
|Billing recovery   |Failure/abandonment/cancellation/refund/dispute/replay behavior tested without synthetic live charges                         |
|UX                 |Norwegian/English, light/dark, desktop/mobile, keyboard, reduced motion and readable contrast                                 |
|Operations         |Protected reconciliation, safe logs, recovery reference and exact missing external dependencies                               |
|Source and release |Intended GitHub source equals deployed artifact; current public alias and live routes verified                                |

Use deterministic local fixtures for race conditions, provider failures, webhook reordering and other cases that cannot ethically or practically be forced live. Clearly label fixture results versus actual provider outcomes. Use a genuinely separate authorized identity for live cross-user checks; never expand the engineering campaign enrollment merely to make an isolation test pass or fake a second user to obtain a passing result.

12. Commit, push, deploy and verify

Finish code, required additive migrations, source assets, lockfiles, configuration examples, focused tests and sanitized release evidence in the existing repository. Exclude real secrets, private customer media, session tokens, local dependencies and build output.

Check how Git pushes trigger Vercel before pushing so this release does not accidentally create a prohibited Preview deployment. Use the existing supported Production workflow and respect branch protection/required checks. Do not force-push or bypass controls.

Run the meaningful final validation on the exact final tree. Commit and push the intended source to GitHub, verify the remote SHA, deploy that source to the existing Production project and independently verify the current public alias. Distinguish a later evidence-only commit from the application build SHA.

Check public and authenticated pages after deployment. Confirm no stale app shell is masking the new account UI, and correlate the served version with the release. Preserve user drafts when handling an older client.

13. Update memory and report completion accurately

Update the existing project memory, owner-action register, current release record, billing evidence and acceptance checklist. Add concise dashboard/Figma node-to-route/test mappings; do not recreate the entire audit.

Record: source/deployment identity, migration state, actual account readiness, authorized allowance before/after, provider job/payment references without secrets, live outcomes, local test scope and remaining dependencies.

Report each feature as IMPLEMENTED, LOCALLY VERIFIED, LIVE CONFIGURED, LIVE OUTCOME OBSERVED or BLOCKED BY EXACT EXTERNAL INPUT. Keep these overall statuses separate:

• Public website deployed.
• Owner can perform the controlled private-render acceptance journey.
• Each payment gateway is configured and ready for a real consenting payer.
• Each gateway’s genuine payment/credit outcome has been observed.
• Commercial service can fulfill the approved offer.

Do not report the product as fully live because the homepage, migrations or local build passed. Do not leave executable dashboard/rendering work unfinished because a merchant application is pending.

The final response must provide current Production links, the pushed source/deployment identity, the account/dashboard actions available now, actual render/payment/usage outcomes, spend/holds and one consolidated list of exact external items. Include user participation only where it is truly necessary.

Final prompt review performed

This prompt was checked against the reported deployed source, current branch head, latest release records, the account screenshot, four additional billing/profile references, a fresh public Studio/pricing inspection and direct FigJam reads of Groups A, B, F, G and H. Existing Group C/D/E mappings were retained. The additional visual review checked original Vastu Nord styling, private profile defaults, truthful plan/feature claims, chart-to-ledger reconciliation, authentic receipt access and optional profile completion.

Corrections incorporated: Neon migration already complete; empty name is not proof of failed signup; screenshot revision unresolved; dashboard needs real account data; engineering quota must be visible separately from paid credits; retail requires approved supplier capacity; billing deferral is superseded; GroqCloud is preserved; genuine payer consent remains necessary; GitHub push and exact Production deployment are required. Two independent reviews also identified and resolved the risk of leaving public onboarding invitation-only, handling absent legacy prompt files, and making actual commercial-hosting eligibility an explicit sales gate without an automatic plan purchase.

This review validates prompt completeness and evidence boundaries. It does not claim that Codex has executed the remaining work or that rendering/payment activation succeeded.

Inspected source references

• https://github.com/vastunord/MVP1/blob/0958621/docs/PROJECT_STATE.md
• https://github.com/vastunord/MVP1/blob/0958621/docs/GO_LIVE_EXECUTION.md
• https://github.com/vastunord/MVP1/blob/0958621/docs/BLOCKERS_AND_OWNER_ACTIONS.md
• https://github.com/vastunord/MVP1/blob/0958621/docs/v8-release/BILLING_ACCEPTANCE.md
• https://github.com/vastunord/MVP1/blob/0958621/docs/release-execution/reference-evidence/FIGJAM_ACCESS_AND_JOURNEY_FINDINGS.md
• https://github.com/vastunord/MVP1/blob/3491271/apps/web/src/components/workspace-dashboard.tsx
• https://github.com/vastunord/MVP1/blob/3491271/apps/web/src/components/project-screens.tsx
• https://github.com/vastunord/MVP1/blob/3491271/apps/web/src/components/billing-account.tsx
• https://github.com/vastunord/MVP1/blob/3491271/apps/web/src/server/billing-store.ts
