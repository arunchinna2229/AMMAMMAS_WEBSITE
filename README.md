# AMMAMMA'S

A premium, editorial storefront concept for a fictional Andhra Avakaya pickle brand. The site is a static React experience: six short visual chapters, original brand media, a responsive product page and a cart demonstration. It does not take orders or payments.

## Stack

- React, TypeScript and Vite
- Tailwind CSS 4 with a custom responsive design system
- GSAP ScrollTrigger for V1 reveals and the V2 scroll-mapped animation
- HTML5 Canvas for the V2 frame sequence
- Native scrolling and HTML video for chapter motion
- Vitest for cart logic and Playwright for browser checks
- FFmpeg and FFprobe for reproducible image and video derivatives
- Fontsource Playfair Display and DM Sans files for the V2 prototype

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

Vite listens on port 5173 by default and binds to `0.0.0.0`. The dev script runs `media:optimize` first. If the optimized files already exist and are newer than their sources, the script reuses them.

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

This website is an experimental V1 milestone only, not final production acceptance.

The scene motion uses a hybrid poster-plus-MP4 design. Each scene keeps a WebP poster, and desktop chapter video is added when that chapter becomes the most visible scene. Videos play muted and loop while active. Phone layouts and reduced-motion preferences use the poster only.

This V1 does not scrub MP4 frames in sync with scroll, animate video backward when scrolling up, or use a Canvas image-sequence engine. Scrolling in either direction changes the active chapter and meter; an activated chapter video starts playing forward. GSAP section reveals play once and do not reverse. The cart and checkout remain demonstrations without order or payment processing.

## V2 mango scroll prototype

V2 is a separate experimental route for one cinematic mango transformation. The existing V1 storefront remains at `/`.

```sh
npm ci
npm run media:v2:frames   # regenerate only when changing the source video or frame settings
npm run dev
```

Open `/v2/prototype` for the prototype or `/v2/prototype?debug=1` for progress, requested/rendered frame, cache and canvas diagnostics. On V1's development preview, the header also links to the prototype. The production preview uses `npm run build` followed by `npm run preview`.

The sequence generator reads `V2_Assets/Videos/01-mango-transformation.mp4` and writes the desktop and mobile WebP frames plus manifests under `public/v2/mango-transform/`. It also writes the source manifest used by the app to `src/v2/manifest.json`. Original V1 and V2 media are not modified. The generated sequences are already included in this branch; regeneration is not required just to run the page.

The pinned section uses Canvas with GSAP ScrollTrigger. Scroll progress selects a frame directly, so scrolling up reverses the displayed sequence and stopping scroll freezes it. A bounded cache loads nearby frames, and the closest decoded frame remains visible while the requested one loads. Reduced-motion preferences get static beginning and ending images without a pinned scroll section.

V2 is limited to this single 145-frame source sequence. It does not use autoplay, MP4 seeking, scrub smoothing, Canvas-generated/interpolated frames or additional cinematic scenes. The source is 1280×720 and carries a visible Grok watermark. Larger desktop displays scale the 720p source. Typography and composition need refinement; some text overlaps the separated mango pieces, and an initial white loading flash needs investigation. Physical-device performance and iOS Safari remain untested. Browser test results and measured limitations are in [the V2 prototype report](docs/V2_PROTOTYPE_REPORT.md).

To reproduce the screenshots and recordings after starting the local production preview on port 4173:

```sh
npm run capture:v2
npm run record:v2
```

The artifacts go under `artifacts/v2-prototype/`. Recording requires Playwright's FFmpeg helper (`npx playwright install ffmpeg`) and a system FFmpeg with the `libx264` encoder. Set `V2_PREVIEW_URL` or `CHROMIUM_PATH` to use a different local preview or browser.

## Performance measurements

Measurements completed for this V1:

- The original 13 media files match the repository's initial commit. Full-resolution stills total 15,810,610 bytes as PNG and 1,895,664 bytes as WebP; optimized videos total 20,960,878 bytes versus 25,644,955 source bytes. Including the 400- and 800-pixel WebP candidates, the full generated media set is 23,745,450 bytes.
- The production Vite build's HTML, CSS and JavaScript bundle totals 399,788 uncompressed bytes; Vite's reported gzip sizes sum to 132,660 bytes, excluding media.
- After the responsive hero preload fix, local production-preview response bodies measured 4,403,194 bytes at 1440×900 and 652,496 bytes at 390×844. The desktop sample includes the first active 3,373,462-byte MP4. The measurements use the local, uncompressed Vite preview after `networkidle` plus 900 ms; they are not CDN transfer measurements.
- Browser checks cover seven viewport sizes, both hero preload candidates, reduced-motion behavior, image decoding and the cart flow. A headless screen-recording sample saw 1–4 dropped frames per scene while recording; it is not a device benchmark.

Lighthouse and Core Web Vitals remain unmeasured for V1. Slow-network tests, compressed-host transfer size, physical-device playback/FPS and memory use also remain pending for V1. The V2 prototype has its own Lighthouse and local payload results in the report linked above. These are experiment results, not production performance acceptance.

## Media

Original files in `Images/` and `Videos/` are kept unchanged. To regenerate optimized derivatives:

```sh
npm run media:optimize
```

The command creates WebP images under `public/media/` and fast-start H.264/AAC videos under `public/media/video/`. It uses FFmpeg directly; exact encoder settings, measurements and the animation comparison are in [the media audit](docs/MEDIA_AUDIT.md).

## Static deployment

Serve the contents of `dist/` from any static host. For a site mounted under a path, build with a trailing-slash base path:

```sh
VITE_BASE_PATH=/ammammas/ npm run build
```

See [deployment notes](docs/DEPLOYMENT.md) for asset paths and cache guidance.

## Project structure

```text
Images/                  Original image assets
Videos/                  Original video assets
public/media/            Optimized WebP and video derivatives
public/v2/mango-transform/ Generated desktop/mobile WebP sequence and manifest
src/App.tsx              Page sections, motion and cart drawer
src/v2/                  Scroll-driven Canvas prototype and sequence engine
src/cart.ts              Cart calculations and persistence validation
src/data.ts              Scenes, sizes and ingredient copy
scripts/optimize-media.mjs
scripts/optimize-v2-frames.mjs
tests/                   Cart unit tests
e2e/                     Playwright functional and visual checks
artifacts/screenshots/   Browser captures used in QA
artifacts/v2-prototype/ V2 screenshots, recordings and measurements
docs/                    Media, design, QA and deployment reports
```
