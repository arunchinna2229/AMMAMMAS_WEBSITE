# AMMAMMA'S V2 Mango Scroll Prototype

This report covers the single mango-transformation learning prototype on `ammammas-v2-experimental`. It does not describe production acceptance. V1 remains on its own branch, and V1 PR #1 was not changed. No V2 changes have been pushed, merged or deployed.

## Acceptance summary

| Requirement | Result | Evidence / limit |
| --- | --- | --- |
| Preserve the V1 base and original media | **PASSED** | Work began from V2 commit `2302b455945b1dc204449f6e0955186c57198c14`, whose history includes V1 base `10ff37b0e3d709b2a134527138a540deda2efd2a`. `Images/`, `Videos/` and `public/media/` have no diff against the V1 base. |
| Inspect source and generate native video frames | **PASSED** | FFprobe verified 145 frames at 24 fps; all 145 were emitted for each variant, including the original first and final frames. |
| Scroll position controls the Canvas frame | **PASSED** | 23 Playwright tests passed, including forward, reverse, pause, endpoint, stale-request, rapid-scroll and constrained-network checks. |
| Desktop, mobile, reduced motion and subdirectory hosting | **PASSED** | Viewport checks cover 1920×1080, 1440×900, 1366×768, 768×1024 and 390×844. Reduced motion and `/ammammas/` base-path tests passed. |
| V1 regression checks | **PASSED** | Existing storefront, image preload, cart, checkout demo and reduced-motion checks passed. |
| Production build and unit suite | **PASSED** | `npm run build` succeeded; `npm test` passed 10 tests. |
| E2E suite | **PASSED** | `npm run test:e2e` passed 23 tests. |
| Initial payload and Lighthouse lab results | **PASSED** | Measured from the local production preview. These are synthetic lab results, not field data or a device benchmark. |
| Screenshots and browser recordings | **PASSED** | Desktop/mobile states, diagnostics, opening and closing images, plus clean and debug scroll recordings are saved under `artifacts/v2-prototype/`. |
| Physical-device FPS, decoded-image memory and field Core Web Vitals | **NOT TESTED** | No physical Android/iOS device or production traffic was available. |
| Shareable preview portal | **NOT AVAILABLE** | The cloud environment exposes SSH only. The local preview responds on port 4173 inside the workspace. |

## Source assets and frame inspection

The V2 source files are preserved at:

- `V2_Assets/Videos/01-mango-transformation.mp4`
- `V2_Assets/Keyframes/01-mango-start.png`
- `V2_Assets/Keyframes/02-mango-end.png`

FFprobe measured an H.264/AAC MP4 at 1280×720, 16:9, 24/1 fps, 6.041667 seconds, 145 video frames and 1,967,955 bytes. The AAC track is not used in the scroll animation.

| Source asset | Dimensions | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `01-mango-transformation.mp4` | 1280×720 video | 1,967,955 | `217442477fb92e8add8bb625fd4f3ba3d996cf5bdda0a82a0bdb9f5aff544ab2` |
| `01-mango-start.png` | 1672×941 | 1,772,304 | `2a450d6168a38efdd08c622e28e9f1408a688c477435c6555482608a53d6a093` |
| `02-mango-end.png` | 1671×941 | 1,825,724 | `9cf955b6be462170569384ab1ed96fb461f99f101af398b7815a9092532614cc` |

Actual video frames at 0%, 25%, 50%, 75% and 100% were inspected: indexes 0, 36, 72, 108 and 144. The camera and terracotta backdrop stay visually stable while the mango moves through cut lines, separated chunks and floating pieces. No material camera shake or severe motion blur was visible in these samples. The lower-right Grok watermark is part of the supplied source and remains visible throughout. The two PNGs have different framing and no watermark, so they are retained as references and are not substituted into the frame sequence.

## Frame extraction and optimization

`npm run media:v2:frames` runs `scripts/optimize-v2-frames.mjs`. The script uses FFprobe for source metadata, SHA-256 for the video identity and FFmpeg `-fps_mode passthrough` to write the original decoded frames in order. It uses no interpolation or frame-rate conversion and checks that the frame count matches FFprobe. It only replaces zero-padded generated WebP frames in the dedicated output folders; it does not modify any source asset.

| Variant | Frame dimensions | Quality | Frame count | Sequence bytes | Average | Largest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | 1280×720 | WebP q84 | 145 | 4,664,030 | 32,166 B | 42,290 B |
| Mobile | 960×540 | WebP q84 | 145 | 3,180,132 | 21,932 B | 29,056 B |

The filenames use `frame-%04d.webp` and zero-based indexes (`frame-0000.webp` through `frame-0144.webp`). The manifest is in `public/v2/mango-transform/manifest.json`; the app's bundled copy is `src/v2/manifest.json`.

Quality was benchmarked at q70, q78 and q84 using the five inspected timestamps, at native desktop size and 960×540 mobile size. Average sample bytes were:

| Quality | Desktop average (range) | Mobile average (range) |
| --- | ---: | ---: |
| q70 | 20,793 B (14,306–26,770) | 9,799 B (6,064–13,158) |
| q78 | 25,594 B (18,396–32,188) | 12,111 B (7,694–16,110) |
| q84 selected | 33,836 B (25,230–42,244) | 16,079 B (10,720–20,738) |

q84 retained the most detail in the mango skin and separated edges among the inspected samples while keeping the full desktop sequence below 4.7 MB and the mobile sequence below 3.2 MB. The generator applies FFmpeg `libwebp`, quality 84, compression level 6 and Lanczos scaling for the 960-pixel mobile variant.

## Animation architecture and behavior

The dedicated page at `/v2/prototype` uses React, TypeScript, Canvas and GSAP ScrollTrigger. `/v2/prototype?debug=1` displays progress, requested and rendered indexes, loaded frames, cache state, active responsive variant and canvas size.

The opening shows the actual first frame immediately through a responsive image source and preload. The main section pins for three viewport heights. ScrollTrigger progress is clamped to 0–1 and maps directly to `Math.round(progress * (frameCount - 1))`; there is no `scrub` smoothing, autoplay, elapsed-time timer or video seeking. Scrolling down raises the frame index. Scrolling up lowers it and reverses the image sequence. A stationary scroll position therefore selects the same frame; the E2E suite checked a settled frame through a stationary wait.

The frame engine prioritizes the current requested frame and a 10-frame neighborhood in the current direction. It allows at most four concurrent image loads and retains at most 18 decoded images. Duplicate requests are avoided. If the exact image is not ready, Canvas keeps the closest decoded frame; a late load is compared against the current requested index before it can be drawn. The first-frame poster stays visible until Canvas has a decoded image. Canvas draws with a 2× maximum device-pixel ratio and contains the entire 16:9 source without cropping.

For `prefers-reduced-motion: reduce`, the pin is disabled and a static beginning/ending pair is shown. The single scene does not add V2 shopping or checkout behavior; the existing V1 storefront/cart remains available at `/`.

## Payload and Lighthouse

The generated sequences total 7,844,162 bytes on disk across both variants. A visitor receives the selected responsive variant, not both. The full V2 media package also contains the 5,565,983 source bytes (video plus the two reference PNGs), for 13,410,145 bytes total before ZIP compression; the source video and reference PNGs are not requested by the web page.

The local Vite production preview was measured after the first frame rendered and a 1.4-second settling window for nearby frame requests. Response body lengths exclude HTTP headers and transport overhead and do not represent CDN-compressed transfer sizes.

| Viewport | Initial response bodies | Nearby sequence frames | HTML | JavaScript | CSS | Fonts | Other images |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1440×900 | 746,607 B | 259,478 B | 977 B | 362,865 B | 10,779 B | 86,388 B | 26,120 B |
| 390×844 | 656,259 B | 169,130 B | 977 B | 362,865 B | 10,779 B | 86,388 B | 26,120 B |

The measured desktop/mobile page loads remained below the 1.5 MB initial-payload target. The mobile figure is smaller because it requests the 960×540 frame variant. Nearby frames load progressively; the whole sequence is not required before first render. The raw response-body breakdown is saved in `artifacts/v2-prototype/measurements/initial-payload.json`.

Lighthouse 13.7 ran against the local production preview using simulated throttling and a cold browser state:

| Profile | Performance | Accessibility | Best practices | SEO | FCP | LCP | Speed Index | TBT | CLS | TTI |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop, 1350×940 | 100 | 100 | 100 | 92 | 0.2 s | 0.5 s | 0.7 s | 10 ms | 0 | 0.6 s |
| Mobile emulation, 412×823 | 98 | 100 | 100 | 92 | 1.8 s | 2.1 s | 2.0 s | 40 ms | 0 | 3.1 s |

The mobile profile simulates a Moto G Power 2022 user agent, a 4× CPU slowdown and a 150 ms RTT. These are lab results on this machine, not field measurements. Both SEO scores lost points to Lighthouse's invalid/missing `robots.txt` audit on the local static preview. Raw reports are saved as `lighthouse-desktop.json` and `lighthouse-mobile.json` alongside the payload report.

The constrained-network E2E case emulated 250 ms latency and 100 KiB/s download throughput. It verified that the Canvas stayed non-blank during frame loads and eventually rendered the current requested frame. This does not replace physical-device testing. Actual GPU frame rate, decoded-image memory, low-memory device behavior, slow external/CDN transfer, real Core Web Vitals and iOS Safari remain unmeasured.

## Visual evidence and recordings

Screenshots were captured at 1440×900 desktop and 390×844 mobile for the opening, all five sequence positions, and the closing. A desktop debug capture is included.

- [Desktop opening](../artifacts/v2-prototype/screenshots/desktop-opening.png)
- [Desktop 0%](../artifacts/v2-prototype/screenshots/desktop-000.png), [25%](../artifacts/v2-prototype/screenshots/desktop-025.png), [50%](../artifacts/v2-prototype/screenshots/desktop-050.png), [75%](../artifacts/v2-prototype/screenshots/desktop-075.png), [100%](../artifacts/v2-prototype/screenshots/desktop-100.png)
- [Desktop closing](../artifacts/v2-prototype/screenshots/desktop-closing.png)
- [Mobile opening](../artifacts/v2-prototype/screenshots/mobile-opening.png)
- [Mobile 0%](../artifacts/v2-prototype/screenshots/mobile-000.png), [25%](../artifacts/v2-prototype/screenshots/mobile-025.png), [50%](../artifacts/v2-prototype/screenshots/mobile-050.png), [75%](../artifacts/v2-prototype/screenshots/mobile-075.png), [100%](../artifacts/v2-prototype/screenshots/mobile-100.png)
- [Mobile closing](../artifacts/v2-prototype/screenshots/mobile-closing.png)
- [Debug overlay at 50%](../artifacts/v2-prototype/screenshots/desktop-debug-050.png)
- [Clean scroll recording, 32.28 s](../artifacts/v2-prototype/recordings/v2-mango-scroll.mp4) · 2,787,626 B
- [Diagnostic recording, 29.76 s](../artifacts/v2-prototype/recordings/v2-mango-scroll-debug.mp4) · 2,710,618 B

Visual inspection found no blank canvas, unwanted blur or crop in the saved desktop/mobile screenshots. The source watermark remains visible. The 1280×720 desktop source is upscaled for 1440-wide and larger viewports, so it can look softer on high-density displays than native high-resolution footage. The browser tests verified exact requested/rendered frame equality after loading, but do not claim a constant physical-device frame rate.

## Known limits and pending work

- This is only the mango transformation scene. The remaining cinematic scenes and any complete-site redesign are not part of V2.
- The source is 720p with a visible Grok watermark and a finite 145-frame, six-second sequence. No detail beyond source resolution was created.
- The typography and overall visual composition still need refinement. Some of the supporting text overlaps the separated mango pieces; this is an acknowledged presentation issue for a future iteration.
- An initial white flash can appear while the first sequence frame is loading. Its cause has not been isolated and needs investigation; it is distinct from later frame-load fallback behavior.
- On a sufficiently fast scroll or constrained connection, the closest decoded frame can remain on screen briefly until the target loads. The canvas does not go blank, but frame readiness is still network-dependent.
- Physical-device performance and iOS Safari remain untested. Memory use and GPU/FPS have no physical-device readings. Lighthouse scores and initial-payload values are local laboratory measurements.
- The local preview is `http://127.0.0.1:4173/v2/prototype`. Cloud environment status exposed port 22 only, so there is no shareable HTTP preview link. The website has not been deployed.
- Product orders, payments and checkout remain demonstration behavior in V1; V2 adds none.

## Recommendations for future cinematic scenes

These are planning notes only; no additional scenes were started. Before expanding the sequence, obtain source footage at the target display resolution without a baked-in watermark, with a locked camera, consistent lighting and a clear first and final frame. Keep each scene's aspect ratio and background composition consistent with its surrounding sections. Benchmark representative frames at multiple WebP qualities on desktop and mobile, then test rapid direction changes and memory use on physical low- and mid-range phones before choosing sequence lengths or concurrency limits. Add scenes one at a time so their media, interaction and performance can be reviewed independently.

No PR was created for V2. The V2 branch and its local review archive are left for the user's approval; nothing was pushed, merged or deployed.
