# AMMAMMA'S

A premium, editorial storefront concept for a fictional Andhra Avakaya pickle brand. The default route is the complete V2 cinematic experience, built from six short films and twelve original keyframes, with a responsive product page and local cart demonstration. The earlier V1 store remains at /v1 and the scroll-frame prototype remains at /v2/prototype. V2 is an accepted experimental website learning project, not a production-ready commercial website. No route takes orders or payments.

## Stack

- React, TypeScript and Vite
- Tailwind CSS 4 with a custom responsive design system
- GSAP ScrollTrigger and HTML5 Canvas for the preserved V2 frame-sequence prototype
- Native scrolling, IntersectionObserver and HTML video for the six-chapter V2 story
- Vitest for cart logic and Playwright for browser checks
- FFmpeg and FFprobe for reproducible image and video derivatives
- Fontsource Playfair Display and DM Sans files for the V2 story and frame-sequence prototype

## Requirements

- Node.js 20 or newer and npm
- FFmpeg 7 or newer with `libx264` and `libwebp` encoders
- FFprobe 7 or newer
- Chromium for Playwright browser checks (`npx playwright install chromium` if it is not installed)

The Cloud environment used for development had Node 24.22.3, FFmpeg/FFprobe 7.1.5 and Chromium at `/usr/bin/chromium`.

## Install and run

```sh
npm ci --no-audit --no-fund --cache /tmp/ammamma-npm-cache
npm run dev
```

Vite listens on port 5173 by default and binds to 0.0.0.0. Development and production builds prepare V1 media and V2 story posters and films. Generated outputs are reused while they are newer than their source assets.

## Checks and production build

```sh
npm test
npm run test:e2e
npm run build
npm run preview
```

On Linux, Playwright uses `/usr/bin/chromium`. Set `CHROMIUM_PATH` to use a different browser executable. Browser screenshots for V1 checks are saved to `artifacts/screenshots/`.

The production output is `dist/`. All cart actions are local demonstration behavior; there is no backend or payment processing.

## V1 experimental limits

The earlier V1 storefront is retained at /v1 as an experimental milestone, not final production acceptance.

The scene motion uses a hybrid poster-plus-MP4 design. Each scene keeps a WebP poster, and desktop chapter video is added when that chapter becomes the most visible scene. Videos play muted and loop while active. Phone layouts and reduced-motion preferences use the poster only.

This V1 does not scrub MP4 frames in sync with scroll, animate video backward when scrolling up, or use a Canvas image-sequence engine. Scrolling in either direction changes the active chapter and meter; an activated chapter video starts playing forward. GSAP section reveals play once and do not reverse. The cart and checkout remain demonstrations without order or payment processing.

## V2 cinematic storefront

The complete V2 experience is the default route and is also available at /v2. The original V1 storefront remains at /v1. The earlier one-scene scroll-frame prototype remains at /v2/prototype, with its diagnostics at /v2/prototype?debug=1.

The V2 story follows six chapters from the first mango to the finished jar. Muted films load near their chapter and remain paused; scroll progress selects the current time and Canvas paints the decoded frame. Scrolling backward reverses the story, and a stationary scroll holds the current frame. Twelve supplied start/end PNG keyframes become WebP endpoint posters. Reduced-motion visitors see still images without loading film playback. The product size picker, quantity controls, bag and checkout message are local demonstrations; no orders, inventory or payments are processed.

### Accepted experimental milestone

AMMAMMA’S V2 was accepted on 2026-12-05 as a completed experimental cinematic website learning project. Acceptance is within that scope and does not mean the website is production-ready for commercial use. The [final acceptance report](docs/V2_FINAL_ACCEPTANCE_REPORT.md) records the test and Lighthouse results, screenshots, recordings and remaining limits.

Accepted limitations include 1280 × 720 source footage, visible “Grok” watermarks and color/composition discontinuities between generated clips. Mobile uses a center crop and some small text remains difficult to read. Desktop Lighthouse Performance scored 100; mobile scored 87, with a 3.613-second LCP. Physical-device performance, iOS Safari and dropped-frame telemetry were not tested. A keyboard focus-return assertion failed once, then passed in isolated and full reruns. The shopping recording does not clearly show a distinct checkout completion confirmation. Checkout remains a demonstration without real payments, inventory or order processing.

The V2 footer credits DIGITAL ARUN and links the supplied WhatsApp contact. Shared-hosting package details and the subdomain upload guide are in [the hosting deployment report](docs/SHARED_HOSTING_DEPLOYMENT.md).

Run npm run media:v2:story to regenerate the V2 posters and films after changing the source assets in V2_Assets. The command writes to public/v2/story and never changes the originals. Development and production builds run this command automatically, reusing outputs that are newer than their source files.

The preserved scroll-frame prototype uses Canvas with GSAP ScrollTrigger. Scroll progress selects one of 145 extracted frames directly, so scrolling up reverses the sequence and stopping scroll freezes it. Reduced-motion preferences use a static beginning/end pair. Its source is 720p and includes a visible watermark. Prototype measurements and known limits are documented in the V2 prototype report.

To reproduce the prototype screenshots and recordings after starting a local production preview on port 4173:

    npm run capture:v2
    npm run record:v2

The artifacts go under artifacts/v2-prototype/. Recording requires Playwright's FFmpeg helper (npx playwright install ffmpeg) and a system FFmpeg with the libx264 encoder. Set V2_PREVIEW_URL or CHROMIUM_PATH to use another local preview or browser.

## Performance measurements

Measurements completed for this V1:

- The original 13 media files match the repository's initial commit. Full-resolution stills total 15,810,610 bytes as PNG and 1,895,664 bytes as WebP; optimized videos total 20,960,878 bytes versus 25,644,955 source bytes. Including the 400- and 800-pixel WebP candidates, the full generated media set is 23,745,450 bytes.
- The production Vite build's HTML, CSS and JavaScript bundle totals 399,788 uncompressed bytes; Vite's reported gzip sizes sum to 132,660 bytes, excluding media.
- After the responsive hero preload fix, local production-preview response bodies measured 4,403,194 bytes at 1440×900 and 652,496 bytes at 390×844. The desktop sample includes the first active 3,373,462-byte MP4. The measurements use the local, uncompressed Vite preview after `networkidle` plus 900 ms; they are not CDN transfer measurements.
- Browser checks cover seven viewport sizes, both hero preload candidates, reduced-motion behavior, image decoding and the cart flow. A headless screen-recording sample saw 1–4 dropped frames per scene while recording; it is not a device benchmark.

Lighthouse and Core Web Vitals remain unmeasured for V1. Slow-network tests, compressed-host transfer size, physical-device playback/FPS and memory use also remain pending for V1. The V2 prototype has its own Lighthouse and local payload results in the report linked above. These are experiment results, not production performance acceptance.

## Media

Original V1 files in Images/ and Videos/, and V2 source files in V2_Assets/, are kept unchanged. To regenerate the V1 optimized derivatives:

```sh
npm run media:optimize
```

The command creates WebP images under `public/media/` and fast-start H.264/AAC videos under `public/media/video/`. It uses FFmpeg directly; exact encoder settings, measurements and the animation comparison are in [the media audit](docs/MEDIA_AUDIT.md).

## Static preview build

These are technical instructions for serving the experimental build during review; commercial production readiness has not been established. Use an SPA fallback that maps /v1, /v2 and /v2/prototype to index.html. For a site mounted under a path, build with a trailing-slash base path.

```sh
VITE_BASE_PATH=/ammammas/ npm run build
```

See [hosting notes](docs/DEPLOYMENT.md) for asset paths and cache guidance.

## Project structure

```text
Images/                  Original V1 image assets
Videos/                  Original V1 video assets
V2_Assets/               Original V2 keyframes and films
public/media/            Optimized WebP and video derivatives
public/v2/story/        Optimized V2 story posters and videos
public/v2/mango-transform/ Generated desktop/mobile WebP sequence and manifest
src/App.tsx              Original V1 page, motion and cart drawer
src/v2/Experience.tsx    Full V2 cinematic storefront
src/v2/                  Scroll-driven Canvas prototype and sequence engine
src/cart.ts              Cart calculations and persistence validation
src/data.ts              Scenes, sizes and ingredient copy
scripts/optimize-media.mjs
scripts/optimize-v2-frames.mjs
scripts/optimize-v2-story-media.mjs
tests/                   Cart unit tests
e2e/                     Playwright functional and visual checks
artifacts/screenshots/   Browser captures used in QA
artifacts/v2-prototype/ V2 screenshots, recordings and measurements
docs/                    Media, design, QA and deployment reports
```
