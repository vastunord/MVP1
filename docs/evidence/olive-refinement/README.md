# VastuNord olive refinement

| View | Before | After |
| --- | --- | --- |
| Homepage desktop · light | [1440 px](before-home-1440.webp) | [1440 px](after-home-1440.webp) |
| Homepage mobile · dark | [390 px](before-home-390.webp) | [390 px](after-home-390.webp) |
| Contact desktop · light | [1440 px](before-contact-1440.webp) | [1440 px](after-contact-1440.webp) |
| Contact mobile · dark | [390 px](before-contact-390.webp) | [390 px](after-contact-390.webp) |

[Free watermark example on an existing photograph](watermark-fixture.webp). No provider render was required for the example.

The shared color tokens are deep olive `#3A4330`, muted olive `#667054`, sage `#B9C2A4`, charcoal `#232820`, sand `#EAD4B5` and ivory `#F7F3E9`. The lighting strengths are 100% on the homepage, 80% in Studio, 60% on Contact and 40% on editorial pages. Pricing leads to the existing Contact enquiry.

Chromium exercised both themes, desktop and mobile navigation, private local draft attachments, image settings and pricing contact contrast. Automated axe checks found zero violations on the tested public templates. The desktop motion check verified canvas frames on pointer movement and a return to idle.

## Lighthouse comparison

One Lighthouse 13.6.0 mobile lab run per route and revision, on local production builds.

| Page | Performance before → after | Accessibility before → after | CLS before → after | Simulated LCP before → after |
| --- | --- | --- | --- | --- |
| Homepage | 96 → 100 | 100 → 100 | 0 → 0 | 1.2 s → 1.4 s |
| Contact | 97 → 99 | 100 → 100 | 0 → 0 | 1.2 s → 1.4 s |
