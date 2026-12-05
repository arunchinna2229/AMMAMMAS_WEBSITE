# AMMAMMA’S V2 Final Acceptance Review

**Review date:** 2026-12-05
**Acceptance status:** Accepted as a completed experimental cinematic website learning project; not production-ready for commercial use.
**Branch:** `ammammas-v2-experimental`
**Verified base commit:** `f0d3fb94664c9f0d440d85c83ed401a7fce6ed47`
**Production preview:** `http://127.0.0.1:4173/` (local to this task environment)

## Summary

The user accepted V2 on 2026-12-05 as a completed experimental cinematic website learning project. This approval does not designate it a production-ready commercial website. The six-scene experience was reviewed in the production build served by Vite Preview. The routes `/`, `/v2`, `/v1`, and `/v2/prototype` each returned HTTP 200 and rendered the expected page. The final build, 10 unit tests, 30 end-to-end tests and `git diff --check` passed. Chromium tests covered all seven requested viewport sizes, plus two mobile landscape sizes. The mobile experience has no horizontal overflow in those checks.

The current Lighthouse run scored 100 across all four desktop categories. Mobile scored 87 Performance, 100 Accessibility, 96 Best Practices and 100 SEO. Mobile Performance is three points below the requested 90-point target; measured mobile LCP was 3.61 seconds. The visual review found visible lighting and color jumps at cuts between independently generated clips and a “Grok” watermark in the source footage. These original source clips remain intact.

The shopping flow supports size and quantity selection, bag totals, removal and a demo checkout message. The shopping recording does not clearly demonstrate a distinct checkout completion confirmation. There are no real payments, inventory or order processing.

## Refinements and before/after review

- **Before:** the first viewport could show a blank Canvas before a video frame decoded; opening copy competed with the crate; story copy could remain over the ingredient footage; prototype comparison thumbnails and technical counters appeared in the story.
- **After:** the opening poster remains until a decoded frame is ready; the title has more clearance from the crate; copy fades before important objects fill the frame; the cinematic stages use large borderless visuals with no comparison thumbnails or customer-facing technical counters.
- The final jar and label remain visible in the last reveal. The product selection and shopping drawer follow the cinematic sequence with the same cream, terracotta and brown palette, serif display type and restrained sans-serif utility labels.
- Reduced-motion preference shows still scenes and skips video. Navigation and the shopping drawer support keyboard operation, Escape closing and focus return.

## Animation architecture

- The six story chapters are ordered: crate fills, mangoes float, mango transforms, spices and golden oil combine, prepared Avakaya fills the branded jar, and golden-lid product reveal.
- Each chapter uses one 1280 × 720 H.264 clip at 24 fps. Each clip contains 145 frames and lasts about 6.04 seconds; the six clips contain 870 frames total.
- A passive scroll listener coalesces seeks through `requestAnimationFrame`. The `<video>` elements stay paused and do not loop. Scroll progress selects `currentTime`; stopping scroll holds the selected frame and reverse scrolling selects earlier frames.
- Chapter stages remain sticky through their scroll sections. Nearby clips attach when they approach the viewport using an `IntersectionObserver` with a 360 px root margin. Clips use `preload="metadata"`; the 12 optimized WebP posters provide opening and ending stills, and a poster remains visible until the Canvas has a ready video frame.
- No app-managed decoded-frame LRU or custom eviction pool is used. The browser’s native video decoder, image decoder and media cache manage buffers. Local Vite Preview responds with `Cache-Control: no-cache`, so repeat visits revalidate media.
- The recording script captures browser screencast frames and encodes H.264 at 24 fps, holding captured frames between screen updates to preserve the full review duration. The recordings are visual evidence, not dropped-frame telemetry.

### Optimized story media

| Scene | Clip | Size (bytes) | Frames |
|---|---|---:|---:|
| 1. Crate fills | `02-crate-filling.mp4` | 806,894 | 145 |
| 2. Mangoes float | `03-floating-mangoes.mp4` | 1,315,189 | 145 |
| 3. Mango transforms | `01-mango-transformation.mp4` | 564,606 | 145 |
| 4. Spices and oil | `04-secret-ingredients.mp4` | 3,095,568 | 145 |
| 5. Jar fills | `05-jar-filling.mp4` | 2,065,453 | 145 |
| 6. Product reveal | `06-product-reveal.mp4` | 1,287,982 | 145 |
| **Videos total** | 6 clips | **9,135,692** | **870** |

The 12 WebP endpoint posters total **1,146,494 bytes**. Total optimized story media is **10,282,186 bytes (9.81 MiB)**. A fresh Chromium desktop view at 1440 × 900 transferred **208,424 bytes (about 203.5 KiB)** of image and video resources after network idle plus 1.2 seconds: 207,824 bytes of poster/logo responses and 600 bytes of video metadata range responses. That is three unique story posters, the responsive logo (including its cached `srcset` entry), and two 300-byte video metadata responses; full clips are attached lazily.

## Automated and responsive test results

| Check | Result |
|---|---|
| `npm run build` | Passed |
| `npm test` | Passed: 10 tests |
| `npm run test:e2e` | Passed: 30 tests on the final full run |
| `git diff --check` | Passed |
| `npm ls --depth=0` | Passed; installed project dependencies resolved |
| Routes | `/`, `/v2`, `/v1`, `/v2/prototype` each returned HTTP 200 |
| Responsive overflow | No horizontal overflow at all requested sizes and tested landscape sizes |

The e2e suite covers route rendering, six-scene order, scroll-linked seeking in both directions, frame holds, rapid scroll recovery, final chapter frames, reduced motion, keyboard navigation, product size and quantity selection, cart totals and removal, and demo checkout. The suite also retains V1 and prototype regression checks.

Required viewport sizes tested in Chromium: **1920 × 1080**, **1440 × 900**, **1366 × 768**, **768 × 1024**, **430 × 932**, **390 × 844**, and **360 × 800**. Additional landscape checks at **844 × 390** and **932 × 430** found no horizontal overflow. These are browser viewport tests, not physical-device tests.

One initial full e2e run had a single keyboard focus-return assertion fail. The isolated keyboard test passed, and the final full run passed all 30 tests. No repeatable focus issue was reproduced.

Toolchain: Node.js 24.22.3, npm 11.19.1, FFmpeg 7.1.5, FFprobe 7.1.5, Chromium 156.0.8078.79 and Lighthouse CLI 12.8.2.

## Lighthouse results

Lighthouse 12.8.2 ran against the local production preview using Chromium 156.0.8078.79. The mobile run used 390 × 844 emulation at device scale factor 1.

| Category / metric | Desktop | Mobile |
|---|---:|---:|
| Performance | **100** | **87** |
| Accessibility | **100** | **100** |
| Best Practices | **100** | **96** |
| SEO | **100** | **100** |
| LCP | 0.681 s | 3.613 s |
| CLS | 0.001 | 0.000 |
| TBT | 0 ms | 0 ms |

The mobile Performance run missed the 90-point target by three points. Its Largest Contentful Paint element was the opening `h1` (“A SUMMER, REMEMBERED.”). The Best Practices deduction came from Lighthouse’s font-size audit, which marked 45.62% of text as below its legibility threshold. Scores and metrics above are the actual results from one final run per form factor; no measurement conditions were tuned to raise the scores.

## Visual findings

- Actual rendered Chromium screenshots and all three recordings were inspected. The desktop hero has strong negative space, the empty crate is clear below its headline, and the header/nav remains legible. Story images are crisp at their source 1280 × 720 resolution, with the desktop viewport upscaling the clips on larger screens.
- The mobile composition fills the portrait screen by cropping the landscape clip; the final jar and AMMAMMA’S label are legible. The shopping product section and drawer stack cleanly on mobile, and the demo status is visible in the bag.
- Scene order and scroll behavior matched the requested narrative. E2E checks verified seeking forward and backward, a held frame at stationary scroll, paused/non-looping clips, and rapid-scroll recovery. No white opening flash, blank Canvas, or persistent visual stall was observed in reviewed Chromium runs.
- The palette and product presentation remain consistent between story and shopping. Scene copy fades out before the ingredient footage occupies the stage; the final reveal’s product label stays unobstructed.
- Cuts between independently generated clips visibly shift lighting, color temperature and composition, especially from the warm crate/floating footage into the red-background mango transformation. This discontinuity remains in the recordings.
- The source videos display a “Grok” watermark near the lower-right. The original source media was preserved.
- No browser dropped-frame telemetry was collected. The absence of stalls is a visual observation, not a quantified frame-drop result.

## Remaining limitations

1. Mobile Lighthouse Performance is **87**, below the original target of 90; mobile LCP is **3.613 seconds**. Mobile Best Practices is **96** because many small labels fall below Lighthouse’s font-size threshold, and occasional typography readability issues remain.
2. The independent clips have visible color and composition jumps at scene transitions.
3. The six 1280 × 720 source clips carry visible “Grok” watermarks. They upscale on wide/high-resolution desktop and are center-cropped for portrait screens.
4. The shopping recording does not clearly demonstrate a distinct checkout completion confirmation. The checkout is a demonstration only, without real payments, inventory or order processing.
5. No physical-device performance or iOS Safari verification was performed. No dropped-frame telemetry was collected.
6. One initial full e2e run had an intermittent keyboard focus-return assertion failure; the isolated test and subsequent full run passed.
7. Preview caching relies on browser-native media behavior; the local Vite Preview server sends `no-cache`, and the app does not implement a decoded-frame eviction strategy.

## Screenshots and recordings

Evidence is stored under `artifacts/v2-final-acceptance/`.

- Desktop: `screenshots/desktop-hero.png`, `desktop-scene-01.png` through `desktop-scene-06.png`, `desktop-final-product-reveal.png`, `desktop-product-selection.png`, `desktop-shopping-bag.png`, and `desktop-demo-checkout.png`.
- Mobile: `screenshots/mobile-hero.png`, `mobile-scene-01.png` through `mobile-scene-06.png`, `mobile-final-product-reveal.png`, `mobile-product-selection.png`, `mobile-shopping-bag.png`, and `mobile-demo-checkout.png`.
- `recordings/desktop-cinematic-final.mp4` — 147.67 seconds, 1440 × 900; full story, forward and reverse scrolling, held-frame pauses, final reveal.
- `recordings/mobile-cinematic-final.mp4` — 123.33 seconds, 390 × 844; full mobile story, forward and reverse scrolling, held-frame pauses, and mobile shopping section.
- `recordings/shopping-checkout-final.mp4` — 6 seconds, 1440 × 900; size choice, quantity increase, add to bag, and demo checkout status.
- Raw Lighthouse JSON and the media-transfer/recording capture summary are in `measurements/`.

## Git state and preservation

- The implementation was reviewed on `ammammas-v2-experimental`, based on expected commit `f0d3fb94664c9f0d440d85c83ed401a7fce6ed47`. The accepted implementation, tests and report are included in the final milestone commit on this branch.
- Preserved prototype commit `ea5e07323e4c47b3b943b7d1858939eabf5ecfc3` is an ancestor of `HEAD`.
- The original asset folders contain all 12 PNG keyframes and all six MP4 videos (18 source assets total). The V1 route and prototype route remain available.
- The final preservation commit is pushed to `ammammas-v2-experimental`, and the new annotated tag `v2.0-cinematic-final` points to it. The working tree is clean after preservation.
- Existing tags `v1.0-experimental` and `v2.0-scroll-prototype`, and V1 draft PR #1, remain preserved. No force push, tag modification, merge, additional pull request or deployment occurred.

## Preview and Windows instructions

The preview server is running at **http://127.0.0.1:4173/** in this task environment; no externally accessible URL was issued for the local port. The routes are `/`, `/v2`, `/v1`, and `/v2/prototype`.

On Windows, install Node.js LTS and FFmpeg, with `ffmpeg` and `ffprobe` on `PATH`. From PowerShell:

```powershell
cd path\to\AMMAMMAS_WEBSITE
npm ci
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

Open `http://localhost:4173/` to review V2.
