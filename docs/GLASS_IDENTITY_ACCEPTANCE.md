# V8.1 glass and image acceptance

## V8.2 browser closure

The isolated production-mode Next.js build `SHdtUaKgzwK3wGhFlmlHA` passed both previously outstanding browser gates in Edge on localhost. The two theme cases and the mobile keyboard case all passed.

- **V82-04.** At 390 × 844 px, the native bedroom radio received keyboard focus after editor hydration. Space selected it. Right Arrow moved focus and selection to Kitchen, Left Arrow returned both to Bedroom, Tab left the group, and Shift+Tab returned to its selected member. The test also verified the selected photograph and the advanced settings. The earlier run observed an unchecked radio. The updated test waits for the editor to become interactive and asserts focus before pressing Space.
- **V82-05.** The earlier Studio playback control stayed disabled when its image-readiness check did not complete. The comparison now eagerly loads its mounted images and observes successful image loads, including cached images. The decorative edge remains outside keyboard navigation. The separately labelled range responds to arrows, Home and End. The previous homepage focus ring measured 1.40:1 in light mode and 2.73:1 in dark mode. The corrected ring uses brand white against the hero surface.

| Rendered viewport sample | Photo divider minimum | Solid white and black backgrounds | Actual range focus ring |
|---|---:|---:|---:|
| [Home, light](evidence/v8-glass/v82-focused-home-light.webp) | 5.37:1 | 21:1 | 8.40:1 |
| [Home, dark](evidence/v8-glass/v82-focused-home-dark.webp) | 5.37:1 | 21:1 | 8.40:1 |
| [Room Reimagination, light](evidence/v8-glass/v82-focused-studio-light.webp) | 5.47:1 | 21:1 | 8.55:1 |
| [Room Reimagination, dark](evidence/v8-glass/v82-focused-studio-dark.webp) | 5.47:1 | 21:1 | 12.67:1 |

The divider test read screenshot pixels at three heights along both sides of the 50% reveal. It measured the focused slider outline against its adjacent background and required at least 3:1. These local measurements cover the two specified views; they are not a site-wide accessibility certification.

The affected 45-test regression run on that build passed 44 cases in one run. Its remaining homepage test awaited decoding an offscreen lazy-loaded illustration. The test now scrolls each illustration into view before checking its decoded image. All four homepage cases then passed against the same build, completing coverage of the 45 cases. This includes the 17 editor routes, catalog, English/Norwegian navigation, themes, empty account screens, dialog interactions, and disabled private actions under local fixture configuration.

The candidate uses the approved Inter files and brand ink, paper, navy, sage, sand and orange. The glass system adds an ambient background, translucent reading surfaces, an inner highlight and a depth shadow. Only navigation, dialogs and the privacy notice blur what sits behind them. Keyboard focus, checked and disabled states have separate outlines, check marks or dashed edges. Reduced-transparency and forced-color preferences use an opaque surface.

## Evidence

The [local surface contact sheet](evidence/v8-glass/local-surfaces.webp) follows the table below from left to right. It shows an isolated Next.js application with local services disabled. The browser used widths of 390, 768, 1280 and 1440 CSS pixels in sequence, alternating light and dark. Each listed route returned HTTP 200, stayed within its viewport and accepted keyboard focus. The screenshot shows the resulting focus ring. These checks cover a sample of each route's states. Numerical contrast certification, every route/theme combination and authenticated Production screens require separate evidence.

| Screen | Local contact sheet or reference | Shared treatment and acceptance boundary |
|---|---|---|
| Home | Tile 1; [earlier home](evidence/v7-windowed-studio/home-1440.webp) | Hero framing, 1:2 desktop widths and stacked mobile frames. |
| Features | Tile 2 | Image-led editorial cards with captions below. |
| About | Tile 3 | Same editorial surfaces and typography. |
| FAQ | Tile 4 | Opaque-backed expandable question panels in dark mode. |
| Knowledge | Tile 5 | Readable search and article surfaces. |
| Public gallery | Tile 6 | Individual album and image cards; no private media used. |
| Login, signup, recovery | Tiles 7–9 | Form edges, focus and opaque fallback in both themes. No credentials used. |
| Studio catalog | Tile 10; [earlier catalog](evidence/v7-windowed-studio/studio-library.webp) | Anonymous gallery with 17 linked workflows and descriptive images. |
| Interior, landscape, marketing and enhancement editors | [Earlier editor](evidence/v7-windowed-studio/studio-room-desktop.webp); [15 contextual examples](evidence/v8-glass/local-editor-pairs.webp) | Same navy inspector, compact labelled choices and contextual profile availability across the 17 tool routes. |
| Projects and private gallery | Tiles 11–12 | Publicly testable empty/example surfaces only. A private customer's records require sign-in. |
| Account and privacy | Tiles 13–14 | Account availability and privacy reading surface. |
| Billing | Tile 15 | Billing fallback with providers unavailable locally. Checkout consent and charges require independent provider evidence. |
| Header, footer and privacy notice | Shared header on all tiles, footer on tile 7, notice on tile 1; [prior first visit](evidence/v7-phase01/first-visit-390.webp) | Shared tokens and visible keyboard focus. |
| Prana, newsletter and dialogs | [Prior Prana](evidence/v7-phase01/prana-tips-390.webp), [prior newsletter](evidence/v7-phase01/newsletter-390.webp) | Dialog surface, accent tabs, ticket edge and control states. A previous screenshot alone provides no current provider evidence. |

The [390px](evidence/v8-glass/signature-390.webp), [768px](evidence/v8-glass/signature-768.webp), [1280px](evidence/v8-glass/signature-1280.webp) and [1440px](evidence/v8-glass/signature-1440.webp) captures use the owner's matched Scandinavian room pair. The [start](evidence/v8-glass/progress-0.webp), [quarter](evidence/v8-glass/progress-25.webp), [half](evidence/v8-glass/progress-50.webp), [three-quarter](evidence/v8-glass/progress-75.webp) and [finish](evidence/v8-glass/progress-100.webp) share the same normalized progress across both photographs. A 750 ms hold precedes a 3.2 s left-to-right reveal. Pointer hover, offscreen state, playback controls and reduced motion are supported. The final frame labels the new view as an AI concept.

## Asset and capability evidence

The [V8 thumbnail manifest](evidence/v8-glass/thumbnail-manifest.json) keys the approved images to each placement, dimensions, crop, labels and purpose.

- The signature source is the owner-supplied Maya pack's `assets/thumbnails/source-empty.png`; its concept is `photoreal.png`. Both display the same architecture, windows and birches. The practical evening example uses the same pack's `archviz.png`. Optimized derivatives live in `apps/web/public/media/signature/` and `apps/web/public/media/examples/`.
- The six time-of-day tiles are 240 × 150 editorial light and color treatments of the same furnished shot. The user's source takes precedence for As photographed. They guide the brief; no new provider result is implied. Auto-detect uses a real rectangular room image with framing cues.
- See [the 17-tool art manifest](evidence/maya-local/workflow-art.json) for the original rights/source and subject descriptions. The Studio comparison uses scene-specific pairs from the manifest, the owner-supplied courtyard spa pair, and seven cropped illustrative before/after panels. Garden and hardscape have single reference images and no comparison button in their empty editors. Explicit selected samples and authenticated results retain their own source.
- Prajñā Lite v1.0 selects the existing verified fast still-image mapping for compatible operations. Core and Pro remain unavailable. Client-provided profiles are validated on the server. Provider identifiers, historical snapshots, authenticated asset relationships and the campaign limit remain in their existing respective contracts.
- All 15 MNML contract tests passed locally, including unsupported profile/operation rejection and backward-compatible requests. The 17-editor browser sweep verified pair paths and decoded imagery on each applicable tool, plus the absence of misleading example controls where a pair is unavailable. Local UI tests do not establish a live render, verified payment or fresh Production sign-in.
