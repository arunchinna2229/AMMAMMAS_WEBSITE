# Design system

## Brand

AMMAMMA'S is a fictional demonstration brand for Classic Andhra Avakaya Mango Pickle. The experience uses the provided logo, product image, preparation imagery and six short videos. Copy is limited to the supplied brand story; it does not add company history, certifications, testimonials or product claims.

## Colours

| Role | Value | Use |
| --- | --- | --- |
| Warm cream | `#F7EBD7` | Main canvas and navigation |
| Ivory | `#FFFAEF` | Light buttons and cart drawer |
| Terracotta | `#923B28` | Emphasis, links and final brand section |
| Mango green | `#52613A` | Story scenes and ingredient section |
| Turmeric gold | `#D9A441` | Small editorial accents |
| Chilli red | `#B52323` | Supporting brand accent |
| Dark brown | `#302018` | Main text, buttons and footer |
| Muted brown | `#79675A` | Supporting text |

## Type and layout

Georgia and the system serif stack provide the editorial headline style. Body text uses a system sans stack to avoid a third-party font request; Telugu uses the installed Noto Serif Telugu when available, with serif fallbacks. Heading sizes use `clamp()`. The layout uses fluid page gutters, generous whitespace and asymmetrical image/copy compositions.

The hero gives the supplied product reveal image first paint priority and keeps its jar label unobstructed. The six story scenes alternate cream, forest and brown backgrounds. Ingredients use a large source image and a short list instead of a repeated card grid. At widths below 600 px, the shop image and purchase controls stack to give the label, size choices and cart actions more space.

## Motion

- Native browser scrolling remains in control; there is no scroll hijacking.
- ScrollTrigger adds one-time, short section reveals and is cleaned up with the component lifecycle.
- The six scenes use an intersection-based chapter counter and load/play only the active desktop video. The sharp still image remains visible as the poster and fallback.
- Mobile and `prefers-reduced-motion` use the still-image path without video playback or GSAP reveals.
- The cart drawer traps Tab within the dialog, closes on Escape and returns focus to the control that opened it.

## Responsive decisions

The layout is checked at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 and 360×800. Navigation changes to a labelled mobile menu; touch controls remain visible, and the storytelling images retain natural proportions with `object-fit: cover`.
