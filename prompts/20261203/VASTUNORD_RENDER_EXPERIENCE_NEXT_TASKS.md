# VastuNord — next render-experience release

Prepared: 3 December 2026, Europe/Oslo. This file is an implementation instruction, not evidence of completed work or a Production deployment.

## 1. Mission and execution contract

Act as the senior product designer and full-stack engineer responsible for finishing this specific VastuNord release. Implement the next tasks below, validate the actual user journey, publish the intended source to GitHub, deploy through the existing protected Production release path, and verify the canonical website. Work continuously through these steps using the existing authorizations. Do not stop at a plan, a local checkpoint, a successful build, a source push, or a frontend-only release.

This prompt extends the current implementation. It is not a request to restart the architecture, repeat the earlier forensic audit, recreate completed features, revive customer billing, or run every historical prompt. Preserve later legitimate work and working integrations. Use focused parallel work where helpful, with one integration owner and one final acceptance review.

If a real external dependency prevents one step, finish the independent executable work, retain a safe state, and record the exact missing permission, configuration item or human action once. Do not weaken protections, fabricate success, or call the release complete while required acceptance remains open. A human must perform any required real CAPTCHA and mailbox verification; do not bypass either.

### Source and release baseline

- Repository: `vastunord/MVP1`.
- Branch: `feat/v7-brand-photo-entry`.
- Application: `apps/web`; run workspace commands from the repository root.
- Published implementation to preserve: `bc5f6cb22fdbab288c8c4e96e3ddd02f3a9fb88e`.
- Last owner-reported Production application: `942c587`; consult the existing protected release record for its deployment and rollback references.
- Canonical origin: `https://vastunord-web.vercel.app`.
- Use the existing VastuNord Vercel project and account scope recorded in the authorized checkout. Do not copy protected account/resource identifiers into a public handoff.

Recheck the actual branch, working tree and canonical deployment at execution time. These are recorded baselines, not permission to reset newer source or an assertion that Production has not advanced.

Read `AGENTS.md`, `docs/PROJECT_STATE.md`, `docs/GREENFIELD_OVERRIDE.md`, `docs/evidence/20261203-ui-refinement/ACCEPTANCE.md`, relevant release instructions and this entire prompt. Inspect only supporting source needed for this scope. Apply the latest explicit owner requirements here where historical product instructions conflict. Do not reinterpret that precedence as permission to bypass access controls, provider restrictions or spending caps.

### Already implemented: preserve and verify

The `bc5f6cb` candidate already implements readable light/System-Light composer focus, one canonical Prana asset, clear sun/moon controls, a bounded calm background loop, inline Contact Prana and microphone controls, Full Name / Fullt navn, visitor-authored contact rewriting, draft preservation and Undo improvement. Do not redo these changes. Carry them into the final release and close their remaining verification gaps.

This prompt intentionally changes two previous decisions: consent must now appear before Render, and Newsletter must remain available on small Contact pages. Replace the earlier after-Render consent and small-Contact newsletter hide.

### Invariants

| Area | Preserve |
| --- | --- |
| Inputs | Zero to three reference images, including supported uploaded photos and pasted screenshots. Three references are not a three-output limit. |
| Outputs | One to five outputs per batch; five generated outputs per verified identity per Europe/Oslo day. Each output is a separate render record. |
| Company spending | USD 10 maximum daily rendering exposure, with existing atomic reservations, settlement, reconciliation, idempotency and funded-provider checks. |
| Controlled testing | Read the actual remaining campaign allowance, balance, holds and expiry through the approved protected workflow. Do not publish private operational records, reset usage or assume unused allowance. |
| Services | Existing MNML integration and supported model mappings; existing GroqCloud adapter for Prana. Do not switch to xAI/Grok. Preserve Prajñā model names and the Model heading. |
| Access | Existing CAPTCHA, verified-email and controlled/public activation gates; passwordless scoped private galleries; existing protected administrator authentication. |
| Storage | Native-resolution results, private by default; existing 30-day availability and cleanup policy. Adding an internal master does not authorize permanent retention. |
| Publication | Separate, voluntary public-gallery permission and existing review requirements. Processing consent is not publication or newsletter consent. |
| Deployment | Existing VastuNord Production resources and rollback safeguards. Local isolated validation is retained. Do not create a new project, Preview environment, payment sandbox or paid plan. NRide remains out of scope. |

Use `NeonCodexAdmin` through the approved protected operator procedure for Neon administrative work. Never expose that key in chat, logs, Git, browser code or the public runtime. Keep the restricted runtime database role separate. Do not create another migrator or change database credentials when the existing authorized procedure suffices.

## 2. Source orientation and design references

Start by tracing the current journey through the existing components and services; verify filenames against the actual tree:

- `apps/web/src/components/marketing.tsx`: shared footer and compact homepage variant.
- `apps/web/src/components/home-composer.tsx`, `home-photo-hero.tsx`, `home-photo-hero.css`: homepage composer and responsive placement.
- `apps/web/src/components/guest-batch.tsx`: verification, processing permission, batch submission and progress.
- `apps/web/src/components/studio-dictation.tsx`: shared microphone lifecycle and persistent notice.
- `apps/web/src/components/visitor-overlays.tsx`, `visitor-overlays.css`, `contact-letter.css`: shared visitor controls and the current narrow-Contact newsletter override.
- `apps/web/src/components/guest-download.tsx`, `apps/web/src/app/guest-result/page.tsx`: passwordless result experience.
- `apps/web/src/server/studio-jobs.ts`, `render-brand-export.ts`, `guest-studio.ts`, `studio-guest-rights.ts`: current output lifecycle, brand export, grants and rights checks. `render-watermark.ts` is an older marking path; do not assume editing it fixes the current guest export.
- `apps/web/src/server/studio-batches.ts`, `studio-source-intake.ts`, `apps/web/src/app/api/studio/batches/route.ts`: batch manifest, source revisions, inline/attachment serving and dispatch.
- `apps/web/src/server/session-results.ts`, `apps/web/src/app/api/studio/session-results/route.ts`: viewer grants and passwordless result access.
- `apps/web/src/server/studio-auto-delivery.ts`, `resend-delivery.ts`: transactional result delivery and provider response handling.
- `apps/web/src/components/report-explorer.tsx`, `apps/web/src/lib/report-explorer.ts`, `apps/web/src/server/report-explorer.ts`, `apps/web/src/app/api/admin/support/report/route.ts`: existing protected report.
- `apps/web/src/lib/render-output-policy.ts`, `apps/web/src/server/private-result-expiry.ts`, `prisma-media-repository.ts`, `construction-copy.ts`: version paths, expiry/deletion and restricted internal master retrieval.
- `apps/web/prisma/schema.prisma`: existing render IDs, asset versions and associated records.

Locate the existing email delivery service, protected Studio activity/customer report, grant/revocation handlers, retention worker and their tests before editing. Extend these paths rather than introducing competing implementations.

### Reference A — image-card actions

The supplied gallery screenshot shows image-led cards with a compact translucent action strip over each image and a readable title. Borrow the convenient image actions, not its branding or every control. VastuNord cards should offer a visible Download action, Rework in Studio, and Expand/View. On touch devices essential actions must not depend on hover. Do not add a trash/withdrawal action merely because it appears in the reference.

### Reference B — an image-first result page

The supplied detail screenshot places a large image beside an action and prompt panel. It supports Input / Compare / Output views and reuse of the saved prompt. Adapt this hierarchy: actual image first, obvious download, clear rework action, saved prompt and only genuinely supported settings. On mobile stack the action panel below the image while keeping Download immediately reachable. Do not copy paid enhancement buttons, credits, video, public-sharing defaults, competitor wording or unsupported capabilities.

Use VastuNord's approved typography, palette, glass surfaces, Prana identity and light/dark themes. Keep the experience calm, warm, minimal and polished. Maintain readable text on glass, visible focus and stable geometry. Retain the existing bounded background rather than adding another expensive visual-effects stack.

The supplied screenshots are private design references, not website assets or publicly redistributable GitHub files. Keep them outside public Git commits and `public/`. The descriptions above are sufficient to execute this prompt if the original attachments are unavailable in Codex; do not stop for them.

## 3. Required implementation

### N01 — homepage footer, Contact name and persistent visitor controls

1. Remove the company-information block from the footer of the English and Norwegian homepages only: company name, organization number and address. Preserve Terms, Privacy, FAQs and the cookie-settings route. Keep company information on other existing pages and in the appropriate legal/contact content; do not remove it site-wide or blindly delete structured data.
2. Verify Contact uses **Full Name** and **Fullt navn**. Preserve its existing form-field contract, autocomplete, validation, entered values, visitor-voice Prana instructions and Undo behavior.
3. Make the Newsletter launcher and cookie-preferences icon available at the bottom left on all website HTML pages, including homepage, Contact, About, Knowledge, Studio, private result pages and other shared page shells. Binary downloads and API responses are not HTML pages. Use the existing shared implementation; avoid duplicate launchers/listeners after navigation.
4. Remove the narrow-Contact rule that hides the newsletter dock. Reserve layout space or reposition the shared dock within safe areas so it never covers Contact Submit, Render, consent, Download, keyboard controls, notices or footer links. Do not solve overlap by hiding a requested launcher.
5. Keep both controls usable after preferences have already been saved. Give icon buttons meaningful accessible names, keyboard tooltips and at least 44 × 44 CSS-pixel targets. Manage focus when opening/closing their dialogs. A modal may correctly make background controls inert while open; it must not permanently remove them.
6. Newsletter subscription remains an explicit separate action. A render email address or processing checkbox must never subscribe the visitor automatically.

**Acceptance:** both homepages omit the company block; representative non-home footers retain it. Both controls remain available across route transitions and all specified sizes, including 320 × 568 Contact and the private result viewer, without covering another action.

### N02 — microphone notices that clear predictably

Fix the shared dictation component, not just one page. Distinguish idle tooltip, active listening state and transient stopped/permission-denied/error notices.

- Show a short, useful notice after a rejection or failure; keep typing available and preserve the draft.
- Clear a transient notice after approximately four seconds, or immediately on Escape. A newer notice replaces the old one and resets its timer. Clear stale notices when starting a new dictation session.
- Escape dismisses the current notice without submitting the form, erasing the draft, or unintentionally closing another dialog. Handle event ownership carefully. If the microphone is actively listening, preserve the established explicit stop/cancel behavior and visible recording indication.
- Clear timers, handlers and recognition references on unmount; ignore late callbacks from an obsolete recognition instance. Avoid duplicate transcript insertion.
- Use an appropriate polite status announcement for a notice. Keep the button's accessible name available after the temporary message disappears. Do not put a permanent error in a hover tooltip.

**Acceptance:** permission denial, browser recognition failure, unsupported recognition, stop and rapid restart have deterministic behavior on homepage and Contact. The stopped message disappears on Escape and on timeout; active recording state does not disappear merely because a notice timer elapsed.

### N03 — exact consent before Render

Place the complete processing declaration and its unchecked checkbox directly below the homepage composer, before the user activates Render. The English declaration is immutable copy for this change:

> "I confirm I have the rights to any attached images and have removed all personal data. I allow VastuNord to store my files privately, use its tools to refine my brief, and share the inputs with third-party services to generate my render."

Use that exact wording, capitalization and punctuation on the English page. Present it as one continuous quoted paragraph with a clearly associated checkbox underneath or directly aligned with it. Do not substitute a shorter sentence, hide part behind a tooltip, or split it into unrelated consent toggles. Provide a faithful Norwegian Bokmål equivalent on the Norwegian page, with the same scope and a locale-specific recorded text version.

**Readability decision:** keep a single line only when it fits at a readable size. Use approximately 12–13 px small text with sufficient contrast and line height; wrap naturally on smaller screens and at zoom. Do not use `white-space: nowrap`, clipping, ellipses, horizontal scrolling or tiny text to force this long sentence onto a phone. Keep the entire text within the composer width and visible before the action.

- Render remains visibly unavailable until the checkbox is checked and other actual prerequisites are satisfied. Explain the required step next to the checkbox; keyboard users must be able to discover it.
- This is a real server-enforced gate. Direct API requests, alternate creation routes, batch paths and rework must not bypass it. Validate a current receipt against the precise request snapshot and processing scope; client-only `true` is insufficient.
- Record the exact displayed version/hash, locale, timestamp, verification/session binding, submitted brief revision, source asset revisions and processing-scope version using the existing consent/rights architecture. Bind the receipt to all outputs of that accepted batch.
- Changing an attachment or its rights status, changing the brief after acceptance, or changing the destination/provider scope invalidates the relevant acceptance. Preserve the draft and ask for consent again with a clear reason. Do not re-prompt merely for reopening an unchanged, still-valid viewer.
- Use appropriate permission before an explicit Improve with Prana action transmits the brief or attachments externally. Do not send inputs first and collect consent later. Contact's independent enquiry editor keeps its own applicable purpose and must not inherit a render-specific declaration.
- Maintain the automatic pre-dispatch Prana refinement without a consent loop: record the accepted original brief, permitted refinement purpose and resulting refined prompt/version; preserve intent and rights scope. A later user edit creates a new revision. Do not let model text broaden permission.
- Keep private processing, optional gallery publication and marketing/newsletter choices distinct. Link to the existing explanatory privacy/processing information without replacing the short declaration with a legal wall of text.
- A checked declaration and watermark are not proof of copyright ownership. Retain rights restrictions, prohibited-source handling, review and takedown paths. Do not claim the checkbox guarantees that no infringing or personal content can enter the service.
- The current source intake accepts `basis: "owned"` and records a self-declaration. The broader words “have the rights” do not authorize labelling a licensed third-party image as user-created or silently widening the currently approved MNML processing scope. Keep supported rights categories honest and enforce the actual scope.

**Acceptance:** no external render/refinement processing occurs before its applicable permission; the final submission rejects absent, stale or mismatched consent. The displayed English text matches exactly. Both mobile and desktop remain readable, and a changed source cannot reuse an old receipt.

### N04 — bottom-aligned mobile composer

On the homepage, position the composer toward the bottom of the visible hero as on desktop. Treat the composer, attachment thumbnails, declaration, checkbox and primary action as one responsive group.

- Use a flexible hero layout and modern viewport/safe-area handling; do not hard-code a vertical center or a desktop offset.
- With the keyboard closed, the group sits at the lower part of the initial viewport. With the keyboard open, the editor and action remain reachable above the keyboard or through natural scrolling.
- At very short heights, long prompts, three thumbnails or increased text zoom, let the page grow and scroll. Never clip consent or pin a fixed panel over it to satisfy bottom alignment.
- Coordinate with the bottom-left visitor controls and bottom-right Prana launcher. Reserve their space instead of covering content.
- Preserve the dark focused border and readable ink/placeholder/caret from `bc5f6cb` in Light and System-Light, and legibility in Dark.

**Acceptance:** no horizontal overflow or blocked actions at 320 × 568, 390 × 844, tablet, desktop and 200% zoom; test keyboard open/closed on a real or appropriately emulated mobile viewport and record the distinction.

### N05 — an engaging, truthful preparing screen

Replace the static “Preparing your Render” experience with a compact, accessible progress card. Include a small gallery filmstrip, status text and progress indicator within the existing glass design.

- Use already approved public gallery images only, labelled as inspiration while the visitor's render is prepared. Never use another customer's private image or imply an inspiration thumbnail is this user's result.
- Show real lifecycle stages from persisted job state, such as preparing inputs, generating and finishing the file. Use an indeterminate animation when the provider supplies no measurable percentage. Do not simulate a completion percentage, countdown or successful provider response.
- The filmstrip should move slowly through a bounded set of responsive thumbnails with a pause control. Lazy-load a small fixed window, reuse nodes/resources, pause when hidden/offscreen and provide a static reduced-motion version. Do not preload full-resolution gallery images, run unbounded timers, add video streaming or allocate a second heavyweight canvas.
- If the public gallery is empty or unavailable, show a tasteful neutral progress state; never source unapproved imagery.
- As an individual watermarked result becomes ready, transition its filmstrip/progress area to the real image with a short, approximately 250–400 ms blur/opacity transition. Remove the blur completely at completion. Reduced motion uses an immediate or simple opacity replacement.
- Treat batches per output. Show ready siblings immediately while others continue; a failed child must not hide successes or resubmit them. Display failure/retry guidance based on actual server state.
- Persist recovery across refresh and temporary disconnection through the existing job API. Closing the browser or losing a polling response must not create a second job or debit.

**Acceptance:** the filmstrip is attractive but clearly labelled; polling reflects actual stages; partial success, timeout and recovery are truthful; transitions end cleanly; reopening causes no generation.

### N06 — show the result immediately, with obvious download

The final progress screen must show the actual rendered image in a small embedded picture-in-picture-style preview and a clearly labelled **Download image** action. This is a page layout, not the browser video Picture-in-Picture API.

The private link sent by email must open a branded VastuNord viewing page with the actual result already visible. It must not land on a download-only list, a blank screen waiting for “View image,” a raw object-storage URL or an automatic download.

Build a reusable result viewer for the completion state and private gallery:

- Preserve native aspect ratio with a fitted image; no stretching or crop that hides architectural content. Use smaller responsive display bytes where appropriate while the download remains the full native-resolution marked file.
- Show a small preview in the completion panel, with Expand/View opening the larger viewer. On the dedicated result page the image is the primary content.
- Keep Download image visible without hover or scrolling to a distant menu on the first result screen at mobile and desktop widths. Include Rework in Studio as the secondary action. Use clear accessible labels, not icon-only guesses for essential actions.
- Show Input / Compare / Output only when an authorized comparison source exists. Prompt-only renders do not show a broken Compare control. Keep arbitrary-aspect-ratio sources geometrically intact in comparison; provide keyboard/touch controls.
- Add a prompt panel with the user's saved brief, a copy action, and an optionally expandable refined rendering prompt. Label these accurately. Show the real supported model/settings and creation date; do not invent titles, quality levels or results.
- Multiple outputs use thumbnails to change the selected result. Keep each output's status, download and prompt/lineage mapping correct.
- Preserve existing scoped, expiring, revocable access. Do not require a username/password for an authorized gallery link. Invalid, expired, revoked or restricted access must return a helpful state without disclosing private content.
- Reuse the current fragment-token exchange for a secure HttpOnly viewer cookie and strip the fragment from browser history. Extend the viewer response narrowly with the authorized Render ID, prompt and supported settings; do not expose email, internal report fields or management credentials. A source-comparison endpoint needs its own scoped authorization, not acceptance of an arbitrary source asset ID.
- Version the new viewer permissions. Historical links issued for watermarked-image access must not silently gain access to original uploads or private prompts. Keep their image access compatible; require verified-owner recovery or a newly issued appropriately scoped grant before adding source comparison or prompt disclosure.
- Reuse the current batch asset endpoint's byte/hash checks and its distinction between inline content and `download=1`. Load a bounded preview and selected native file on demand; do not fetch all five native images simultaneously into browser memory. Clean up blob URLs when the selection or page changes.
- Private HTML, images, API responses and downloads must not leak through public caches, indexing, Open Graph previews, analytics payloads or referrers. Keep existing private/no-store authorization; never reveal a master-storage pointer or a management token in customer data.
- Download uses the authorized marked export, correct MIME type and attachment filename. Verify the downloaded native dimensions and SHA-256 against storage. Do not infer success from a click or an HTTP redirect alone.

Remove the visible image-withdrawal control from completion and result-viewer toolbars as requested. Preserve its secure implementation and move access to the delivery email as defined in N10. Do not add the reference screenshot's delete, paid enhancement or unsupported video controls.

### N07 — rework the rendered image with its prompt

Implement **Rework in Studio** from the completed result and private viewer. It loads the selected prior result as the image to edit, restores the user's previous brief and supported settings, and explains that they can change the instructions before creating a new render.

- Opening this action only prepares a draft. It must not submit a provider job, consume allowance, send an email or change the original record.
- Keep the user's original brief and Prana-refined provider prompt as distinct versions; allow inspection/copy without silently replacing user language. Store the effective prompt used for every new output.
- When supported, offer a clearly secondary “Use original input” choice for a new attempt from the original room. Do not confuse editing the last result with rerunning its original source. Preserve up to three authorized references and their roles.
- The selected prior output occupies one of the maximum three input slots. Restore auxiliary references only within that total. Do not append the result to three existing inputs or silently discard a reference; preserve the draft and let the visitor resolve any conflict.
- Revalidate the source grant, asset revision, restriction/expiry status and current rights scope on the server. An arbitrary render ID, copied object key or another visitor's session must not grant access. Reuse the existing verified identity; a leaked viewing link alone must not let someone impersonate that identity to spend its allowance.
- Implement a provenance-aware derived-source revision/capability for a prior generated output. The current intake expects an owned-upload version/hash; do not weaken that gate or falsely classify a generated result as an original user-created photograph just to make rework pass. Carry inherited restrictions through the parent relationship.
- Show the marked result to the customer. If internally using the authorized clean master avoids repeated watermark artefacts during editing, resolve that source entirely on the server under the same rights and purpose checks. Never pass its URL or bytes to the browser.
- Creating the new render requires the current permission, appropriate verified email/CAPTCHA state, supported-model eligibility, available daily allowance and atomic cost reservation. Preserve idempotency and ambiguous-submit recovery.
- Each new output gets a new immutable Render ID and an explicit `parentRenderId` or equivalent lineage relationship. Link the exact parent asset version and prompt/settings revision. Keep previous results unchanged.
- An expired or deleted source cannot be revived from a hidden cache. Explain that the user must provide an authorized image again.

**Acceptance:** a viewer-to-Studio round trip restores the correct image and prompt without a provider call. A confirmed new job receives a new ID with parent lineage and normal accounting. Cross-visitor, expired and revoked reuse attempts fail securely.

### N08 — remove watermark artefacts and preserve the approved mark

Inspect actual final encoded output and the current watermark renderer to find the reported junk characters at the top left. Check font/glyph availability, text encoding, SVG/raster overlays, fallback text and accidentally rendered debug/provenance strings. Fix the source of the defect; do not crop the image or cover the corner with an opaque patch.

The current `render-brand-export.ts` adds a top-left disclosure/reference panel with live SVG text using a generic font. That is a concrete place to investigate, not a verified diagnosis. Correct its glyph rendering or use a discreet readable disclosure treatment that preserves the required AI/provenance information. Where existing authorized masters are retained, correct historical exports by reapplying the overlay and versioning the export/hash consistently, without a new MNML call.

- Preserve the approved horizontal centered VastuNord glass watermark, original logo at bottom right, contact QR at bottom left, and required AI/provenance marking.
- The QR must continue to resolve to `https://vastunord-web.vercel.app/en/contact`; verify it from the final encoded file.
- Preserve native dimensions, color treatment, geometry and image quality. Use a deterministic overlay/font path available in the deployed runtime. Avoid tofu boxes, escaped Unicode fragments, invisible-control characters or unsupported glyph substitutions.
- Do not invent ownership of source photography or remove a provider's/third party's watermark. The clean version means the authorized provider output before VastuNord adds its own overlay.
- Test landscape and portrait images with light and dark corners; inspect decoded files visually at native size and as thumbnails. A CSS screenshot of a logo is not proof of the downloaded file's watermark.

### N09 — one render, two protected full-resolution versions

The current service already retains a master and a marked export through asset versions. Extend and harden this existing design; do not introduce a second MNML call or duplicate render/quota charge.

For every successful generated output:

1. Retain the authorized native-resolution provider image as the **internal clean master**.
2. Derive the native-resolution **customer watermarked export** from that master.
3. Record both versions, hashes and lifecycle states against the same immutable Render ID.

Put clean masters in a distinct protected storage prefix/namespace or equivalent private folder separate from customer exports. Keep image bytes in the existing appropriate object storage, with metadata and references in Neon; do not move large image binaries into database rows merely to call them a folder.

At the baseline, asset version 1 is a full-resolution normalized WebP master and version 2 is the marked export. The master is not necessarily byte-identical to the provider's original transport format. Record that distinction honestly. Update all existing `-master.webp` path assumptions together, including policy helpers, persistence, admin retrieval, media deletion, expiry and tests. Preserve old-path resolution and cleanup for historical files, or perform an idempotent verified relocation; changing a path helper alone must not orphan files or break existing links.

Some current readers, including session results and construction-copy retrieval, explicitly select asset version 2. If a corrected watermark creates a newer marked version, update authorized current-export resolution, hashes and grant compatibility together. Do not assume that adding version 3 automatically makes it viewable or that old links may access arbitrary newer derivatives.

- Enforce access in service handlers, storage policy and serialization, not by an obscure filename alone. Clean access is limited to authorized internal processing and audited administrators. Public/customer endpoints, HTML, JSON, previews, download links and emails must never include clean bytes, signed clean URLs or internal keys.
- Preserve the existing support-case authorization for construction/master retrieval; the new report is not blanket permission for any administrator to distribute clean copies. Keep all existing purpose, case and audit checks around that access.
- Record SHA-256 of the final stored bytes for each version, dimensions, MIME, byte size, storage reference, version kind, transform/watermark version and ready/error timestamps. Preserve the provider output hash where available.
- Export readiness requires a valid marked file and persisted metadata. If watermarking or derivative storage fails, retry that post-processing stage without resubmitting MNML. Never fall back to delivering the clean original. Keep failures recoverable and correctly reported.
- Use idempotent writes and recovery for partial storage success. One provider job and output equals one allowance debit, regardless of two files, email retries, preview requests, downloads or report views.
- Apply the existing 30-day private retention and deletion/restriction rules to both versions, thumbnails, temporary copies and derived links. Reopening/downloading must not extend retention. Keep necessary non-image audit/accounting records under their existing documented policy, without indefinite retention of prompts or personal data by accident.
- Handle existing records non-destructively. Reuse verifiable retained masters. If a historical clean original is unavailable, show “not retained/unavailable”; do not erase a watermark to fabricate it, re-render automatically, or pretend a new hash proves historical provenance.

**Acceptance:** one synthetic provider completion produces the expected two versions and one debit; customers can obtain only the marked version; authorized admin can resolve the master; both hashes match actual storage; retries, cleanup, revocation and partial failures preserve these rules.

### N10 — branded result email and secure management link

Extend the existing transactional result-email path after a marked result is ready. Use the existing verified recipient and configured mail provider, without changing account ownership or silently using an unverified destination.

The present helper sends text only and does not persist all successful provider-response details. Extend it with a tested HTML/inline-image template, a readable plain-text alternative and structured acceptance metadata. Escape user-supplied values in both the page and email template; extend the existing delivery reservations and idempotency rather than introducing a competing sender. A complete structured outbox is not assumed to exist already.

- Include a visible watermarked image preview in the email, a prominent **View your render** link to the inline VastuNord viewer, and clear access to the full-resolution watermarked download. Include the Render ID, availability/expiry information and VastuNord branding.
- Explain expiry accurately: the 30-day limit governs VastuNord-hosted private files and links. A recipient's downloaded file, email attachment or retained inline preview cannot be remotely erased by gallery withdrawal. Do not promise deletion of copies outside VastuNord's control.
- Use a CID/inline marked preview or another verified privacy-preserving mail-supported mechanism. If the actual configured transport supports a full-resolution attachment within its verified size limits, attach only the marked file. For larger files, explicitly offer the full-resolution secure viewer/download link. Do not invent mail-provider limits or send an enormous multi-output attachment blindly.
- For batches, map preview, link and Render ID to the correct output; use the existing idempotent delivery grouping or a documented bounded digest. Never email a clean master or a public bucket link.
- Put the requested withdrawal/manage-image link in the email, not in the result-screen action toolbar. Keep it distinct from View and Download.
- The management capability must be purpose-scoped, expiring/revocable and separate from the viewing grant. A GET only opens a branded confirmation page. Require an explicit protected mutation to revoke/delete/withdraw, so email scanners or preview bots cannot perform the action.
- The current withdrawal handler relies on a verified-mailbox cookie. A fresh email-link browser will not necessarily have that cookie. Implement the separate narrow management grant or a verified-mailbox recovery step; do not make the existing viewing cookie a deletion credential or introduce an account-password requirement.
- Distinguish withdrawing public-gallery consent from deleting private content or revoking private access if the product supports these separately. Describe the actual consequence before confirmation; do not silently delete unrelated files or a whole batch when the user selected one render.
- Maintain the existing privacy/support request channel. Moving the UI action does not remove deletion or consent-withdrawal support.
- Record attempts, message/provider ID, acceptance timestamp, available delivery/bounce status and failures separately. Provider acceptance is not proof that the inbox received or opened the email. Do not add tracking pixels merely to populate a report column.
- Extend existing delivery reservations/idempotency with bounded retries and reliable delivery records. A failed email must not create another render, debit allowance, expose a clean fallback or hide a ready image from its authorized viewer.

**Acceptance:** fixture and mail-content tests show a marked preview and correct viewer/management links. A real permitted delivery check verifies the actual inbox, viewer and download with the mailbox holder; report that check as unverified until observed. Link scanners cannot withdraw content.

### N11 — a usable customer/render report with Render ID first

Improve the existing protected report rather than creating a competing dashboard. Show one row per generated output. **Render ID must be the first, visible, immutable unique column and the primary lookup/join key for that row.** Reuse the existing per-render primary identifier if it already meets this requirement; do not replace primary keys destructively. A five-output batch has five Render IDs plus a shared batch/request ID.

At the baseline, `RenderJob.id` already supplies the canonical per-output identifier, while `ReportExplorer` hides it behind a generic Record/Status/Details/Date table. Add a typed render-report view with Render ID first. Replace the concatenated Details string with separately queryable fields, preserving other existing report types. A useful default column subset plus a column chooser and row details should prevent a wall of forty unreadable columns.

Map current identifiers accurately: `submissionSettings.batch` is the first child Render ID used as the existing batch anchor/contact join. The submitted request UUID is recorded as `batch.manifest.requestId` in the `studio.render.batch.admitted` audit metadata. Preserve those relationships and expose separately labelled request/batch-anchor fields; do not treat the two identifiers as interchangeable.

Use separate typed columns for metadata. Do not put all facts into one paragraph or a JSON dump. For multiple source references, use a normalized related table and an expandable row or flattened export with explicit numbered source fields, not duplicated render rows or ambiguous comma-separated identities.

| Group | Required fields, where actually available |
| --- | --- |
| Identity and lineage | Render ID first; batch/request ID; parent Render ID; parent asset/version; verified recipient email; controlled/public scope. |
| Lifecycle | Actual job/output status; created, dispatched, provider-completed, export-ready and expiry timestamps; duration; meaningful failure/reconciliation status. Store canonical timestamps and display Oslo time with an explicit timezone. |
| Inputs and prompts | Source count; source asset/version IDs and hashes; roles and recorded rights decision; original user brief; refined effective prompt; prompt version; model/provider mapping; output index; supported settings. Long prompt cells may expand, but remain distinct fields. |
| Provider and accounting | Provider job ID; output units; reservation reference/state; reserved and settled amount/currency; released/refunded reservation amount where relevant; attempt/retry reconciliation. Do not label a render quota release as a customer-payment refund. |
| Clean master | Internal master asset/version reference, ready/error/unavailable status, MIME, width, height, byte size and final SHA-256. Protected admin-only resolve/download action if supported. |
| Watermarked export | Marked asset/version reference, status, MIME, width, height, byte size, final SHA-256, watermark/transform version and QR verification evidence where measured. |
| Permission and publication | Consent receipt/version/locale/time; input/brief revision; processing scope; restriction/case status; public-gallery consent/review/withdrawal state; deletion/revocation/retention status. |
| Delivery | Recipient, delivery/outbox ID, attempt count, provider message ID, acceptance/delivery/bounce/error status where evidenced, last attempt time and retry status. No invented email-open or download-success claims. |
| Coarse session context | Existing browser family, device category and masked network, within the approved purpose/retention. Do not add raw-IP dumps, PC names, hardware identifiers or invasive fingerprinting. |

- Add search by Render ID and verified email, and useful filters for date, status, batch, parent lineage, email failure, missing export/master, expiry and publication/restriction state. Use server-side pagination and appropriate indexes; avoid loading the entire render history into the browser.
- Keep Render ID sticky when scrolling horizontally, allow column visibility, use clear headings and readable empty values such as “unknown” or “not available.” Make row details and sorting keyboard accessible.
- A normalized database field need not be duplicated in every table. Build a reliable report query/view from the authoritative records; use additive schema only when the data is genuinely missing. Never synthesize evidence for historical events.
- Keep authentication/authorization on report pages, APIs and exports, private/no-store responses, and audited access to clean originals. Never include API keys, CAPTCHA tokens, raw bearer links or storage credentials in the table or exports.
- If CSV export exists or is added, sanitize spreadsheet formula injection, respect filters and access control, and retain explicit per-field columns. Do not export personal information more broadly than the protected report permits.
- Update state when jobs, derivatives, deliveries, restrictions or cleanup change, including retry and partial-success cases. A static snapshot with stale “pending” rows is not complete.

**Acceptance:** trace any selected Render ID from input/consent through the provider, both stored versions, email, parent lineage and expiry. A batch stays five output rows, retries add no duplicate output, and a forbidden visitor cannot read any report data or master.

## 4. Integration, migrations and recovery

Use the existing job state machine, asset versions, grant model, consent records, delivery reservations and accounting ledger. Make the smallest coherent changes that satisfy this scope. Do not introduce a new rendering system, auth provider, mail vendor, database or account model.

When schema additions are necessary, prepare and review an additive migration with safe defaults, constraints/indexes and compatibility for existing records. Validate against an isolated local database first. Preserve all applied migration files/checksums, production records and restricted runtime permissions. Use the authorized protected migration runner and `NeonCodexAdmin`, verifying the current VastuNord project/branch and recovery reference before applying. Do not perform destructive resets or use operator credentials in the serving runtime.

Make the two-version write and metadata updates recoverable. Preserve provider idempotency even when storage, email or the browser fails. A retry of a completed provider job must finish export/delivery, not purchase another generation. Keep source, parent, output and consent links immutable or versioned so later changes do not rewrite history.

If a shared job already stores both versions, extend its storage separation and metadata. Do not backfill missing historical files with guesses. If the older rollback build is incompatible with an added migration or grant change, resolve that compatibility before promotion and record the actual recovery procedure.

## 5. Required acceptance and test evidence

Create a concise acceptance ledger for N01–N11 with separate columns: implemented, automated/local verified, deployed, Production verified, evidence, remaining dependency. A prior test count is not current evidence. Add focused tests for the concrete new risks; avoid spending time on duplicate broad audits or superficial tests of every CSS declaration.

### Automated and isolated checks

- Run the repository's pinned installation/build/typecheck/lint/unit commands from the root. Reuse a valid frozen installation when appropriate. Do not alter dependency/security checks merely to make the build pass.
- Execute affected browser regressions, including the `bc5f6cb` tests whose runner was previously blocked by a browser-download network denial. Use the permitted browser-enabled environment or approved dependency domain; do not disable checks or claim an unexecuted suite passed.
- Test consent absence, stale source/brief revisions, cross-visitor access and bypass attempts through alternate APIs.
- Test single and five-output batches, three-reference input boundaries, race/concurrency, replay, ambiguous provider submission, one failed sibling, storage failure and email retry using isolated fixtures. Prove no double quota/provider debit.
- Test timezone rollover using Europe/Oslo calendar boundaries, including daylight-saving changes, and the unchanged USD 10 cap. Never reset live usage for a test.
- Test both asset hashes, clean-access denial through all customer paths, native marked download, watermark/QR output, scoped management links, scanner GET, expiry and both-version cleanup.
- Test report row/column integrity, parent lineage, filtering/pagination, no duplicate rows and protected export behavior.
- Test dictation timers/Escape/draft preservation, footer routing, all-page visitor controls, Input/Compare/Output, prompt reuse and partial batch presentation.

### Visual and interaction review

Check English and Norwegian; Light, Dark and System-Light; 320 × 568, 390 × 844, tablet, a normal desktop and a wide desktop. Include keyboard navigation, touch, zoom, reduced motion, keyboard-open mobile layout, long prompts, three thumbnails, five outputs and error/empty/expired states.

Use screenshots and actual interaction, not an automated accessibility score alone. Confirm readable declaration, visible focus, no horizontal overflow, no launcher overlap, first-screen Download, stable image geometry and completed blur transition. Verify the canonical Prana asset and Full Name remain intact.

Retest the inherited calm background on a hardware-capable browser when available. Record actual measurements and conditions for animation/memory, hidden-tab pause and resource cleanup; do not report software fallback as proof of hardware GPU behavior. The filmstrip must not undo the existing bounded-memory implementation.

Verify one live Contact Prana rewrite within the existing consultation allowance using a synthetic enquiry. It must stay in the visitor's voice, preserve questions, support Undo and protect newer typing. Do not submit the Contact form merely to test rewriting.

### Controlled Production journey

Prefer existing authorized saved renders for viewer/download/visual checks. Use fixtures for batches and failure cases. Before a genuinely necessary new live render, verify the remaining approved controlled allowance, expiry, supported model, funded budget, active gates and current ledger. Never assume five new attempts are available because the daily cap is five.

With the controlled mailbox holder and an authorized synthetic image or prompt, complete the smallest sufficient live test:

1. Check the declaration before Render; complete the real human/email verification if requested.
2. Submit the permitted output count once and observe truthful preparation/progress.
3. Confirm the actual image appears and the native marked download works.
4. Confirm the private clean and marked records, hashes, one debit and report row from the protected operator view.
5. Observe the watermarked result email in the real inbox; open its viewer link in a fresh browser without password login and download the marked native file.
6. Confirm Rework in Studio restores the right image/brief without submitting another render. Verify new-generation lineage with fixtures unless a further live output is necessary and remains authorized.
7. Open the email management confirmation without destroying the owner's saved image. Prove destructive/revocation behavior with isolated test assets unless a disposable live asset is explicitly selected for that purpose.
8. Record actual provider spending, reservations/holds, delivery evidence and any remaining manual observation. Do not call a provider-accepted email an inbox-verified result.

The last known public-rendering prerequisites included MNML output-rights evidence and reviewed processing scope. Recheck those records; do not fabricate them or turn a controlled test release into unrestricted public activation. These do not excuse leaving the engineering/UI work unfinished.

## 6. Publish, deploy and verify the intended source

The existing owner authorization covers this scoped implementation, source publication, protected additive migrations when necessary, Production deployment and bounded testing within existing approved limits. Do not ask again for the settled 3-input/5-output distinction, daily limits or the decision to implement these changes.

1. Integrate the final changes; review the diff for accidental secrets, reference screenshots, private assets, test data or unrelated files. Run final affected validation on the actual release tree.
2. Commit and push the intended application, migrations/tests and acceptance updates to the existing branch. Verify the remote source SHA. Preserve unrelated newer commits; never force-push them away.
3. Use the current reviewed `.github/workflows/stage-production.yml` protected controlled release procedure. Read the exact current stage trigger and required permissions from that workflow and the existing release record. Stage the exact published source in the existing Production project without prematurely assigning the public alias.
4. Verify the staged deployment, provider/configuration scope, database compatibility and actual current public rollback reference. Where this change requires schema/grant application, use the existing protected operator path in its documented order rather than assuming staging applies it automatically.
5. Promote through the existing protected promotion procedure at the same source SHA, using the actual candidate and current rollback references. Inspect the actual workflow before use. Do not insert an evidence-only branch commit between stage and promotion when the workflow requires branch-head equality.
6. Verify the canonical alias and deployed source, then perform the affected live UI checks and authorized controlled journey above. A successful build or deployment record alone does not prove the public alias or download/email behavior.
7. Update `docs/PROJECT_STATE.md`, `docs/CHANGELOG.md`, `docs/GO_LIVE_EXECUTION.md` and the acceptance ledger with actual commit, deployment, workflow and rollback references. Publish post-release evidence without misrepresenting an evidence-only commit as the deployed application source.

The previous session could not complete the protected release. Read its existing acceptance record inside the authorized checkout and recheck current access; do not assume every future environment is blocked. Use the existing authorized release environment. If access is still unavailable, report the precise missing capability without exposing credentials or private operational records. Do not create a replacement project, change workflow triggers or widen permissions to evade the restriction.

## 7. Definition of done and final response

The release is complete only when the new source is published, the intended Production alias serves it, the affected verification has run, and the acceptance ledger accurately accounts for every N01–N11 requirement. Where an external dependency remains, say “incomplete” for that outcome and finish the independent work before ending.

Final response must contain:

- The canonical Production link, deployed application SHA, deployment ID and compatible rollback reference, or an explicit statement that deployment remains blocked.
- A compact N01–N11 outcome table, separating implemented, tested, deployed and live verified.
- Evidence that the image opens inline, Download retrieves the marked native file, Rework restores the right source/prompt, clean masters remain private, and the customer report maps one row per Render ID.
- Actual automated/manual results, unexecuted checks, real email observation and hardware-performance limitations.
- Actual new MNML outputs/spend, remaining controlled allowance and outstanding holds; no inferred or invented transactions.
- A short separate checklist containing only genuine remaining external actions, if any. Do not repeat completed work as future tasks or ask the owner to prompt each implementation step again.

Maintain a concise resumable task ledger as you work. If execution context becomes limited, checkpoint the exact next step and continue from verified state when resumed. Do not discard completed work, reset the release goal, or label another local checkpoint as a completed release.
