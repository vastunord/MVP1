# Forensic audit remediation and catalogue delivery

The implementation began at application branch revision `7d68c3864571f811088a985f6ad99e4c7c042398`. It adds public staging proof and audience-specific enquiry paths, repairs bilingual Contact hydration, reduces the initial Knowledge response, improves mobile rendering controls, and prepares public metadata and sitemap coverage behind the existing launch gate. The follow-up stabilizes Gallery filters on phones and prioritizes the first useful photo.

[Disposition of all 100 audit findings](FINDINGS.csv). Implemented items refer to code that shipped. A partially addressed item identifies the remaining part in its evidence column. The audit scorecard includes business, field and hands-on evidence, so this release has no verified overall score above 90.

## Customer delivery

New guest render batches use a localized VastuNord catalogue. The email includes a filmstrip of all watermarked outputs, a static preview of each concept, a text alternative, a private reader link and a download link. The interactive reader starts with a cover and offers contents, page turns, touch navigation, a reduced-motion layout, and access to each authorized native-resolution image and existing rework actions. The offline HTML file embeds watermarked previews and presents a readable document when scripting is unavailable. The website generates this file on demand from the private, hash-checked originals. The render-result grant and existing retention policy govern access through the website. A recipient's saved or forwarded copy is outside that grant.

The email uses a versioned template. Retries already reserved on older templates remain on their original version. No new rendering allowance, budget, storage retention, provider, or secret setting was introduced.

## Verification boundaries

The revised email and secure catalogue were verified with deterministic image and mail fixtures, PostgreSQL persistence tests, browser tests and an offline example. The Production denial paths were independently tested with anonymous HTTPS requests. The actual customer inbox, delivery placement, CAPTCHA completion, signed-in report and full paid render journey still require an authorized person with access. Asset rights, approved customer evidence and field Core Web Vitals remain open. The separate `vastu.no` domain assignment and crawl switch remain launch gates.

## Production results

The published application is `7ac72971f28bdbb650c2a0ad01154acf7f5be5b8` on `feat/v7-brand-photo-entry`, served from `dpl_AkyCZfYchvjNWPYXwcdngCcoJZe6`. Direct checks found HTTP 308 for the old offer paths, HTTP 200 for both new offer pages, and HTTP 404 with `private, no-store` for anonymous catalogue download. The English Knowledge entry response fell from 147,624 bytes to 30,885 bytes (79% smaller). The Norwegian response fell from 145,199 to 30,807 bytes.

Browser validation included 23 focused Playwright cases, nine focused rechecks following the Gallery fix, and page inventories across Chromium, Firefox and WebKit with mobile, tablet and desktop emulation. An iPad WebKit interaction run covered Knowledge search, the public staging example and the Contact handoff. No errors occurred in that interactive run. Physical hardware and assistive technology remain unverified. The offline example passed keyboard turns and navigation with scripts enabled and readable pages with scripts disabled.

[Mobile Lighthouse measurements](PERFORMANCE.csv) use simulated mobile and TLS-verified Production responses through the same loopback relay as the baseline. Automated accessibility and SEO scores describe the sampled pages and audit rules. Lab TBT measures blocking time during page load. Field INP requires real-user data. [Stage](https://github.com/vastunord/MVP1/actions/runs/47545988058) · [Promotion](https://github.com/vastunord/MVP1/actions/runs/47546117226)
