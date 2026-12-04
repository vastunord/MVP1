# Device, project continuity and launch follow-up

The nine implemented audit findings are recorded in the [original acceptance](ACCEPTANCE.md) and [implementation backlog](IMPLEMENTATION_BACKLOG.json). This pass preserves the olive theme and adds the private rework context requested after the audit. The latest website checks and pending human evidence are recorded here.

## Checks

| Area | Result |
|---|---|
| Public catalog | All 1,422 localized Knowledge and visual-study URLs returned HTTP 200 with an H1 and canonical metadata on the local Production build. The image integrity suite also passed for all 500 editorial illustrations. |
| Public pages and visitor controls | The local Chromium matrix covered desktop, 320 px, Android portrait and landscape, tablet-sized layouts and 200% CSS zoom. The separate Playwright cases covered bilingual compact About and Contact, legacy FAQ, delayed newsletter and dismissal, cookie choices, Prāṇa panels and three private-viewing and native-download fixtures. A desktop and 320 px axe-core sample of public templates returned no WCAG-tag violations. |
| Private result reflow | The compact header in the anonymous private viewer overflowed at 200% zoom. A width-aware header now wraps and keeps the language, theme and Prāṇa controls reachable. The new test covers 200% scaling on the viewer route. |
| Project continuity | A guest can record project requirements and edit those requirements when reopening an authorized result. Including earlier brief excerpts is optional. The provider request includes the complete current brief and project requirements, and up to two same-project excerpts. The current request takes precedence over conflicting earlier changes. Private text stays in the existing 30-day brief store. The stored manifest excludes the raw text. |
| History acceptance | Disposable PostgreSQL and the simulated provider verified two generations of history, cross-mailbox denial, consent binding, changed and expired history rejection before provider submission, and that the customer email address was absent from the provider prompt. The existing quotas, reservation policy and three-input limit stay in force. |
| Reporting, newsletter and email | The built-app operator Chromium fixture and HTTP tests passed for protected aggregate statistics, alerts, reports, exports and anonymous denial. Isolated newsletter, private export, email template and deterministic mail-retry tests passed. Actual inbox and authorized Production portal observations remain open. |
| Build | Frozen install, Production build, typecheck, ESLint and all 190 unit tests passed. Disposable PostgreSQL provider, publication consent and newsletter tests passed. |

## Remaining evidence before public rendering

- A mailbox holder can open an existing controlled email in a fresh browser and verify the native marked download, dimensions, QR destination and scoped management link. A fresh real render and the revised result email require an approved unspent test allocation. The existing campaign is exhausted at five attempts and USD 0.495.
- The operator must inspect a signed-in Production report. Physical iOS/Android input and dictation, hardware graphics, screen readers and rendering of delivered mail in actual inbox clients require an authorized session or physical device.
- Public customer rendering requires account-specific MNML output-rights evidence and reviewed ordinary-customer processing scope. The protected Production stage keeps new submissions closed. No new rendering, spend or mail was initiated in this pass.

After those launch checks, follow the [verified domain diagnosis and cutover](DOMAIN_CUTOVER.md) to attach the existing DNS names. Production source publication uses the existing protected workflow.

## Release evidence

The canonical alias was independently verified at `dpl_9WwFekjxErpN3Aomcbt6D2yeUTxe`, serving application `68af9665a9de11c6451dfaf7bc5d951f70de4092`. The eight desktop and emulated phone and tablet configurations passed 32 release tests across Chromium, Firefox and WebKit. The existing protected process staged in closed mode, verified the exact published SHA, then promoted against the observed previous deployment `dpl_DNVJgJnJkXYfYLp5G9s79DKd6g6E`. [Device workflow](https://github.com/vastunord/MVP1/actions/runs/47428892471) · [Stage](https://github.com/vastunord/MVP1/actions/runs/47428896522) · [Promotion](https://github.com/vastunord/MVP1/actions/runs/47429423607)

Canonical Chromium passed six viewport profiles, including 320 px, Android portrait and landscape, and 200% CSS zoom. It confirmed the visible home theme change, local brief review with project requirements, the 200% viewer fix, restrictive private-result headers and a delayed newsletter invitation after about 26.6 seconds. The report redirected anonymous visitors to operator login, and its protected stats endpoint returned HTTP 401 with `no-store`. No sign-up or email was sent. The legacy FAQ, Privacy and Terms URLs redirected to the appropriate localized homepage panels. Production robots and sitemap retained the current closed indexing policy.
