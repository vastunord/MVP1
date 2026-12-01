# Personal workspace release · remaining actions

## Current free Studio release · 1 December 2026

The gated Studio is live at `394edb8`. The historical paid-workspace actions below apply only to those legacy services. Free rendering has the following distinct dependencies.

| Who | Pending work | Acceptance evidence needed |
|---|---|---|
| Vercel / Cloudflare project administrator | Configure managed Turnstile for `vastunord-web.vercel.app` in protected Production settings (`STUDIO_TURNSTILE_SITE_KEY`, `STUDIO_TURNSTILE_SECRET_KEY`) and set `VN_STUDIO_EMAIL_ENABLED=true`. Stage a revision and verify readiness. Leave funded dispatch closed. | Successful interactive verification and real delivery to a controlled mailbox. Sender and session-secret checks already passed. |
| Organisation supplier / privacy lead | Confirm the organisation's MNML paid-balance entitlement, applicable maximum unit charge and processing terms for the actual data selected. Supply a reviewed scope or a private record for the use. | Public API Terms allow free end-user applications. Record actual account pricing, account entitlement and any required signed processing arrangement or approved data restriction before supplier transfer. |
| Engineering | Complete funded admission for all eligible items in one transaction; bind source rights, revision, prompt, output count, session and fresh one-use CAPTCHA to dispatch. Complete per-item recovery, rights-case/admin controls and website-wide consent/withdrawal coverage. | Multi-item over-limit/replay/restriction fixtures plus final per-capability acceptance. Single-ledger and cross-ledger caps, closed endpoints and isolated storage are already covered. |
| Rights/privacy reviewer and operations | Complete asset permissions, role-assigned complaint and appeal handling, supplier deletion/retention evidence and review of affected legal copy. | Traceable approvals and redacted outcomes for each covered purpose and channel. |
| Controlled tester and operator | After gates pass, use a rights-cleared image and a real mailbox to exercise the approved live path. Verify watermark and native dimensions/hash, reopened gallery and withdrawal; verify background expiry, reconciliation and alerts. | Recorded live observations; protection against duplicate charges on download/reopen. |

[Current deployment and checks](../GO_LIVE_EXECUTION.md) · [Website operation inventory](../compliance/TOOL_AND_SURFACE_COVERAGE.md)

## Historical personal workspace actions

Reviewed 29 November 2026, Europe/Oslo. Use this checklist for the next Production session. The public origin is [vastunord-web.vercel.app](https://vastunord-web.vercel.app). A customer purchase and an owned private render reopened after a fresh login remain outstanding.

## A. Owner and provider inputs

| ID | Who | Action | What closes it |
|---|---|---|---|
| A1 | Controlled tester | Resume the deferred Production session, complete the real email or Google interaction and select a private image they can authorize for processing. A second controlled identity is needed only for the live isolation check. | Genuine verified session and consented image. Keep passwords, links and session tokens private. |
| A2 | Merchant | Approve one monthly plan code/name, tax-inclusive NOK amount in integer øre, included units, tax treatment, merchant/support details and versioned NO/EN renewal, cancellation and refund terms. Confirm period-end expiry and no rollover. | Approved catalogue matches public terms and provider price. |
| A3 | Merchant/operator | Authorize a separate retail supplier budget with model, quote, dates, attempt and aggregate limits, and verify funds for the promised units. | Funded budget row matches the protected retail binding. |
| A4 | Stripe merchant | Connect the activated live account, approved monthly NOK Price and endpoint-specific signing secret through protected settings. | Live account, Price and signed snapshot destination verified. |
| A5 | Vipps merchant | Connect the Vastu Nord live sales unit approved for Recurring and its protected credentials. | Live agreement/charge registration, sales unit and scheduler verified. |
| A6 | Payer | After readiness passes, explicitly accept the approved terms and charge for the selected gateway. Obtain separate merchant authorization for any genuine refund. | Provider-confirmed settlement, exactly one grant and an authentic receipt. |

The engineering allowance is separate. Historical job `674349` used US$0.099. At most five further `v4.5-fast` attempts and US$0.495 remain, subject to actual ledger and expiry. First enrollment establishes the 24-hour window. Reuse existing reservations and retain uncertain submissions. Enrollment or a delay cannot extend an existing window.

## B. Technical verification

| ID | Status and next verification | Dependency |
|---|---|---|
| B1 · Onboarding | Deferred by owner. Check signup, delivery, recovery, logout, fresh email/Google login, consent cancellation, identity and destination restoration. An unset `AUTH_ACCESS_MODE` permits ordinary email eligibility in code. Record the genuine ordinary-customer outcome. | A1 |
| B2 · Account | Verify owned dashboard, profile media, preferences, search, empty/error states and saved values across sessions. Earlier desktop/mobile, keyboard, theme and language fixtures passed. The four named reference PNGs are absent from this checkout; keep exact visual comparison open. | A1 for live data; original files for screenshot comparison |
| B3 · Private rendering | Read actual campaign and expiry, then prove upload, exact quote and consent, one dispatch, durable save, compare, download and reopen. Record safe job identifiers, debit and holds. | A1 and valid remaining allowance |
| B4 · Account isolation | Test private jobs, media, receipts, ledger and search with a second controlled identity. Verify scoped export. Exercise revocation/retention through a legitimate request. Preserve the owner's account. | A1; second identity only for cross-user checks |
| B5 · Prana | Verify signed-in Groq consultation and brief improvement, quotas and isolation. Public English/Norwegian replies and Film channel fallback have prior evidence. | A1 |
| B6 · Merchant readiness | Verify each gateway independently. Bind approved plan and separate funded budget. Verify callbacks at `/api/billing/webhooks/{stripe,vipps}` on the canonical origin. Enable checkout, paid usage and applicable Vipps renewals only after fulfilment and gateway checks pass. | A2, A3 and the respective A4 or A5 |
| B7 · Schedulers | Manual render authentication passed against an empty queue. Missed renewal and uncertain charge recovery passed in the local database fixture. Observe the 05:00 UTC automatic render run and an eligible job separately. Verify the 06:00 UTC billing handler after merchant activation. Stripe collects its own renewals. | Automatic-run evidence, an eligible job and the respective live merchant |
| B8 · Payment and usage | Verify genuine settlement, single grant, receipt, unit hold and settled debit using the retail budget. Reopen billing and wallet in a fresh session. Preserve deterministic coverage for delayed/duplicate events, disputes and refunds. | A6 and B6 |
| B9 · Operations | Recheck alias/source, support, customer availability and recovery. Verify alert delivery for uptime, provider cost, failed/stuck jobs and webhook backlog. Record an accountable incident contact before treating alert delivery as operational. | Named responsible recipient and delivery evidence |

## C. Later or conditional

- Observe the first genuine monthly renewal when due. Capture real refunds/disputes when they arise.
- Full database restore remains untested. An application rollback preserves the nine applied migrations. The existing recovery child is `br-royal-mode-bh8zoq0h`.
- Film publishing, annual billing, extra plans and credit packs are optional. The currently supported offer is monthly.

## Evidence

**Local scheduler and accounting follow-up.** The Vipps fixture advanced a subscription two months past due, simulated loss of the charge response and failure of the first lookup, then reran the scheduler. The database kept one pending future period at the approved fixture price with zero captured. Both lookups used the original order ID, the later lookup attached that reference and a further run found no work. Exactly one simulated charge POST occurred. The private-render fixture recovered one eligible synthetic output and found no further work on replay. Nine billing tests and one private-render test passed. These checks used local PostgreSQL and simulated providers. The next live checks are automatic invocation, eligible Production work and delivery to the responsible operator.

The final Production alias serves `dpl_Fr5vQRfCVw2T7QC3oy5PhrsM6FAH` at pushed source `197dbaec2ffdc8354ef168ed7e99f360815f0b3e`. At 17:21 Oslo the public browser verified both languages, 17 workflows, all 17 banner links, 26 FAQ entries and anonymous denials. The public pricing page returned HTTP 200. Account onboarding, a new private render and merchant transactions were outside this verification.

- The team-pinned Vercel operator resolved the earlier connector 404. The alias returned READY for `dpl_95eJ6ySqTy7Gv4xKMWV5ZXwmDkjr`, source `f6f7c82`, before the webhook readiness correction. Public home, English contact, terms, privacy and pricing returned HTTP 200. Contact, terms and privacy published `contact@vastu.no`. Mailbox delivery and legal sign-off remain separate.
- A fresh Production name inventory returned only `CRON_SECRET` among the merchant, catalogue, retail budget, authentication mode and scheduler settings checked. No live gateway could be certified. In the 04:55–06:15 UTC query on 29 November, Vercel returned no matching request records. A missing log row does not establish an outage. Automatic-run and alert delivery evidence remains open.
- The Stripe checkout check now requires the live v1 webhook endpoint and an explicit snapshot API version matching the adapter, `2024-06-20`. Unknown versions fail closed. Local tests cover mismatched, inherited and incompatible destinations plus duplicate settlement and refunds. [Stripe webhook fields](https://docs.stripe.com/api/webhook_endpoints/object) · [Stripe event formats](https://docs.stripe.com/events/how-events-work)
- Use the [release and rollback record](../GO_LIVE_EXECUTION.md), [personal account acceptance](PERSONAL_ACCOUNT_RELEASE.md) and [merchant bindings](BILLING_ACCEPTANCE.md). Keep previously completed Neon, hosting, alias and migration work out of the owner queue.
- At 17:18 Oslo the protected build operator confirmed the ready recovery child at its recorded parent LSN, a six-hour project history window, zero new engineering attempts and zero held attempts. It authenticated to the promoted render-reconciliation handler, which returned zero checked and zero completed. This was a manual invocation against the prior promoted release. The scoped Vercel API also returned zero team log drains. This leaves other alert mechanisms and actual recipient delivery unverified.
