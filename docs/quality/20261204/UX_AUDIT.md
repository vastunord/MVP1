# VastuNord UX and release audit

Date 4 December 2026, Europe/Oslo. Source baseline `f4b6346`. Canonical baseline application `36b95f1`. The site offers a strong, recognisable entry into architectural visualisation. The main gap was clarity about who could render and what happens before the system transfers an image. The release addresses that gap and improves the handoff from the generated image to email. [Acceptance and tested revisions](ACCEPTANCE.md)

## Evidence and coverage

| Area | What was examined | Coverage limit |
|---|---|---|
| Homepage and navigation | English and Norwegian Home, Gallery, Knowledge, About and Contact at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900, plus 200% CSS zoom at 640 × 960. Light and dark system settings, touch emulation, keyboard dialog dismissal, and reduced motion. | Physical touch, external keyboard, screen reader speech and mobile viewport changes require device testing. |
| Browse and support | Gallery studies and detail, Knowledge search and guide routes, About/company details, Contact form and privacy, FAQs, Terms, cookie choices, newsletter and Prāṇa. | Transactional Contact and newsletter sends were not triggered on Production. Film playback, third-party embeds and every one of the 500 editorial pages were not manually exercised. The existing catalogue suite checks all illustration files. |
| Compose and verify | Prompt-only entry, the optional image flow, model and aspect/output settings, consent link and edit invalidation, and entry into verification. Isolated browser tests exercise transfer ordering and partial progress. | No Production CAPTCHA, mailbox code or funded render was executed during this audit. |
| Private result and operations | Guest viewer shell and its no-store/no-referrer/noindex handling, anonymous operator redirect, scoped viewing, private result/rework/download and report evidence from isolated tests. | No signed-in Production report row, authenticated viewer grant or new provider output was accessed. |
| Technical | Title, description, heading, alternative-language links, canonical, robots and sitemap; network and timing on a local build; axe-core WCAG-tag sample of public journeys; controlled build checks. | No field Core Web Vitals, conversion analytics or full assistive-technology certification. |

Tests used synthetic content. Published gallery studies were inspected as editorial examples. No private grant URLs, inbox screenshots or personal details are reproduced. Intentional removals include public checkout, sign-in, tool menus and unrestricted Studio routes. Contact, About, Gallery and Knowledge are normal pages. The legal pages and FAQs open as existing localized dialogs.

## Verified findings

Nine distinct issues are listed in priority order where urgency differs. Effects are qualitative unless a measurement is given. [Machine-readable backlog](IMPLEMENTATION_BACKLOG.json)

| ID | Evidence and cause | Change and anticipated effect |
|---|---|---|
| VNQ-01 | Before: a fresh visitor saw Render and a normal email form; the first message for an uninvited address was a generic verification outage. The controlled setting was only known to the server. Reproduced with the canonical composer, with control-flow trace to the mailbox gate. | Put “Rendering is in limited testing. An invited email address is required.” by the composer, including on phones. Repeat the distinction when mailbox setup returns unavailable. Estimate: fewer visitors prepare a draft expecting open rendering. |
| VNQ-02 | Before: after verification, `GuestBatch.prepare` uploaded selected references before the server first checked the allowed daily output count. The original HTML never displayed remaining allowance in this compact path. | Read the verified allowance before any source request. Explain either choosing fewer outputs or the Oslo reset. Check again on the server before generation CAPTCHA/provider quote, retaining the atomic reservation. Estimate: fewer unnecessary transfers and clearer recovery. |
| VNQ-03 | Before: the result email opened each card with a large CID preview ahead of the primary action. A multi-output digest used a singular subject. The existing format used a centered `main` wrapper that depends on mail-client CSS support. | Put the viewer action above the preview, use a plural subject when appropriate, provide a presentation-table wrapper and visible mailto support. Keep plain text, exact expiry, per-image management, full-size marked download and private-link language. Retain the original template for existing retries so the payload fingerprint stays stable. |
| VNQ-04 | At 768 px English light, Knowledge overflowed by 2 CSS pixels. At 640 px Norwegian light with CSS zoom 200%, document geometry showed 32 CSS pixels of overflow. Grid text retained an intrinsic minimum width. | Allow copy to wrap and use one result column at tablet widths. Preserve the left filter column when it fits. |
| VNQ-05 | Gallery copy and metadata invited visitors to use the photo in Studio. The public preview offers a larger image and a title, with no handoff control. | Describe only the action the Gallery actually provides. Leave published-work and private-work rules intact. |
| VNQ-06 | The title of both homepages was the brand alone. The visually split heading lacked whitespace at its line break in extracted text. The checkbox label named the agreement but provided no screen-reader description for the disclosure and reset. | Add localized descriptive titles and descriptions, semantic whitespace, and an accessible description pointing to existing Terms and explaining consent reset. Keep the approved layout and full wording. |
| VNQ-07 | Existing verification email carried the code inside a paragraph. On a narrow plain-text preview, the action and code competed with instructions. | Give the code its own labelled line in both languages. Retain the 10-minute same-browser instruction and plain-text delivery. |

| VNQ-08 | The rendered Knowledge filters, About focus rules and newsletter artwork used terracotta for routine selection or decoration. Public components otherwise share olive and ivory tokens. | Align these normal states with sage, ivory and the existing theme-aware focus colour. Retain semantic alert styling. The existing olive theme is the owner’s design standard for this release. |

| VNQ-09 | The operator portal used teal and terracotta, defaulted to Newsletter and put the optional text summary above recent statistics. Static report counts were split across tabs and disclosures. No in-app arrival indicator existed. | Use the olive theme and lead with the overview, a seven-day trend and a protected notification panel. Keep familiar table, Render ID, filtering, resolve and CSV behavior. |

The new operator panel counts new enquiries and render requests by creation time, plus active confirmed newsletter subscriptions by confirmation time. It updates every minute while visible, is limited to a one-day lookback and allows “mark as seen” for the current view. It sends no extra mail or browser push. Complete signed-in Production inspection still needs the operator.

## User journeys and conversion

| Audience | Current path and verified affordance | Next improvement to validate |
|---|---|---|
| First-time homeowner / seller | Describe a room, optionally add a photo, inspect the Terms, render if invited, then view the private output or enquire about building. Gallery and Knowledge are available without a render. | Test whether users can explain “private concept rendering” in five seconds, identify what to do next, then finish a first output without assistance. |
| Agent / broker / property photographer | Browse and favourite editorial examples, then compose an original brief. A private marked WebP is available in the implemented viewer. | Test exterior versus interior tasks, rights ownership and how agents disclose altered listing imagery. Avoid claims about listing compliance and in-property accuracy. |
| Architect / designer | Controls include optional references, aspect ratios, native output, compare where a source exists and rework with project lineage. | Test how often a design intent survives revision. Document the distinction between an illustration and survey-grade geometry. |
| Developer | Explore a concept and contact VastuNord for a building discussion. | Evaluate actual procurement needs and decision-makers' information needs before promising materials, dimensions or review. |
| Returning recipient | Open a private email link, select and download a marked image, manage access separately, or rework after verification. | Prove a fresh-browser reopening and native download from a real authorized inbox before general launch. |

No funnel drop-off, preference lift or revenue effect was measured. Research hypotheses in priority order: access surprise, email delay or spam, second human-check fatigue, uncertainty about image rights, uncertainty about what the result can be used for, failed or partial sibling recovery, a mobile keyboard covering an action, large attachments in inboxes, ambiguous distinction between examples and personal work, lack of approved case studies, and uncertainty about the handoff to construction. These are research questions, beyond the nine currently supported findings.

## Visual system and homepage blueprint

Keep the source photograph, calm glass treatment, expanded Zalando brand headings and Inter supporting text. Olive, ivory and sand already make a recognisable palette. Keep labels and actions legible over photographic surfaces and reserve high-emphasis colours for the current action and focus. Keep the existing olive treatment even where the older brand PDF specifies other colours. Retain clear icon text alternatives, 44px action targets where already in use and reduced-motion behavior. Knowledge cards now wrap without imposing global typography changes.

Homepage reading order stays brand/navigation → clear room idea → composer with optional image input and adjacent consent/Render → availability line → small legal footer with existing visitor controls. The Gallery holds examples, and its detailed image view does not suggest an unsupported transfer to Studio. Both routes can introduce a real before/after once the same location, image rights and editorial disclosure have been verified. Retain one primary rendering action and a secondary contact route in navigation. Pricing, checkout, guarantees and testimonial blocks do not belong in this release.

## Email review

| Email | Reviewed result |
|---|---|
| Studio verification | Localized subjects are clear. The code now has its own line and retains the exact 10-minute same-browser instruction. A plain-text code is easy to select and does not depend on images. |
| Studio render result | Reviewed both languages, one and multiple items, available-until dates in Oslo, download copy, native-attachment limit, image-disabled structure, private links, and separate per-image management links. The action now comes first in each card. The fixtures can inspect the HTML and native marked bytes. |
| Historical Studio recovery | Plain-text private-link email still works through its existing route; carries expiry and privacy guidance. Existing grants and message format may need backward-compatible validation after a domain move. |
| Newsletter | Confirmation and unsubscribe are independently scoped and expire or persist according to policy. The UI acknowledgement promises only an eligible confirmation. Isolated signup, confirmation and suppression evidence is in the previous release and existing tests. |
| Operator account, Contact/internal notifications | Reviewed subjects, plain-text message structure and server sender routing. These are service or operator messages. Keep customer addresses and body copy out of release evidence. |

Actual viewing in Gmail, Apple Mail and Outlook, image-blocked previews in those clients, and arrival in a real inbox are still open. Chromium HTML rendering and a provider acceptance record cannot establish inbox delivery.

## Search and performance

Canonical URLs and alternate language tags target the existing deployment. At baseline, robots disallowed crawling and the sitemap was empty, as intended for the controlled operational mode. Keep private route and result headers restrictive and leave public indexing off during this exercise. The published articles and visual studies already provide internal topic links and editorial alt text. The homepage wallpaper is decorative. Do not use a customer's private assets in metadata or schema. Public service, FAQ or organisation schema should only describe verified visible claims when the indexing decision is made. [Google Search Central](https://developers.google.com/search/docs/specialty/international/localized-versions)

Three sequential baseline Lighthouse 13.6.0 mobile lab runs against a local production build gave median 100 performance, 100 accessibility, 1.366 s simulated LCP, 0 CLS and 53 ms TBT. The host used headless Chromium 156 on Debian, default simulated mobile throttling (150 ms RTT, 1.64 Mbps, 4× CPU), local HTTP and no real service keys. Three sequential local closed-candidate measurements used the same conditions. Median performance was 100, accessibility 100, LCP 1.359 s, CLS 0 and TBT 86 ms. This small sample supports no claim of a speed improvement. Field INP was not measured. The project target of Lighthouse above 95 applies to this controlled lab, and Google defines good field LCP at or below 2.5 s, INP 200 ms and CLS 0.1 at the 75th percentile. WCAG normal-text contrast uses 4.5:1. Axe cannot validate all text over photography. The new availability line uses an opaque olive-charcoal surface and ivory text. [Web Vitals](https://web.dev/articles/vitals) · [W3C contrast criterion](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

## Primary-source benchmarks

Public pages fetched on 4 December 2026. These are observations of visible positioning and content. Signed-in flows, delivery, conversion and claims made by the products were not verified.

| Product | Observed public pattern and transferable idea |
|---|---|
| BoxBrownie | The staging product has an empty-listing problem statement, styles and per-image pricing. Make the use case graspable with a clearly disclosed example. [Product](https://www.boxbrownie.com/virtual-staging) |
| Styldod | A labelled before/after group on a service page aimed at listings. Demonstrate continuity with an approved same-room example. [Product](https://www.styldod.com/virtual-staging) |
| REimagineHome | Leads with decisions and a room-photo workflow tied to products. State what the concept can help someone decide. [Product](https://www.reimaginehome.ai/) |
| Interior AI | Leads from a photo to interior transformations and visible examples. Clarify the optional reference input without promising an exact construction plan. [Product](https://interiorai.com/) |
| Apply Design | Public page explains upload, furniture removal and result in sequence. Translate that sequencing into the existing FAQ and actual verification flow. [Product](https://www.applydesign.io/) |
| Virtual Staging AI | Pairs a one-click headline with a labelled before/after gallery and questions. Link a short FAQ close to the main action. [Product](https://www.virtualstagingai.app/) |
| Homestyler | Uses 3D walkthrough, template/design examples and a beginner guide. Keep the difference between controlled stills and editable 3D explicit. [Product](https://www.homestyler.com/) |
| Zillow Showcase | Public product profiles emphasise stronger listing presentation, agent stories and onboarding. Publish that kind of evidence only with real, approved material. [Product](https://www.zillow.com/pro/showcase/) |
| Matterport | Marketing groups 3D tours, photographs and floor plans as separate capture deliverables. Identify precisely what VastuNord provides. [Real estate](https://matterport.com/industries/real-estate) |
| Apple, Stripe, Linear | Apple’s feature hierarchy gives one product story per block. Stripe describes a category and then names tasks. Linear explains a workflow through intake, planning and build/review groupings. These suggest a clear hierarchy and task language. [Apple](https://www.apple.com/) · [Stripe](https://stripe.com/en-no) · [Linear](https://linear.app/) |
| Airbnb, Notion, Framer | Airbnb groups places by practical browsing intent. Notion’s short main promise leads to more detail. Framer articulates idea → refine → publish. Preserve the corresponding Gallery filters, short VastuNord promise and private result handoff. [Airbnb](https://www.airbnb.com/) · [Notion](https://www.notion.com/) · [Framer](https://www.framer.com/) |
| Arc, Vercel | Arc’s current site is a sunset notice and timeline, so visual parity with its old product homepage cannot be assessed from it. Vercel starts with a short category claim and moves into segmented product detail. Use a concise core promise with support pages for depth. [Arc](https://arc.net/) · [Vercel](https://vercel.com/) |

## Scorecard

Rubric on a 0–100 scale uses ten points for each of ten applicable checklist criteria in a dimension, five for partial evidence and zero for an observed failure. Divide by ten for the brief’s 0–10 scale. The numbers below describe the sampled baseline and must not be compared with another site’s conversion rate.

| Dimension | Score | Evidence basis |
|---|---:|---|
| Brand and visual hierarchy | 85 | Product and consistent assets, palette and type, clear primary action, editorial photography, navigation and footer, partial clarity of the headline’s specific outcome, availability and photographic contrast coverage. |
| Journey / UX | 75 | Direct entry, optional upload, settings, legal access, editable consent, private result capabilities, with deductions for delayed gate discovery, daily-allowance friction and real journey coverage absent. |
| Accessibility | Unmeasured as a score | Axe and keyboard samples plus the Knowledge reflow measurement. Physical assistive technology and a complete contrast audit remain open. |
| Conversion and trust | Unmeasured | No behavioral or cohort data. Company contact, realistic service and permission disclosures, and the missing live journey are recorded separately. |
| SEO | Unmeasured as a market score | Indexing intentionally closed. Canonicals, hreflang and metadata reviewed technically. |
| Performance | 100 median lab | Lighthouse baseline above. Field experience remains unmeasured. |

Architecture and existing accepted functionality are tracked in the [previous release acceptance](../../evidence/20261203-render-experience/ACCEPTANCE.md) and [current acceptance](ACCEPTANCE.md).
