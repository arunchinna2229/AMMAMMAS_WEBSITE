# Media audit

The original `Images/` and `Videos/` files are preserved. Measurements below were gathered with Pillow, FFprobe and FFmpeg 7.1.5. Image samples and one frame at 2.5 seconds from each source clip were visually inspected. The source stills looked crisp at displayed sizes, had no visible borders and kept the product label legible. The video frames matched the scene stills and had no black borders; the supplied product reveal still is sharper than a video frame and is used for the hero and shop. Raw video frames include a small “Grok” mark at the lower-right edge; the chapter cards' narrower crop keeps it outside the rendered image. The originals remain unchanged.

## Source stills and optimized output

| Original | Dimensions | Original bytes | WebP bytes |
| --- | ---: | ---: | ---: |
| `01-fresh-mangoes.png` | 1672×941 | 2,380,595 | 273,940 |
| `02-mango-preparation.png` | 1672×941 | 2,493,047 | 270,932 |
| `03-secret-spices.png` | 1672×941 | 2,463,524 | 313,134 |
| `04-golden-oil.png` | 1671×941 | 2,406,441 | 300,844 |
| `05-ammamma-recipe.png` | 1671×941 | 2,417,467 | 285,058 |
| `06-product-reveal.png` | 1670×942 | 2,493,547 | 316,070 |
| `logo.png` | 2172×724, RGBA | 1,155,989 | 135,686 |
| **Total** |  | **15,810,610** | **1,895,664** |

The WebP derivatives use quality 88 and FFmpeg's `libwebp` encoder. Together the full-resolution images are 88.0% smaller by bytes. The build script also emits 400- and 800-pixel-wide variants and the page selects them through responsive `srcset` and `sizes`; originals are never overwritten.

## Source clips and optimized output

All six originals are 1248×704 (1.773:1), H.264/AAC, 24 fps and 6.042 seconds. FFprobe found a video keyframe at 0.0 seconds only in each original, making direct random seeking a poor fit. Their average video bitrates range from 4.40 to 6.32 Mbit/s. No frame-rate or resolution increase was applied.

| Clip | Original bytes | Source video bitrate | Optimized bytes | Optimized keyframes |
| --- | ---: | ---: | ---: | --- |
| `01-fresh-mangoes.mp4` | 4,105,263 | 5.28 Mbit/s | 3,373,462 | 0, 2, 4, 6 s |
| `02-mango-preparation.mp4` | 3,441,347 | 4.40 Mbit/s | 2,825,662 | 0, 2, 4, 6 s |
| `03-secret-spices.mp4` | 4,494,412 | 5.80 Mbit/s | 3,721,929 | 0, 2, 4, 6 s |
| `04-golden-oil.mp4` | 3,935,837 | 5.06 Mbit/s | 3,350,173 | 0, 2, 4, 6 s |
| `05-ammamma-recipe.mp4` | 4,776,400 | 6.17 Mbit/s | 3,810,126 | 0, 2, 4, 6 s |
| `06-product-reveal.mp4` | 4,891,696 | 6.32 Mbit/s | 3,879,526 | 0, 2, 4, 6 s |
| **Total** | **25,644,955** |  | **20,960,878** |  |

Videos are encoded as H.264 with `libx264 -preset slow -crf 20`, 48-frame GOPs, two-second forced keyframes, 4:2:0 pixel format, AAC at 128 kbit/s and `+faststart`. The total falls by 18.3%. The browser requests the active chapter video only; every scene retains an optimized still poster. Reduced-motion and phone layouts stay on stills.

## Animation comparison

| Approach | Representative result | Decision |
| --- | --- | --- |
| H.264 video | A six-second optimized scene is 2.8–3.9 MB. Re-encoding moved keyframes from only 0 s to every 2 s. | Selected for desktop scene motion, played on scene entry rather than frame-seeked on every scroll event. This keeps native scroll responsive and avoids loading all six clips at once. |
| Canvas image sequence | A sample from the reveal clip at 18 fps and 1248×704 produced 109 WebP frames totaling 11,068,598 bytes (2.85× the optimized video). Holding all decoded RGBA frames would use about 365 MiB for one scene. | Not selected. Even bounded preloading needs more payload and memory management, with no clear visual benefit over the sharp poster plus H.264 playback. |

The chapter indicator follows scene visibility in both scroll directions. Native scroll is not pinned or hijacked. For low-power devices and reduced-motion preferences, sharp stills provide the complete story.

## Reproduction

```sh
npm run media:optimize
```

This runs [the media script](../scripts/optimize-media.mjs), using the exact FFmpeg arguments above. It writes derivatives to `public/media/` and `public/media/video/`; the source directories remain unchanged. Existing outputs newer than their inputs are reused.
