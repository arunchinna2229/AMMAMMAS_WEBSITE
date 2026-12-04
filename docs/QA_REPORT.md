# QA report

## Checks run

- `npm run build` — passed; TypeScript check and Vite production bundle completed.
- `npm test` — passed, 4 cart tests.
- `npm run test:e2e` — passed, 6 Playwright tests in Chromium.
- Browser checks — no horizontal overflow at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 or 360×800.
- Path-prefix smoke check — built with `VITE_BASE_PATH=/demo/` and served from a simulated `/demo/` static mount; HTML, CSS, JavaScript, both responsive preload candidates, WebP and MP4 requests returned 200 with the expected content types. The generated HTML contains the `/demo/` `imagesrcset` and `imagesizes` values.
- Responsive hero preload — desktop selected `06-product-reveal-800.webp`; phone selected `06-product-reveal-400.webp`. Neither viewport requested the full-size hero.
- Functional checks — six scenes and progress indicator, forward and reverse chapter movement, desktop video playback, reduced-motion/mobile still fallback, image decoding, mobile navigation, size and quantity selection, subtotal math, localStorage persistence across reload, item removal, demo checkout, cart Escape handling and focus entry/return.
- Browser errors — no page exceptions, console errors or unexpected failed essential requests in the checked flow.
- Reduced motion and mobile — both decode a responsive 400- or 800-pixel scene poster while omitting video playback.

## Production bundle evidence

Last production build output:

| Output | Bytes | Gzip bytes |
| --- | ---: | ---: |
| HTML | 1,451 | 620 |
| Main JavaScript | 282,270 | 91,910 |
| Animation chunk | 70,900 | 27,950 |
| Icon chunk | 12,090 | 4,090 |
| CSS | 33,090 | 8,090 |

The media audit records original and optimized asset sizes. Videos are activated one at a time on desktop scenes; mobile and reduced-motion layouts use the still images.

## Initial response-body samples

Measured from the local production Vite preview in Chromium after `networkidle` plus 900 ms. The preview served uncompressed response bodies; these are not compressed CDN transfer sizes.

| Viewport | Response-body bytes | Notes |
| --- | ---: | --- |
| 1440×900 | 4,403,194 | Includes the first active chapter's 3,373,462-byte MP4. |
| 390×844 | 652,496 | Uses the 400-pixel hero candidate and does not load chapter video. |

## Screenshot artifacts

Playwright captures are in `artifacts/screenshots/`:

- `desktop-hero.jpg`, `mobile-hero.jpg`, `desktop-full.jpg`, `mobile-full.jpg`
- `scene-01.jpg` through `scene-06.jpg`
- `story.jpg`, `ingredients.jpg`, `shop.jpg`
- `cart-empty.jpg`, `cart-filled.jpg`

These are browser captures, not generated mockups. They were reviewed for hierarchy, image clarity, product-label visibility, contrast, spacing and the mobile product layout.

## Measurements and limits

Lighthouse scores, LCP, CLS and INP were not measured; no scores are claimed. Playwright checks ran against the production preview in headless Chromium. Slow-network throttling, compressed-host transfer sizes, and physical-device FPS/memory measurements were not performed. A headless recording sample saw 1–4 dropped frames per active clip while capture was running; that result is not a physical-device playback benchmark. There is no real checkout, order storage or payment processing.
