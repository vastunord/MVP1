# 3 December 2026 — VastuNord UI refinement acceptance

## Status and scope

Implemented and locally validated against parent `9221443917ca77d721a3da263a3251332a59cc12` on `feat/v7-brand-photo-entry`. This record belongs to the same source commit as the implementation; inspect its containing commit for the exact candidate revision. It does not certify a new Production release.

Last confirmed public application: `942c587d44bb01812b48c33dee922659e88f7562`, deployment `dpl_FRDZnu5bFVfnq5ktB6KHtTzArA4U`. The user's release record and the live asset deployment identifier agree. The protected Vercel connection in this session cannot independently inspect that project.

## Requested changes and implementation

| Request | Implementation | Evidence |
| --- | --- | --- |
| Dark focus border and readable text in light homepage composer | Theme-specific ink, placeholder, caret, focus and surface tokens; same rules for System with OS Light. Explicit Dark retains pale text on dark glass. | Browser: Light focus ink/border `rgb(40,50,39)`, placeholder `rgb(70,80,62)`; visible focus treatment. |
| Calm continuous background with bounded resource use | Single scheduler, nominal 12 fps idle / 24 fps pointer response; one reused WebGL program/buffer/texture; draw surface capped at 1120×700 and texture at 1280×800 without device-pixel-ratio multiplication. Hidden/offscreen animation pauses; opt-out/unmount releases graphics resources. | Three renderer fixture tests cover caps, resource reuse over 240 draws, unchanged resize and cleanup on compile failure. Browser observed moving CSS ambient fallback with GPU surface unallocated. Actual GPU heap/frame rate on hardware remains unmeasured. |
| Consistent Ask Prana logo / white-dot confusion | Shared `PranaMark` uses the unmodified `/brand/prana.svg` in header, composer, contact, menu and launcher. Fixed aspect ratio and no flex shrink. Distinct sun/moon theme icons replace the adjacent half-disc. | Browser: canonical images loaded at 32 px in the header, 36 px in the composer/dock, 28 px in Contact; 26 px in the header at narrow widths. |
| Remove Contact writing-tools expansion | Inline Prana icon with hover and keyboard-focus tooltip “Improve with Prana” / “Forbedre med Prana”; no details/summary writing drawer. | Browser keyboard Tab reaches the 44 × 44 px Prana control and makes tooltip visible; regression specification added. |
| Replace Dictate message text button | 44 × 44 px microphone inside lower-right of message editor, accessible label/listening state and unsupported-browser explanation. Text reserves space above the controls. | Desktop and narrow browser layout inspected; browser speech permission/transcription was not requested. |
| Name → Full Name | Full Name / Fullt navn; existing name autocomplete and field data contract retained. | Both locale browser screens. |
| Improve message in visitor voice | Separate contact-editor system instructions: visitor is author; VastuNord is recipient; retain first-person perspective, questions, facts and uncertainty; correct grammar without answering or asking the visitor follow-ups. Contact supports up to 4,000 characters; ordinary consultation/render limits unchanged. | 11 Prana unit tests including enquiry role contract and five-question/detail preservation; output limit/truncation rejection and unchanged other-mode constraints. These use fixture provider replies, not live model inference. |
| Preserve user's draft | Failed/incomplete replies keep original; late reply cannot overwrite newer typing. Undo is available after an accepted rewrite and clears after manual editing/dictation. | Unit contracts and extended browser regression; live provider rewriting and browser Undo fixture still require execution in the release environment. |

## Final local checks

- Frozen install: passed; pinned Prisma client generated.
- `pnpm build`: passed, including application Production-mode compilation.
- `pnpm typecheck`: passed after the final build.
- `pnpm lint`: passed.
- `pnpm test`: 181 passed; 0 failed; 0 skipped.
- `git diff --check`: passed.
- Local browser, desktop: explicit Light/Dark homepage and Contact, focus text and borders, canonical logos, accessible tooltips.
- Local responsive review used same-origin iframes at 320 × 568 (a CSS viewport check, not a physical-phone test). English submit bottom 560.03 px; Norwegian 527.47 px. Both document scroll widths matched their 305 px client widths (15 px scrollbar gutter). New icon targets 44 × 44 px. Newsletter badge hidden only on small Contact pages to avoid covering Submit.
- Existing responsive/interaction Playwright specifications were extended. The full browser test runner was not executed: installed Chromium wrapper had no binary, and the official Playwright browser download returned 403 network-policy denial. CUA browser inspection above is separate evidence, not a claim that the automated suite passed.
- Development-server hydration warning was attributable to the browser automation extension's injected root style; no product runtime error was inferred from it.

Temporary preview adapter and responsive harness were excluded from release source. Production build restored the generated type reference. No application dependency, secret, database schema, release workflow or spending limit changed.

## Production release blocker

The VastuNord Vercel connection can list team `vastu-nord` but its pinned project lookup returns 404 and a matching project search is empty. This establishes missing project visibility for this connection, not deletion of the project. The GitHub connector supports source objects and branch updates, but exposes no tag-create/workflow-dispatch operation. Local Git writes have no authenticated credential, and the GitHub browser is signed out. Existing release workflow only accepts protected tag triggers.

Do not open sales, reset quotas, add a different Vercel project, modify workflow triggers, embed credentials or widen connection access to work around this. A permitted existing release session with tag-push rights, or restored visibility of the current Vercel project, is needed to complete deployment.

## Exact continuation for the authorized release operator

1. Fetch `feat/v7-brand-photo-entry`; inspect this record's containing source commit and confirm it is still the intended branch head. Preserve any later unrelated source.
2. Run the affected Contact browser regressions and narrow-layout checks in the existing browser-enabled release environment. Verify homepage focus and loaded Prana mark in both themes; verify the calm GPU effect on a hardware-capable browser and its reduced-motion fallback.
3. Use the unchanged `.github/workflows/stage-production.yml` controlled release path. Create `vn-production-stage-controlled-<full-source-SHA>` at the exact published source SHA. This stages existing Production resources while preserving controlled access, protected provider settings and the rollback safeguards. Do not create a public/budget activation tag.
4. Wait for the staged candidate to finish. Read its actual deployment ID and confirm the current public alias/rollback immediately before promotion.
5. Create `vn-production-promote-<candidate-deployment-ID>-<current-public-deployment-ID>` at the same source SHA. Do not add an evidence-only branch commit between stage and promotion because the workflow verifies the branch head.
6. Verify the canonical alias serves the candidate, then inspect English/Norwegian homepage and Contact on desktop and 320 × 568. Confirm Full Name, icon-only tooltips, microphone position, no overflow/overlap and readable focused text.
7. With the existing authorized consultation quota, verify one Contact rewrite remains a question from the visitor and that Undo restores their wording. Do not send the contact form or spend MNML render allowance for this UI acceptance.
8. Update the release record with actual source/deployment/run links, tests and rollback. Until then, report these changes as published source pending deployment.

## Remaining verification checklist

- [ ] Protected controlled candidate staged successfully.
- [ ] Candidate promoted; canonical Production alias and source verified.
- [ ] Automated affected Contact browser regressions executed.
- [ ] Hardware WebGL animation observed without pointer movement; reduced-motion and background pause verified.
- [ ] Live Contact Prana rewrite verified using available consultation allowance, without sending the enquiry.
- [ ] Production desktop/phone UI acceptance and final release evidence published.

This UI task made zero live render submissions, result-email sends, contact enquiries, payments or budget changes. Earlier render-to-email and public-processing prerequisites remain separate and unchanged.
