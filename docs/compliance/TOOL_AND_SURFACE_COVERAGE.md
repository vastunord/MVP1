# Unified release implementation record · 1 December 2026

## 2 December · Guest batches

The new guest route binds each of up to three self-created sources to the verified mailbox, draft and version digest. Current supplier permission is private processing only. Ready assets have a verified marked native export, per-result expiry and a revocable, passwordless gallery. Per-image editorial review requests and withdrawals are separate from render permission. Creator withdrawal and approved support-case restrictions immediately hide affected assets. Guest publication remains closed. Current Production configuration, Engineering gaps and actual output/delivery evidence are tracked in the [rendering acceptance checklist](../../prompts/20261202/VASTUNORD_RENDERING_TESTING_ACCEPTANCE.md).

The current deployment is `394edb8`. A six-session native PostgreSQL fixture verified cross-transaction budget contention. [Canonical release and evidence](../GO_LIVE_EXECUTION.md)

Earlier Production at `c60836f` served the Studio composer and redirected the legacy editor. Anonymous private API requests were rejected. Mailbox readiness reported missing Turnstile configuration and a disabled Studio email flag. [Deployment](https://github.com/vastunord/MVP1/actions/runs/46753282671)

The subsequent private intake and gallery candidate covers the following paths in isolated PostgreSQL fixtures:

- Private source staging checks the verified mailbox, declared file digest, actual received bytes, selected scope and normalized revision. Fresh requests admit one to five owned images. Licensed or uncertain sources stay in the browser. Unused staging is eligible for cleanup after 24 hours.
- Gallery exchange sets an HttpOnly viewer cookie. Each download rechecks its collection, version, scope and item. Rotation invalidates the issued grant and derived viewer access. Download and preview use the marked delivery file.
- For new marked results, an immutable private-ready timestamp governs 30-day access. Physical deletion honors a hold and retries storage failures. The scheduled handler targets the pinned Production database and store. Automatic execution and the real mailbox-to-viewer journey require separate live evidence.

The protected `/admin/contacts` Studio panel uses the same SQL calculation as the admission guard. A disposable database fixture verified 9,999,000 microdollars of earlier uncertain reservations plus 1,000 microdollars reserved today at the exact USD 10 ceiling, a further microdollar rejected, and a price overrun. The report contains aggregate amounts and boolean configuration indicators. Operator sign-in and live interaction remain unverified.

### Earlier evidence by acceptance scope

| Acceptance scope | Current evidence | Remaining work |
|---|---|---|
| UX-01, UX-02, UP-01, UP-02, CMP-23 | The built /app composer accepts local selection, drop and paste. Each image has its own source choice. Browser checks selected and removed files, rejected six without replacing the first, retained the text and made zero creative API calls. | Server declarations bound to received bytes, persistent upload and mixed-eligibility admission. |
| PR-02, PR-03, PR-04 | The composer uses deliberate browser dictation and the existing editable Prana suggestion with undo. Customer text routes use the pinned Groq adapter. Operator summaries retain their separate adapter. Unit tests exercise structured replies and rejection paths with injected responses. | Actual microphone interaction, supplier permission and eligible live Groq capacity. |
| SCP-06, C27 | New checkout entry points no longer create Stripe or Vipps transactions. Account reads, cancellation and reconciliation handlers remain. | Verify historical obligations and protected maintenance in the merchant environment. |
| C19, C35, COST-04 | Known legacy editor links redirect to /app. Guest uploads and new render admission through the guest and signed-in render HTTP handlers are closed. Existing status, receipt and saved-result paths remain. | Verified-email/CAPTCHA admission, shared atomic output/attempt/cost reservation, dispatch, ancestry restrictions and operations coverage. Keep new creation closed. |
| GAL-09, GAL-10, CMP-42 | Versioned native-resolution watermark checkpoint inherited from be38bde. | Full per-item release gate, grant rotation and expiry, viewer/creator separation, verified marked downloads and retention worker. |
| REL-01, REL-02 | Local build, lint, standalone TypeScript, 173 unit and 4 release-service fixture checks. Built browser checks used 320, 390, 768, 1440 and 2560 CSS pixels with Norwegian/English and both themes. | Live identity, protected migration, deployment, funded test, human CAPTCHA and controlled mailbox journey. |

The mailbox fixture covers resend limits, expired codes and sessions, wrong-browser redemption, one-use tokens, exhausted guesses and duplicate CAPTCHA/nonce claims. The Turnstile adapter checks the site-configured secret, response hostname, action, timestamp and mailbox/browser binding. This guards email issuance only. Funded admission still needs a separate challenge bound to the exact render manifest. The download fixture rejects equal-length substitution, truncation and oversize before sending response bytes. Older exports without a recorded asset digest retain their prior version checks.

New guest reservations require an unexpired verified-mailbox session. The same mailbox in a different browser or network shares the five-attempt Oslo-day limit. A different verified mailbox on a shared IP has its own allowance. The global cost guard runs in the reservation transaction and before claiming dispatch. The fixture covered USD 10 exactly across both ledgers, an additional microdollar, prior-day uncertain exposure, cross-midnight dispatch and a recorded overrun. It used the embedded single-connection fixture. Independent multi-connection contention, whole-batch admission and binding rights and CAPTCHA to funded dispatch remain open.

This is partial coverage. The remaining C01–C42 inventory, case handling, public editorial rights, consent and withdrawal, legal text, admin policies, alerting, retention and recovery evidence remain open. No acceptance of Production behaviour or supplier terms has been recorded.

GitHub Actions verified the Vercel Git link, application root and Production alias at `8e17f14cd32df8f7f141da48db97b58e256a0c1c`. The Neon workflow verified its pinned Production metadata. Deployment and migration permissions remain untested. [Vercel run](https://github.com/vastunord/MVP1/actions/runs/46747715066/attempts/2) · [Neon run](https://github.com/vastunord/MVP1/actions/runs/46747562580)

MNML API Terms (23 October 2026), sections 3–8, permit free applications to deliver renders to their end users, subject to the restrictions in section 5. Section 6 states that inputs and outputs are excluded from model training and distinguishes output rights for paid API balance from evaluation or personal use on never-paid accounts. Section 7 calls for contacting MNML before sending personal data when a processing agreement is needed. The terms describe variable pricing and prepaid billing. Current account pricing, paid-balance entitlement, an applicable processing agreement for personal data and actual deletion evidence have not been established by this document. A rights-cleared image and authorised human mailbox/CAPTCHA interaction are required for the live journey. [MNML API Terms](https://mnml.ai/legal/api-terms)

## Source inventory for the remaining acceptance work

Paths below are relative to apps/web unless marked otherwise. Each row identifies the implementation to verify or replace. A source location alone supplies no rights or Production evidence.

| Surface | Implementation / next verification |
|---|---|
| C01 | src/components/header.tsx and the Studio composer. Verify footer legal/report navigation in both languages. |
| C02–C04 | marketing-home.tsx, home-comparison-rotation.tsx and marketing-pages.tsx. Establish display scope for individual images, comparison pairs and portraits. |
| C05 | published-renders.tsx and /api/gallery/published/[id]. Verify per-export release, withdrawal and cache behaviour. |
| C06–C07 | marketing-faq.tsx, editorial content, src/app/sitemap.ts and robots.ts. Verify source rights and exclusion of private metadata. |
| C08 | Marketing pricing links and /api/billing. New checkout creation is closed. Audit remaining legacy copy. |
| C09–C11 | /api/auth/[...all], /api/account and /api/account/profile-image. Preserve admin/legacy access; implement independent guest verification. |
| C12–C14 | /api/privacy/choices, /api/projects and /guest-result. Creator management and a revocable collection viewer remain open. |
| C15–C18 | free-studio.tsx, studio-photo.ts, guest/studio and saved private asset handlers. Browser-local previews and choices are implemented. Durable revision binding and all-input ancestry remain open. |
| C19–C21 | packages/contracts tool registry, /app/tools/*, studio/renders, guest/studio and studio-jobs.ts. Old editors redirect. Read/status paths stay available. New admission and worker claims require the unified policy. |
| C22–C25 | render-watermark.ts, session-results.ts, guest-download.tsx, private-render-gallery.tsx and /api/assets/[id]/download. Protected marked export creation now records dimensions, size and SHA-256 of the final encoded bytes. Delivery-time scope, expiry, revocation and complete multi-parent history still need verification. |
| C26–C28 | billing-store.ts, billing-usage.ts, billing/documents and billing/webhooks/[provider]. Verify historical obligations separately from the new free allowance. |
| C29–C30 | text-request.ts, prana.ts, studio-prompt.tsx and prana-film.tsx. Customer Prana uses Groq with bounded responses and no automatic render. Verify actual supplier terms and editorial media scope. |
| C31–C33 | /api/contact, /api/admin/support and /admin/contacts. General support and protected operator routes exist. Assigned rights/privacy cases, quarantined evidence and review/appeal need implementation. |
| C34 | apps/cms and apps/web/public. Asset availability verified during onboarding; licensing and permitted uses need asset-specific review. |
| C35–C36 | /api/internal/render-reconcile, studio-jobs.ts, vercel-private-media.ts and private delivery routes. Existing job reconciliation is separate from new dispatch. Verify provider contract and object-store eligibility, range and cache restrictions. |
| C37–C39 | AuditEvent, transactional delivery, privacy-notice.tsx and /api/privacy/choices. Verify token redaction, outbox retention and real optional tracking behaviour. |
| C40–C42 | /api/account/export, /api/account/deletion-request, studio-video.ts, marketing-pages.tsx and global navigation. Verify statutory request handling, legacy retention, actual enabled formats and approved policy text. |

The isolated provider/database fixture compared the persisted marked export SHA-256 to the bytes sent to the private storage test double, distinguished the unmarked master hash and verified that reopening did not create another record. This covers export creation only. The reproducible browser checks include replacement and resetting the replaced file's source choice. From the repository root with the built app, run the isolated wrapper followed by `pnpm --filter @vastunord/web exec env VN_TEST_CHROMIUM=/usr/bin/chromium playwright test -c tests/free-studio/playwright.config.ts`.
