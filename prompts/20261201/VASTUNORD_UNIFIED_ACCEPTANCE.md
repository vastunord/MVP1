# VASTU NORD — UNIFIED STUDIO AND COMPLIANCE ACCEPTANCE

**Version:** 1 December 2026.  
**Authority:** VASTUNORD_UNIFIED_PRODUCTION_PROMPT.md.  
**Status:** Partial implementation. Recorded PASS rows apply to the gated deployed revision. The funded customer journey remains open for implementation and live verification.

This checklist combines all 113 Studio checks with 66 compliance integration checks. The earlier 142 compliance checks are mapped into these controls in SOURCE_REQUIREMENTS_MAP.md, with obsolete account/billing/menu requirements adapted explicitly.

See the [current partial implementation and local test record](../../docs/compliance/TOOL_AND_SURFACE_COVERAGE.md). The gated Production composer has separate deployment and route evidence. Private source intake, gallery revocation and 30-day expiry have isolated database fixture evidence. Live mailbox delivery, funded dispatch and scheduled physical expiry remain open. [Release handoff](../../docs/PROJECT_STATE.md)

## Recording evidence

Statuses: NOT VERIFIED, PASS, FAIL, BLOCKED EXTERNAL, or NOT APPLICABLE. NOT APPLICABLE needs source/configuration evidence and a reason; a broken feature is not inapplicable. Retired UI does not exempt a surviving backend endpoint from protection.

P0 is required before the affected processing/access capability is enabled. P1 is required for complete release of the affected feature. No average score overrides a critical failed gate. Conditional signing, property-advertising or absent media formats need an explicit applicability decision, not a fabricated implementation.

For each PASS record actual route/worker, source SHA and configuration/deployment, test or reviewed document, expected/observed result, date, reviewer and sanitised evidence location. Keep confidential source images, licences, cases, identifiers and secrets outside public GitHub. Code can implement a check; it cannot manufacture a legal permission, agreement, human decision or supplier acknowledgement.

Reuse relevant existing evidence only where the control/source/configuration is unchanged and applicability is explained. Run affected final-candidate verification. All rows start NOT VERIFIED because preparing the prompt pack did not execute these controls.

**Already approved:** five output images per verified identity per Oslo day; maximum five attachments/outputs per batch; USD 10 company daily commitment cap; private results for 30 days from first PRIVATE_READY; every generated result at native resolution with watermark; passwordless galleries; free customer flow and existing protected admin. Do not ask for those approvals again.

## A. Scope and existing resources

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| SCP-01 | Read current project memory, actual worktree/local commits, GitHub head and Production alias; preserve unpublished work. | Record observed source/deployment and a focused implementation delta. | ENG | P0 | PASS · 1 Dec, engineering verification, deployed 394edb8. [Evidence](../../docs/GO_LIVE_EXECUTION.md) |
| SCP-02 | Free Studio scope overrides old one-per-day, paid-credit, mandatory account and visible tool-menu rules. | Current configuration and rendered navigation agree with the master prompt. | ENG | P0 | NOT VERIFIED |
| SCP-03 | Keep Better Auth admin security, legacy private assets, migration history and NRide isolation. | Diff/review and focused permission/migration checks. | ENG | P0 | NOT VERIFIED |
| SCP-04 | Use the existing Production resources and protected NeonCodexAdmin operator binding; runtime remains restricted. | Redacted resource identity and successful least-privilege checks; no credentials in evidence. | ENG | P0 | NOT VERIFIED |
| SCP-05 | No new cloud Preview/Development/payment sandbox, unapproved plan purchase or database reset. | Resource/deployment change review. | ENG | P0 | NOT VERIFIED |
| SCP-06 | Close new Stripe/Vipps checkout server-side; preserve any genuine historical obligations. | Legacy purchase requests rejected; required maintenance remains authorised. | ENG | P0 | NOT VERIFIED |

## B. Studio design and accessibility

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| UX-01 | One coherent upload → composer → verification → results journey; no left tool sidebar/minor-tool catalogue/customer account menus. | Actual final desktop/mobile screenshots and navigation inspection. | UX + ENG | P1 | NOT VERIFIED |
| UX-02 | Broad top upload area and primary generation action are easy to find; decorative hero does not displace the workspace. | First viewport at representative laptop and phone sizes. | UX + ENG | P1 | NOT VERIFIED |
| UX-03 | Glass surfaces are visible across upload, composer, statuses, results and gallery in light and dark themes. | Full-page images, measured composited contrast and opaque fallback inspection. | UX + ENG | P1 | NOT VERIFIED |
| UX-04 | Vastu branding and owned/licensed imagery; competitor screenshots are reference material only. | Asset inventory, output inspection and source diff. | UX + ENG | P1 | NOT VERIFIED |
| UX-05 | English/Norwegian text fits at 320, 390, 768, 1440 and 2560px; long names/prompts do not overflow. | Responsive browser observations; no page-level horizontal scroll. | UX + ENG | P1 | NOT VERIFIED |
| UX-06 | Keyboard, screen reader names, visible focus, dialogs, errors and live progress are usable. | Focused manual assistive/keyboard checks plus useful automated checks. | UX + ENG | P1 | NOT VERIFIED |
| UX-07 | Motion respects reduced motion; Prana/cookie controls do not cover upload, Generate or Download. | Reduced-motion and mobile keyboard states. | UX + ENG | P1 | NOT VERIFIED |
| UX-08 | Empty, verification, expiry, partial failure, capacity exhaustion and recovery states are professionally styled. | State screenshots; no generic unstyled error dead ends. | UX + ENG | P1 | NOT VERIFIED |
| UX-09 | Body/input text and touch targets remain comfortable; typography is not shrunk to hide layout defects. | Measured representative text/targets and final visual review. | UX + ENG | P1 | NOT VERIFIED |
| UX-10 | Unknown provider work shows Checking status, not a new-generation retry; per-item progress is truthful and ready outputs remain accessible. | Rejected, uncertain and partially ready batch browser states; no fabricated percentages. | UX + ENG | P1 | NOT VERIFIED |

## C. Uploads, prompting and provider routing

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| UP-01 | Accept a maximum of five mixed file uploads and user-initiated pasted screenshots. | Local browser test with mixed inputs; sixth attachment rejected clearly. | ENG | P0 | NOT VERIFIED |
| UP-02 | Each tile has an actual thumbnail when possible, filename, status and removal/replacement action. | One/five inputs, pasted filename, long-name and invalid-format states. | ENG | P0 | NOT VERIFIED |
| UP-03 | Server validates decoded types, pixel/byte/count limits and private source binding. | Spoofed MIME, oversized input, invalid image and cross-session source rejection. | ENG | P0 | NOT VERIFIED |
| UP-04 | No background clipboard reading, arbitrary URL import, active-content upload or unnecessary EXIF/GPS disclosure. | Permissions, endpoint and processed-file metadata checks. | ENG | P0 | NOT VERIFIED |
| UP-05 | Each source maps to its output; reference roles are explicit and actually supported by the selected provider path. | Provider-call manifest test; unsupported references cannot be silently ignored. | ENG | P0 | NOT VERIFIED |
| UP-06 | Dynamic output count and remaining allowance reflect actual selected source roles. | One/five inputs and source/reference mixtures show correct counts. | ENG | P0 | NOT VERIFIED |
| UP-07 | Unverified uploads cannot become unbounded storage; abandoned temporary files expire. | Upload throttling and local expiry tests plus Production job configuration. | ENG | P0 | NOT VERIFIED |
| PR-01 | Heading is Model; approved model names remain unchanged; only eligible models are offered. | Rendered labels and adapter capability matrix. | UX + ENG | P1 | NOT VERIFIED |
| PR-02 | Dictation has explicit permission, stop/cancel, editable transcript and typing fallback. | Supported, denied and unavailable browser paths; no false local-processing promise. | UX + ENG | P0 | NOT VERIFIED |
| PR-03 | Improve using Prana uses the existing GroqCloud adapter, preserves original text and supports undo. | Configured-adapter inspection and focused conversation tests. | UX + ENG | P0 | NOT VERIFIED |
| PR-04 | Prana improvement never auto-renders, consumes no image unit and has bounded separate usage. | Provider/ledger assertions and quota/error UI. | UX + ENG | P0 | NOT VERIFIED |
| PR-05 | Relevant Prana follow-up conversation, Enter/Shift+Enter, Quick Tips and Film remain coherent. | Focused keyboard/panel checks; no hidden Generate/Download control. | UX + ENG | P0 | NOT VERIFIED |
| PR-06 | Prompt/image text cannot authorise privileged actions, choose arbitrary endpoints or bypass policy. | Adversarial input/routing tests using allowlisted provider operations. | UX + ENG | P0 | NOT VERIFIED |

## D. Daily output quota and recovery

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| QUO-01 | Five individual completed outputs use five units; the sixth is blocked. | Isolated ledger/provider-spy test with no Production spend. | ENG | P0 | NOT VERIFIED |
| QUO-02 | A five-output batch uses five units; mixed 2+3 behaves identically. | Isolated batch/ledger assertions. | ENG | P0 | NOT VERIFIED |
| QUO-03 | A batch larger than remaining allowance makes zero provider creation calls. | Two remaining plus five requested; clear explicit reduction option. | ENG | P0 | NOT VERIFIED |
| QUO-04 | Simultaneous submissions cannot exceed completed plus reserved output allowance. | Database concurrency test with shared verified principal. | ENG | P0 | NOT VERIFIED |
| QUO-05 | Five creation attempts/day includes charged retries; validation errors and polling do not consume attempts. | Boundary and failure-path tests; no unlimited retry loop. | ENG | P0 | NOT VERIFIED |
| QUO-06 | Duplicate operation keys, refreshes, callbacks and worker restarts do not duplicate provider creation. | Idempotency/outbox crash-recovery tests. | ENG | P0 | NOT VERIFIED |
| QUO-07 | Unknown provider outcome retains quota/cost holds until reconciled. | Timeout then late-success test; no blind second generation. | ENG | P0 | NOT VERIFIED |
| QUO-08 | Partial batches recover only failed eligible items; successful siblings remain unchanged. | Per-item state and provider-job identity assertions. | ENG | P0 | NOT VERIFIED |
| QUO-09 | Watermark, storage or email failure retries processing/delivery of the existing result. | Provider creation count stays unchanged during recovery. | ENG | P0 | NOT VERIFIED |
| QUO-10 | Oslo dates, DST and queued-unsent work across midnight enforce the correct day. | Clock-controlled tests including 23/25-hour days. | ENG | P0 | NOT VERIFIED |
| QUO-11 | Reopening, preview, compare, download, resend and prompt improvement use zero output units. | Ledger and provider-spy assertions. | ENG | P0 | NOT VERIFIED |
| QUO-12 | Confirmed failed result may release output quota, but an actual provider charge remains recorded. | Separated customer allowance and financial reconciliation tests. | ENG | P0 | NOT VERIFIED |
| QUO-13 | Output, attempt and cost reservations plus outbox are admitted together; dispatch claims them without reserving twice. | Transaction rollback/concurrency tests; no partial or duplicate reservation. | ENG | P0 | NOT VERIFIED |

## E. Company cost ceiling

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| COST-01 | USD 10 daily cap is represented precisely; all admitted exposure is reserved atomically. | 10,000,000 microdollar boundary tests or equivalent exact-decimal evidence. | ENG | P0 | NOT VERIFIED |
| COST-02 | Concurrent visitors cannot exceed the shared cap through parallel reservations. | Database concurrency test close to the cap. | ENG | P0 | NOT VERIFIED |
| COST-03 | Current actual charges, active reservations and earlier unresolved exposure are included without duplicate counting. | Reconciliation and day-roll test scenarios. | ENG | P0 | NOT VERIFIED |
| COST-04 | Every provider creation path, including legacy/admin/test/retry routes, uses the same admission gate. | Call-site inventory and bypass regression tests. | ENG | P0 | NOT VERIFIED |
| COST-05 | Prices/output counts are server-derived, versioned and conservatively bounded; unknown costs block that operation. | Actual account/API pricing evidence and stale/unknown-price tests. | ENG | P0 | NOT VERIFIED |
| COST-06 | Downloads do not perform paid upscales; any new chargeable operation is explicit and budgeted. | Provider-call audit of exports and model options. | ENG | P0 | NOT VERIFIED |
| COST-07 | Actual-cost discrepancies stop further admissions and alert; budget resets never erase liabilities. | Discrepancy test and real alert configuration. | ENG | P0 | NOT VERIFIED |
| COST-08 | Zero/missing/negative/malformed/stale budget configuration cannot produce unlimited spending. | Admin/configuration failure tests. | ENG | P0 | NOT VERIFIED |
| COST-09 | Exhaustion shows a clear free-capacity message and Oslo reset time; it does not open an upgrade flow. | Rendered capacity state and navigation check. | ENG | P0 | NOT VERIFIED |
| COST-10 | Live verification uses the same limits; historical spend is preserved. | Before/after attempt/cost/hold evidence for this execution. | ENG | P0 | NOT VERIFIED |

## F. Email, identity and CAPTCHA

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| SEC-01 | Verify email ownership before funded dispatch; returning verified sessions can resume without registration. | Expired/wrong/successful OTP/link and dispatch-boundary tests. | ENG | P0 | NOT VERIFIED |
| SEC-02 | Quota follows verified identity across sessions; address normalisation is conservative. | Fresh-browser and email-normalisation tests. | ENG | P0 | NOT VERIFIED |
| SEC-03 | Shared IP does not automatically merge unrelated users or expose private content. | Two controlled identities behind one simulated network. | ENG | P0 | NOT VERIFIED |
| SEC-04 | Only justified first-party signals are collected; identifiers are redacted/restricted and have defined retention. | Data inventory, cookie/security explanation and admin view. | ENG | P0 | NOT VERIFIED |
| SEC-05 | Server uses trusted ingress IP information; client-spoofed headers cannot bypass throttles. | Deployment-aware header handling tests. | ENG | P0 | NOT VERIFIED |
| SEC-06 | Email send/resend/recovery and upload capability endpoints are rate limited and enumeration resistant. | Abuse and generic-response checks. | ENG | P0 | NOT VERIFIED |
| SEC-07 | CAPTCHA is real Production verification with accessible alternatives, not a client-only success flag. | Provider/configuration inspection and human live completion. | ENG | P0 | NOT VERIFIED |
| SEC-08 | Verify provider-supported hostname/site/action plus application session/action/input binding and expiry. | Forged, stale, wrong-origin and changed-manifest tests. | ENG | P0 | NOT VERIFIED |
| SEC-09 | Application atomically consumes challenge receipts; concurrent replay cannot create two requests. | Concurrent challenge-replay test even if provider verifies both. | ENG | P0 | NOT VERIFIED |
| SEC-10 | CAPTCHA outage blocks new funded work but preserves inputs and existing permitted gallery access. | Outage/retry/browser-state tests. | ENG | P0 | NOT VERIFIED |
| SEC-11 | No test CAPTCHA keys or fail-open bypass reach Production; automated tests do not solve live challenges. | Build/config review and separation of local/live verification. | ENG | P0 | NOT VERIFIED |
| SEC-12 | Transactional result email has correct branding, language and safe canonical links without marketing enrolment. | Actual controlled delivery and template inspection. | ENG | P0 | NOT VERIFIED |
| SEC-13 | One provider CAPTCHA token cannot mint two application receipts even if simultaneous provider checks succeed. | Unique provider/sitekey/token-digest claim test; same-operation retries reuse existing state. | ENG | P0 | NOT VERIFIED |

## G. Passwordless gallery and full-resolution downloads

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| GAL-01 | Opaque collection IDs require a valid scoped capability/session; guessing a row ID grants nothing. | Missing, forged and cross-collection token rejection. | ENG | P0 | NOT VERIFIED |
| GAL-02 | Read capabilities use strong randomness, protected digests, expiry, rotation and revocation. | Token design review and lifecycle tests. | ENG | P0 | NOT VERIFIED |
| GAL-03 | Opening the result email grants its permitted gallery view without username/password. | Fresh-browser real email journey on the canonical origin. | ENG | P0 | NOT VERIFIED |
| GAL-04 | Forwarded read link can view/download only; cannot publish, delete, change email or spend the creator's quota. | Scope/permission tests with a separate browser/session. | ENG | P0 | NOT VERIFIED |
| GAL-05 | Management uses creator verification; legacy account assets are not exposed by typing an email. | Protected mutation tests and legacy ownership checks. | ENG | P0 | NOT VERIFIED |
| GAL-06 | Email scanners/GET requests cannot publish or consume one-time verification/management actions. | Prefetch/scanner simulation and safe redemption tests. | ENG | P0 | NOT VERIFIED |
| GAL-07 | Private tokens are removed/redacted; no referrer/analytics/log leak or unprotected direct object access. | Network/log/cache inspection and direct-object denial. | ENG | P0 | NOT VERIFIED |
| GAL-08 | Read/download sessions expire or revoke correctly; private pages/assets are not publicly cached/indexed. | Response headers, expiry and revocation tests. | ENG | P0 | NOT VERIFIED |
| GAL-09 | Every output is stored at its full native pixel dimensions, with watermark baked in. | Compare provider/result dimensions and inspect stored marked bytes. | ENG | P0 | NOT VERIFIED |
| GAL-10 | Every completed image has an immediately discoverable full-resolution download; no first-image-only limit. | Initial result screen on desktop/mobile; download each batch item locally. | ENG | P0 | NOT VERIFIED |
| GAL-11 | Thumbnail use is display-only; downloaded files are the full-resolution marked assets. | Actual file dimensions, MIME, byte length/hash and attachment behaviour. | ENG | P0 | NOT VERIFIED |
| GAL-12 | No unwatermarked raw-result route, ZIP entry or preview/export bypass is exposed. | All delivery routes and batch archive inspection. | ENG | P0 | NOT VERIFIED |
| GAL-13 | Download all, if offered, contains only authorised full-resolution marked files and safe provenance. | Archive-content and multi-collection isolation test. | ENG | P0 | NOT VERIFIED |
| GAL-14 | Comparison preserves geometry; unequal aspect ratios use an honest fit/side-by-side treatment. | Matched and mismatched source/result fixtures. | ENG | P0 | NOT VERIFIED |
| GAL-15 | Email failure leaves results accessible and retries delivery without another render. | Outbox retry tests and on-page delivery state. | ENG | P0 | NOT VERIFIED |
| GAL-16 | Reopening/downloading an existing result creates zero provider jobs and no allowance debit. | Live existing-result evidence plus local provider-spy assertion. | ENG | P0 | NOT VERIFIED |
| GAL-17 | Mixed-completion collections enforce per-image expiry while keeping later-expiring results available. | Independent asset-expiry tests with a still-valid collection capability. | ENG | P0 | NOT VERIFIED |

## H. Storage, retention and rights

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| DATA-01 | Neon stores structured metadata; private object storage holds full-resolution image bytes. | Actual storage eligibility/configuration and access checks. | ENG | P0 | NOT VERIFIED |
| DATA-02 | No admin credential leaks into runtime/browser/settings; database grants remain least-privilege. | Redacted permissions evidence and bundle/response review. | ENG | P0 | NOT VERIFIED |
| DATA-03 | Additive reviewed migrations preserve existing data and applied checksums. | Migration history and restricted-runtime verification. | ENG | P0 | NOT VERIFIED |
| DATA-04 | New private results expire 30 days after completion; views/resends do not extend them. | Clock-controlled expiry tests and displayed dates. | ENG | P0 | NOT VERIFIED |
| DATA-05 | Historical account assets are not retrospectively deleted by the new free policy. | Legacy/new-campaign retention isolation test. | ENG | P0 | NOT VERIFIED |
| DATA-06 | Expiry blocks access and deletes all required objects/previews/caches; failures are tracked. | Deletion task test and storage inventory reconciliation. | ENG | P0 | NOT VERIFIED |
| DATA-07 | Automatic retention/reconciliation jobs actually run; failures and stale heartbeat are observable. | Production scheduler-run evidence and alert-delivery proof where configured. | ENG | P0 | NOT VERIFIED |
| DATA-08 | Provider copies, minimal evidence, backups and legitimate holds have documented handling. | Implemented retention inventory and restore/deletion replay procedure. | ENG | P0 | NOT VERIFIED |
| DATA-09 | Unfinished jobs cannot retain private images indefinitely because a financial hold remains unresolved. | Finite upload-based expiry, restricted late-result and minimal-ledger retention tests. | ENG | P0 | NOT VERIFIED |
| RIGHTS-01 | The declaration covers exact selected files and provider processing; new files cannot reuse stale consent. | Consent-version/hash binding and server-gate test. | ENG | P0 | NOT VERIFIED |
| RIGHTS-02 | Watermarks/required credits are preserved; a declaration is not treated as proof of copyright clearance. | Upload/output inspection and rights-policy review. | ENG | P0 | NOT VERIFIED |
| RIGHTS-03 | Provenance connects sources/references, provider job, cost, full-resolution derivatives and lifecycle changes. | Trace a controlled result end to end without exposing secrets. | ENG | P0 | NOT VERIFIED |
| RIGHTS-04 | Rights complaints/restrictions propagate across affected derivatives and pending publication. | Known-restricted source and complaint-race tests. | ENG | P0 | NOT VERIFIED |
| RIGHTS-05 | Public permission is separate, initially unticked and per image; declining it does not block private rendering. | UI and server-consent tests. | ENG | P0 | NOT VERIFIED |
| RIGHTS-06 | Caption is factual; publication exposes only approved marked derivative/description, not private source/prompt/email. | Caption/error fixtures and public response inspection. | ENG | P0 | NOT VERIFIED |
| RIGHTS-07 | Publication rechecks current consent/rights; withdrawal races cannot republish content. | Concurrent publish/withdraw test. | ENG | P0 | NOT VERIFIED |
| RIGHTS-08 | Public retention beyond 30 days is explicit; private originals still expire; verified withdrawal remains possible. | Policy copy and private-expiry/public-management tests. | ENG | P0 | NOT VERIFIED |
| RIGHTS-09 | Dispatch, result release, download and publication enforce effective restrictions across source ancestors immediately. | Delayed propagation and restriction/handoff race tests; late outputs restricted and actual costs reconciled. | ENG | P0 | NOT VERIFIED |

## I. Administration and release

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| ADM-01 | Existing admin UI exposes all required controls with initial 5/5/USD10/Oslo/30-day/native-resolution/watermark values. | Protected admin screenshots and effective backend policy. | ENG | P0 | NOT VERIFIED |
| ADM-02 | Unauthorised visitor/reader cannot access admin; critical changes are validated and audited. | Role, CSRF, reauthentication and audit-log checks. | ENG | P0 | NOT VERIFIED |
| ADM-03 | Settings alter real server behaviour; stale queued work is revalidated and caches updated. | Change/effective-policy tests without increasing approved Production caps. | ENG | P0 | NOT VERIFIED |
| ADM-04 | No runtime override disables cost controls, CAPTCHA or watermarking to pass tests. | Configuration and call-site review. | ENG | P0 | NOT VERIFIED |
| ADM-05 | Operational views show holds, uncertain jobs, cost discrepancies, provider/email/CAPTCHA health and deletion status. | Actual admin states with safe redacted fixtures. | ENG | P0 | NOT VERIFIED |
| REL-01 | Final exact source passes meaningful affected tests, type checks, lint, Prisma validation and Production-mode build. | Commands/results tied to exact source/tree. | ENG | P0 | PASS · 1 Dec, engineering verification, deployed 394edb8. [Evidence](../../docs/GO_LIVE_EXECUTION.md) |
| REL-02 | Intended source/migrations/docs are committed and pushed; unrelated work and secrets are preserved/excluded. | Git status, commit and remote-head verification. | ENG | P0 | PASS · 1 Dec, engineering verification, deployed 394edb8. [Evidence](../../docs/GO_LIVE_EXECUTION.md) |
| REL-03 | Final candidate is deployed to existing Production and canonical alias maps to its SHA/deployment. | Vercel/alias evidence; distinguish evidence-only commit if present. | ENG | P0 | PASS · 1 Dec, engineering verification, deployed 394edb8. [Evidence](../../docs/GO_LIVE_EXECUTION.md) |
| REL-04 | Actual live upload → verified MNML → watermark/storage → gallery → full-resolution file download works. | Controlled lawful fixture, human CAPTCHA, provider job and downloaded-file evidence within budget. | ENG | P0 | NOT VERIFIED |
| REL-05 | Email link reopens in a fresh browser without password; no second render; management remains protected. | Real browser/email evidence. | ENG | P0 | NOT VERIFIED |
| REL-06 | Compatible rollback and generation kill switch are recorded; no destructive schema rollback. | Observed compatible rollback reference and switch authorisation. | ENG | P0 | NOT VERIFIED |
| REL-07 | Project memory, release record, checklist and separate owner-action ledger reflect actual outcomes. | No unsupported PASS claims; next action is concrete if blocked. | ENG | P0 | NOT VERIFIED |
| REL-08 | Rollback cannot reopen uncontrolled rendering or new checkout; incompatible older releases require effective pauses first. | Rollback candidate/policy review and retained pause-control evidence. | ENG | P0 | NOT VERIFIED |

## J. Combined compliance — scope, supplier and policy foundations

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| CMP-01 | Map all C01–C42 surfaces and the actual operation registry; classify active, legacy-protected, retired and absent paths. | Coverage manifest links actual routes/handlers/storage and source evidence; no restored sidebar. | ENG | P0 | NOT VERIFIED |
| CMP-02 | Every reachable processing path, including old/admin/Prana routes and alternate fields, is centrally guarded or disabled; future unmapped operations fail closed. | Call-site inventory and architectural/direct-request negative tests. | ENG | P0 | NOT VERIFIED |
| CMP-03 | Policy allows sufficiently authorised copyrighted content and rejects property ownership, a URL, attribution or payment as standalone permission. | Positive/negative source fixtures and truthful customer explanations. | ENG + LEGAL | P0 | NOT VERIFIED |
| CMP-04 | Public policies identify the actual operator and approved contact/entity details consistently. | Authorised current business record and NO/EN document review; no invented VAT/contact. | OWNER + LEGAL | P1 | NOT VERIFIED |
| CMP-05 | Actual MNML agreement permits the free service, eligible input processing and intended output delivery. | Applicable account agreement/permission profile; API success alone is insufficient. | OWNER + LEGAL | P0 | NOT VERIFIED |
| CMP-06 | Actual recipients, data categories, purposes, roles, agreements and transfer safeguards are mapped. | Supplier data map/configuration evidence, including email/CAPTCHA/speech where actually used. | PRIVACY + ENG | P0 | NOT VERIFIED |
| CMP-07 | Applicable Norway/EU public-platform and AI-disclosure duties are assessed by scope/date; no automatic compliance badge. | Current official-source assessment and specific resulting controls/dependencies. | LEGAL | P1 | NOT VERIFIED |
| CMP-08 | Terms, privacy, upload, AI, sharing and complaint policies are versioned, accessible NO/EN and aligned with approved behaviour. | Approved text/version and acceptance records; new drafts not mistaken for approval. | OWNER + LEGAL + UX | P0 | NOT VERIFIED |

## K. Combined compliance — source, purpose and intake

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| CMP-09 | A suitable owned fixture and a correctly licensed third-party fixture can complete their authorised journey. | Local positive-policy tests; licensed credit/limitations remain intact. | ENG | P0 | NOT VERIFIED |
| CMP-10 | Unknown, missing or insufficient rights prevent creative provider I/O and new financial capture. | Not-sure/unsupported-source tests with zero dispatch; clear recovery choice. | ENG + UX | P0 | NOT VERIFIED |
| CMP-11 | Declarations bind exact received revisions, source, purpose, wording/hash, locale, actor and server time; corrections append truthful versions. | Changed-file/stale-declaration/backdating rejection tests. | ENG | P0 | NOT VERIFIED |
| CMP-12 | Licensed material records modification/AI-transfer/use scope and required evidence; higher-risk listing sources cannot self-certify a missing licence. | Scoped agreement/evidence fixtures and permission-review tests. | ENG + OPS | P0 | NOT VERIFIED |
| CMP-13 | Storage, AI analysis/transformation, provider transfer, private export, public sharing and promotion remain independent permissions. | Storage-only transform denial and private-only publication denial. | ENG | P0 | NOT VERIFIED |
| CMP-14 | Licence expiry applies its actual prior-output/new-use semantics independently of 30-day private retention. | Time-based policy fixtures; unresolved interpretation remains scoped for review. | ENG + LEGAL | P0 | NOT VERIFIED |
| CMP-15 | Open licences/public domain and legal exceptions require actual compatible basis; no universal fair-use bypass. | No-derivatives/attribution/incompatible-use fixtures and scoped exception handling. | OPS + LEGAL | P0 | NOT VERIFIED |
| CMP-16 | Every independent source/reference qualifies; one restricted input blocks the affected operation. | Mixed-reference test, including supported masks/plans/templates and no dropped inputs. | ENG | P0 | NOT VERIFIED |
| CMP-17 | Every revision has server integrity data and all relevant parent edges; cycles, rights laundering and unauthorised cross-principal edges fail. | Trace source → crop/reference → render → full-resolution export; graph constraint tests. | ENG | P0 | NOT VERIFIED |
| CMP-18 | Vastu example rights permit customer experimentation and intended result use, not only public display. | Editorial licence record plus allowed/denied reuse tests. | OWNER + OPS | P0 | NOT VERIFIED |
| CMP-19 | Rights states distinguish self-declaration, evidence received and reviewed; no Copyright verified claim. | UI/state review and versioned evidence-level records. | UX + LEGAL | P1 | NOT VERIFIED |
| CMP-20 | Public gallery, property advertising, Vastu promotion and optional privacy/marketing choices have separate scope. | Decline/withdraw tests; gallery permission cannot enable unrelated advertising/training. | ENG + LEGAL | P0 | NOT VERIFIED |
| CMP-21 | No customer training/unrelated reuse is introduced; actual supplier settings support claims. | Training/data-use profile evidence; no inference of EU-only processing from hosting region. | PRIVACY + OWNER | P0 | NOT VERIFIED |
| CMP-22 | Ordinary Prana conversation avoids unnecessary image declarations; attachments/tool calls/text-only origins follow the correct policy. | Conversation and tool-call tests; no invented source or automatic linked-content retrieval. | ENG + UX | P0 | NOT VERIFIED |
| CMP-23 | Source choice occurs before persistent creative upload; local drafts remain usable and declaration matches received bytes. | Browser flow plus direct-finalisation tests across file/drop/paste paths. | ENG + UX | P0 | NOT VERIFIED |
| CMP-24 | Creative, editorial, support/case evidence and retained profile-media intake are isolated, scoped and privately finalised. | Object-substitution tests; evidence upload never enters MNML/Prana/gallery/library automatically. | ENG | P0 | NOT VERIFIED |
| CMP-25 | Private content cannot leak through optimiser/CDN/direct object/range routes; revocation behaviour and residual windows are accurate. | Negative delivery/cache tests on all variants and previously issued links. | ENG | P0 | NOT VERIFIED |
| CMP-26 | Limited security validation has a defined purpose and approved processors; no premature AI copyright/privacy scanning. | Intake/data-flow inspection and zero unapproved external-analysis calls. | ENG + PRIVACY | P0 | NOT VERIFIED |
| CMP-27 | Local redaction/metadata minimisation preserves required credit; no fabricated unseen-original hash or face/sensitive-trait inference. | Received-byte provenance test and redaction/metadata inspection. | ENG + PRIVACY | P0 | NOT VERIFIED |

## L. Combined compliance — enforcement, provenance and export

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| CMP-28 | Authorisation decisions bind actor/context/action/purpose/exact revisions/provider/current policy and ancestor versions. | Forged client approvals/hashes/IDs denied; recorded decision matches authoritative inputs. | ENG | P0 | NOT VERIFIED |
| CMP-29 | Intake, rights, privacy, restrictions, job, release, publication, retention and money are independent state dimensions. | Provider success or CAPTCHA/email verification cannot clear unrelated conditions. | ENG | P0 | NOT VERIFIED |
| CMP-30 | Every consequential boundary enforces current policy, including result release, link creation, export and new range requests. | Boundary matrix and stale-permit/revocation tests. | ENG | P0 | NOT VERIFIED |
| CMP-31 | Restrictions during DISPATCHING/external handoff are rechecked; actual in-flight races remain truthful. | Race test with supported cancellation, restricted late output and accurate incurred cost. | ENG | P0 | NOT VERIFIED |
| CMP-32 | Provider callbacks are authenticated/correlated or authoritatively checked; stale workers cannot release outdated results. | Forged/replayed callbacks, arbitrary output URL and worker-version tests. | ENG | P0 | NOT VERIFIED |
| CMP-33 | Guest creators, forwarded viewers, legacy accounts and assigned staff remain isolated without existence leaks. | Two-guest/legacy cross-boundary tests for sources, evidence, thumbnails, exports and caches. | ENG | P0 | NOT VERIFIED |
| CMP-34 | Retired profile/project/account flows are not rebuilt; surviving legacy access/reuse stays authorised and scoped. | Legacy route/resource tests and explicit supersession records. | ENG + UX | P0 | NOT VERIFIED |
| CMP-35 | Staff roles and assigned case access are limited; review cannot create fictional rights or override suppliers. | Role/evidence-access logs, no bulk-approve/backdate and privileged-action tests. | ENG + OPS | P0 | NOT VERIFIED |
| CMP-36 | Provider fetches use eligible scoped short-lived sources; result retrieval is bounded and SSRF-safe. | Destination/redirect/file checks and no permanent public input URLs. | ENG | P0 | NOT VERIFIED |
| CMP-37 | Material audit events are attributed, integrity protected, minimal and retained appropriately; no tamper-proof or anonymisation fiction. | Append-permission tests, integrity/retention design and redacted event samples. | ENG + PRIVACY | P0 | NOT VERIFIED |
| CMP-38 | Creator history, viewer-safe history, case evidence and public verification expose different approved fields. | Response inspection; no private prompts, source hashes, licences or personal details leaked publicly. | ENG + PRIVACY | P0 | NOT VERIFIED |
| CMP-39 | Hash equality/deduplication cannot disclose another principal's file or confer rights/access. | Duplicate-byte cross-principal tests and absence of public fingerprint lookup. | ENG | P0 | NOT VERIFIED |
| CMP-40 | Final marked/signed export hashes identify the exact delivered bytes; conversions create new export revisions. | Native dimensions and byte-hash comparison for individual and batch downloads. | ENG | P0 | NOT VERIFIED |
| CMP-41 | Export creation, transfer start/completion and client acknowledgement are distinct; server logs do not assert disk save. | Lifecycle event tests and evidence wording review. | ENG | P1 | NOT VERIFIED |
| CMP-42 | AI-modified/generated labels are accurate; untouched sources are not labelled AI-generated and no false Vastu ownership is claimed. | Original, transformed and conditional generated-output fixtures. | ENG + UX | P0 | NOT VERIFIED |
| CMP-43 | Every enabled standalone format/size/archive/comparison/video path has effective disclosure; unsupported paths stay disabled. | Export matrix with native-resolution results and readable small derivative markings. | ENG | P0 | NOT VERIFIED |
| CMP-44 | Mandatory provider/creator credits and watermarks survive processing/export without obscuring essential image details. | Actual-file visual review; conflicts cause safe review rather than removal. | ENG + UX + OPS | P0 | NOT VERIFIED |
| CMP-45 | Private machine-readable provenance is truthful; C2PA status reflects actual support, signing and verifier results. | Unsigned/unconfigured state honest; independent validation when enabled. | ENG | P1 | NOT VERIFIED |
| CMP-46 | Signing keys, if used, are restricted and rotatable; signing failure does not become a false trusted credential. | Conditional key/incident tests and export verification. | ENG | P0 | NOT VERIFIED |
| CMP-47 | An enabled property-advertising release reviews exact source/result changes and required human decisions; ordinary concepts are not listing-approved. | Conditional marketing-gate test, revised-export invalidation and truthful notices. | ENG + OPS + LEGAL | P0 | NOT VERIFIED |

## M. Combined compliance — website coverage, remedies and final edge cases

| ID | Required outcome | Minimum useful evidence | Owner | Priority | Status / evidence |
|---|---|---|---|---|---|
| CMP-48 | Existing public/editorial/knowledge assets and before/after pairs have sufficient rights for the actual display/use. | C01–C06/C30/C34 asset inventory; specific gaps replaced/restricted, confidential evidence kept private. | OPS + ENG | P0 | NOT VERIFIED |
| CMP-49 | Search/SEO/social cards, logs, analytics, replay and email previews cannot expose private content/evidence/tokens. | Actual metadata/script/network/log inspection with private fixtures. | ENG + PRIVACY | P0 | NOT VERIFIED |
| CMP-50 | Service acceptance, privacy information, processing basis and optional choices remain separate; optional refusal preserves core service. | Cookie/publication/marketing refusal tests and readable policy placement. | ENG + PRIVACY + UX | P0 | NOT VERIFIED |
| CMP-51 | Prana Quick Tips/Film use licensed editorial material and approved links/embeds with appropriate privacy behaviour. | Content rights and third-party loading checks; no silent copying/rehosting. | OPS + PRIVACY | P1 | NOT VERIFIED |
| CMP-52 | All personal/evidence/log/public/financial data categories have justified retention independent of approved 30-day images. | Schedule with purpose, basis, trigger, period/criterion, deletion, owner and hold review. | PRIVACY + LEGAL | P0 | NOT VERIFIED |
| CMP-53 | Deletion includes suppliers, caches and restore tombstones; pending supplier deletion is not reported complete. | Deletion/restore drills and real acknowledgement/failure tracking. | ENG + PRIVACY | P0 | NOT VERIFIED |
| CMP-54 | Legal holds are scoped, authorised, reviewed and restricted; they do not enable public/private ordinary access or indefinite media storage. | Hold creation/review/release and access-denial tests. | ENG + LEGAL | P0 | NOT VERIFIED |
| CMP-55 | Passwordless privacy/permission management and statutory requests have appropriate distinct scope and identity checks. | Creator correction/export/deletion tests and third-party redaction; creative rights absence not automatic denial. | ENG + PRIVACY | P0 | NOT VERIFIED |
| CMP-56 | A non-user can submit a rights/privacy concern without gaining access to private galleries or granting AI rights. | Account-free report/locator/evidence test and safe case acknowledgement. | ENG + OPS | P0 | NOT VERIFIED |
| CMP-57 | Cases have assigned handlers, timestamps, triage/interim actions and actual staffed notification/escalation. | Authorised case/alert drill; no invented universal response deadline. | OPS + ENG | P0 | NOT VERIFIED |
| CMP-58 | Review, safe reasons, contrary evidence, appeals and repeat substantiated abuse handling are proportionate and attributable. | Complaint/appeal/reinstatement scenarios; no automatic permanent penalty for an allegation. | OPS + LEGAL | P0 | NOT VERIFIED |
| CMP-59 | Legacy financial obligations remain protected, separate from rights; no new payment flow or invented forfeiture/refund promise. | Applicable historical callback/receipt/privacy tests or evidence-backed no-obligation finding. | ENG + FIN | P0 | NOT VERIFIED |
| CMP-60 | Legacy missing rights become unassessed without fake past approval or blanket destruction; new-use reconfirmation is scoped. | Migration fixtures, historical access checks and public-asset gap handling. | ENG + OWNER | P0 | NOT VERIFIED |
| CMP-61 | Final reporting separates technical controls, actual prerequisites, live proof and residual limits; no score hides a critical failure. | Sanitised final evidence tied to source/configuration; conditional exclusions justified. | ENG + OWNER | P1 | NOT VERIFIED |
| CMP-62 | Mixed eligible/pending batches require an explicit chosen subset; later rights approval never auto-renders. | Preserved draft, exact selected-set binding and no provider call on review approval. | ENG + UX | P0 | NOT VERIFIED |
| CMP-63 | Revoking/rotating a gallery grant invalidates already-exchanged viewer sessions on the next protected request. | Existing browser session/download/range requests denied after grant-version change. | ENG | P0 | NOT VERIFIED |
| CMP-64 | The 30-day result clock starts once at first PRIVATE_READY after required release checks; regeneration of previews/email cannot reset it. | Controlled timestamp/recovery tests and separate unfinished-job expiry. | ENG | P0 | NOT VERIFIED |
| CMP-65 | All cookie-backed guest mutations enforce CSRF/Origin protection and separate current action authority. | Forgery tests for claims, declarations, rendering, consent, deletion, link/email changes. | ENG | P0 | NOT VERIFIED |
| CMP-66 | Source/evidence/review/privacy/report/withdrawal screens preserve the minimal journey in both languages and themes. | Keyboard/screen-reader and mobile/desktop evidence, including public withdrawal after private expiry. | UX + ENG | P1 | NOT VERIFIED |

## Separate external-dependency / owner-action checklist

These are possible dependencies, not findings that every item is missing. Inspect actual authorised records/configuration first. Complete reviewable code, drafts, migrations and tests before asking for the precise external action that is still required. Keep the affected capability safely restricted while continuing everything else.

| ID | Possible dependency | Codex must prepare/verify first | Only if genuinely missing |
|---|---|---|---|
| EXT-01 | GitHub/Vercel protected access | Correct current repository/branch, project, binding and ready candidate | Exact permission/resource binding needed for push/deploy |
| EXT-02 | Neon operator/runtime/storage access | Protected NeonCodexAdmin, correct Production, least privilege, private storage availability | Specific permission, credential binding or storage enablement; no new project/purchase by default |
| EXT-03 | MNML eligibility/funding | Actual free-service agreement, supported operations, bounded pricing and usable account credit | Exact missing supplier permission, configuration or balance; USD 10 authorisation is not a provider top-up |
| EXT-04 | Supplier privacy arrangements | Actual recipients, roles, processing terms, transfers, training and deletion capabilities | Missing agreement/setting or assessed transfer requirement for the affected operation |
| EXT-05 | Binding policy text | Existing approved versions plus concrete NO/EN free-flow drafts and acceptance implementation | Specific new legal/business wording requiring authorised review, not repeat approval of stated limits |
| EXT-06 | Image/editorial permission | Exact affected assets, claimed source, permitted use, evidence or safe replacement | Licence/evidence for that asset/use; no fictional bulk clearance |
| EXT-07 | Other retention/hold categories | Implement approved 30-day result policy and prepare category-specific schedule | Specific evidence/log/case/hold duration or lawful legacy migration decision; 30 days is already approved |
| EXT-08 | Staffed case/privacy operation | Working report/review/appeal queue, role controls and alert drill | Named responsible owner/reviewer/destination or achievable response target |
| EXT-09 | Jurisdiction/AI disclosure | Current official-source scope assessment and implemented relevant controls | Exact Norwegian/EU legal applicability or required marking decision |
| EXT-10 | C2PA trust/signing, if selected or applicable | Actual supported formats, truthful status, adapter and verifier | Exact key/certificate/configuration; no automatic purchase or invented legal requirement |
| EXT-11 | Production CAPTCHA | Supported provider integration, host binding, replay defence and accessible flow | Actual Production keys/configuration; no test-key bypass |
| EXT-12 | Transactional email | Verified sender, safe templates, canonical links, outbox and delivery check | Exact sender/credential/deliverability deficiency |
| EXT-13 | Controlled live human action | Ready browser flow and rights-cleared test input | Human CAPTCHA/mailbox action; do not automate around it |
| EXT-14 | Live publication test permission | Safe specific image and working consent/review path | Specific optional publication instruction; its absence does not block private rendering |
| EXT-15 | Historical financial obligation | Inspect actual agreements/payments; keep new checkout closed | Specific refund/subscription/consumer decision only if real legacy obligations exist |
| EXT-16 | Real alert delivery | Existing approved destination, transport and actionable message | Exact missing binding/destination; do not invent a recipient |

Record a missing item once with responsible party, prepared work, exact next action, blocked capability and work completed independently. Secrets belong in protected provider settings, not chat or the repository.

## Final execution record

| Field | Actual evidence-backed result |
|---|---|
| Date/timezone and executor | |
| Branch / full source SHA / evidence SHA | |
| Production deployment and canonical alias | |
| Effective quota/budget/retention/output policy versions | |
| Actual C01–C42 surface and operation coverage | |
| Local final-candidate validation | |
| New MNML attempts / actual costs / reserved exposure | |
| Unknown jobs / holds and reconciliation | |
| Live human/email/MNML/full-resolution marked download proof | |
| Fresh passwordless reopen with zero new render | |
| Creator/viewer/privacy/case access boundaries | |
| Publication/withdrawal evidence, if authorised | |
| Actual automatic retention/reconciliation and alert delivery | |
| Supplier/policy/legal records established and exact unresolved items | |
| Compatible rollback / effective pause control | |
| Sanitised release evidence and project memory | |

## Four independent completion decisions

| Dimension | Required conclusion | Initial state |
|---|---|---|
| Technical implementation | Applicable controls implemented and meaningful tests pass | NOT VERIFIED |
| Rights, legal and operational prerequisites | Actual permissions, agreements, approved text and responsible operators exist where required | NOT VERIFIED |
| Production behaviour | Exact source/configuration and authorised live journeys observed | NOT VERIFIED |
| Truthful residual limits | No impossible copyright/human-identity/indelible-mark/erasure/recall guarantees | NOT VERIFIED |

Use the truthful release status defined in the master. A checkbox screenshot, local build, configured-but-untested schedule or frontend-only deployment does not establish complete release.
