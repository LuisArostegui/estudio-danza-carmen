# Motion and interaction audit: Arabesque vs Carmen (2026-12-14)

Source: live `https://arabesque.qodeinteractive.com/` at 1440 × 900 in the built-in browser,
read with `getComputedStyle`, the page's CSSOM and the theme's `modules.min.css`.
Compared against `main` at `c67eebc`. Arabesque is a visual reference only: rebuild in
Astro/CSS, never ship its JS, CSS, photos or logos (see `AGENTS.md`).

Earlier observations at 800 × 600 live in the Obsidian note
`Wiki/Arabesque en vivo - estilos, color y movimiento.md`; this audit adds the desktop
values and the hover/load mechanics that were missing.

## 1. Gap table

| #   | Area                        | Arabesque (observed)                                                                                                                              | Carmen today                                                                          | Gap                                                                                       |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | Text selection              | `::selection { background:#fdd8d6; color:#fff }`                                                                                                  | `global.css:259` uses `--color-brand-secondary` `#e7c98e` (gold) + `#251c1f`          | Ours is off-palette (legacy gold token). Arabesque's white-on-pink is ~1.4:1, unreadable. |
| 2   | Hero load                   | Each layer rises from `y:50px`, opacity 0→1, 800 ms, staggered 130 / 220 / 300 / 410 ms                                                           | `HomeHero.astro:503` rises 14 px, 420 ms, 70 ms steps                                 | Ours is short and small; reads as a flicker, not an entrance. No photo motion.            |
| 3   | Image hover: "moving image" | Image inside `overflow:hidden`, `translate3d(6%,0,0)` in 300 ms `cubic-bezier(.27,.76,.72,.9)` (7 uses on home)                                   | Not used                                                                              | Missing signature effect.                                                                 |
| 4   | Image hover: portfolio      | "Slide from image bottom": white panel `::after` rises from the bottom, text wrapper `translateY(16%)→0` 300 ms, text opacity 0→1 over 1.12 s     | `ShowGallery.astro:106` scale 1.04 in 600 ms ease-out + flat 40 % overlay fade 200 ms | Ours is a generic zoom + fade with a different curve.                                     |
| 5   | Image hover: classes        | Theme zoom 1.03–1.04 in 300 ms with the image curve; grayscale variant exists but is **not used** on the home                                     | `HomeClasses.astro:156` grayscale→colour 200 ms + scale 1.04 in 400 ms ease-out       | B/W→colour is ours, fine; timing and curve differ from the rest of the site.              |
| 6   | Pink box behind photo       | `box-behind`: pink block shifts `translate3d(20px,-20px,0)` on hover, 300 ms image curve                                                          | `HomeRad.astro:57` static 2 px pink border                                            | Ours is a thin outline, not a solid block, and does not move.                             |
| 7   | Underline links             | `.mkdf-btn-underline`: line retracts to the right (`scaleX 1→0`, origin left) then redraws from the left (`::before`, origin right, 300 ms delay) | `.text-link` uses `text-decoration` + colour to `--color-pink-ink`                    | Missing the "draw" effect.                                                                |
| 8   | Desktop menu                | 1 px underline grows from centre, `scaleX(0→1)` 300 ms ease-out; active item keeps it                                                             | Colour change only (`global.css:710`)                                                 | Missing.                                                                                  |
| 9   | Buttons                     | Outline 12 px / 3 px tracking, padding `12px 48px`; solid pink `#fdd8d6`, hover `#ffd0ce`; transitions 200 ms                                     | Same colours, 300 ms, 0.16em tracking                                                 | Close. Only timing differs.                                                               |
| 10  | Sticky header               | Hidden header; a 70 px sticky bar slides in on **scroll up** (`translateY(-100%)→0`, 600 ms `cubic-bezier(.77,0,.175,1)`)                         | Always-visible 56 px sticky (`global.css:542`)                                        | Ours takes space while reading; no slide.                                                 |
| 11  | Scroll reveal               | `element-from-bottom`: `translate(0,30%)`, 550 ms ease; fade variant 800 ms                                                                       | `[data-reveal]` 16 px, 600 ms ease-out, threshold 0.15 (`global.css:1020`)            | Close. No stagger inside grids.                                                           |
| 12  | Parallax                    | Two full-bleed rows with `background-attachment: fixed` (counters, video band)                                                                    | None                                                                                  | Missing depth on dark bands.                                                              |
| 13  | Counters                    | Scriptina 90 px, count up on entry                                                                                                                | None                                                                                  | Only with confirmed figures (`Needs owner confirmation`).                                 |
| 14  | Back to top                 | Fixed double arrow; hover swaps arrows up (150 ms) and lifts the SVG 8 px                                                                         | None                                                                                  | Optional.                                                                                 |
| 15  | Page transitions            | Theme has a white smooth-transition loader with a pink pulse; **disabled** on the demo                                                            | Hard navigation                                                                       | Opportunity, not parity.                                                                  |
| 16  | Link colour                 | All links `#000`, colour-only transition 200 ms                                                                                                   | `a` defaults to `--color-brand-accent` `#2f6f73` (teal, legacy)                       | Off-palette wherever a bare `<a>` appears.                                                |
| 17  | Caret                       | `#6c6c6c`                                                                                                                                         | Browser default                                                                       | Minor.                                                                                    |

Curves and durations to keep as the single system (already partly in `global.css:117-122`):
`--motion-ease-image: cubic-bezier(.27,.76,.72,.9)`, 200 ms (colour), 300 ms (transform),
and add `--motion-ease-header: cubic-bezier(.77,0,.175,1)` for the header slide.

## 2. Proposals (parity first, then "nicer than Arabesque")

All of these are CSS-first, keep `:focus-visible` parity with `:hover`, show the final
state on touch (`@media (hover:none)`) and switch off under `prefers-reduced-motion`.

### Parity fixes (small, low risk)

1. **Selection**: `::selection { background: var(--color-pink); color: var(--color-ink); }`.
   Keeps Arabesque's pink but readable (black on `#fdd8d6` ≈ 15:1). Works with the
   `escenario` palette because it uses tokens. Same for `caret-color: var(--color-ink)`
   and `accent-color: var(--color-ink)` on form controls.
2. **Link colour**: default `a` to `currentcolor`/ink; drop the teal legacy token from body links.
3. **Unify image timing**: gallery 600 ms ease-out and classes 400 ms ease-out → 300 ms
   `--motion-ease-image`, zoom `--motion-image-zoom` (1.03–1.04).
4. **Underline draw** for `.text-link` and desktop nav: pseudo-element line with
   `transform: scaleX()`; nav grows from centre, text-link retracts right and redraws left
   (Arabesque's two-line trick).
5. **Header hide/show on scroll**: small inline script toggles a class on scroll
   direction; `translateY(-100%)` with the header curve, 600 ms. Never hide while focus or
   an open submenu is inside the header.

### Upgrades ("cosas más chulas")

6. **Colour wipe instead of a flat B/W→colour fade** (class cards, Instagram strip): keep
   the colour image; put a `::after` layer with `backdrop-filter: grayscale(1)` on top and
   animate its `clip-path: inset(0 0 0 0)` → `inset(0 0 100% 0)` in 500 ms with the image
   curve. Colour "rises" through the photo like a curtain. Combine with the 6 % pan (item 3
   of the table) for the Arabesque feel. Fallback where `backdrop-filter` is missing: today's fade.
7. **Hero entrance worth the name**: copy rises 40 px over 800 ms with the image curve,
   staggered 130 / 220 / 300 / 410 ms like Arabesque; the photo starts at `scale(1.06)` and
   settles to 1 over 1.6 s (one time, not looping); the section rule draws last.
8. **Moving pink block** behind the RAD and story photos: solid `--color-pink` block
   offset 20 px that slides to `translate(20px,-20px)` on hover, replacing the thin border.
9. **Gallery caption as a panel**: tile hover raises a white (or 40 % dark) panel from the
   bottom, then the production name fades in later (300 ms panel, ~700 ms text) — Arabesque's
   "slide from image bottom", readable and always visible on touch.
10. **Scroll-driven parallax** on dark bands (Por qué elegirnos, Regala danza): background
    image `translateY(-6% → 6%)` with `animation-timeline: view()`; no JS, static when
    unsupported or with reduced motion. Avoid `background-attachment: fixed` (janky on iOS).
11. **Staggered reveal** inside grids: reuse `data-reveal-delay` (already capped at 300 ms)
    as 0 / 80 / 160 / 240 ms per card.
12. **Cross-page fade** with the View Transitions API (`@view-transition { navigation: auto; }`
    plus a named transition on the page title). CSS only, progressive, no loader screen.
13. **Back-to-top** button (optional): appears after one viewport, arrow lifts 8 px on hover.

Out of scope unless Elena confirms figures: counters (item 13 of the table).

## 3. Suggested order

1 + 2 + 3 (one small PR, tokens only) → 4 + 5 (navigation feel) → 6 + 7 + 8 + 9 (image
motion, needs screenshots at 390 and 1440 px and a reduced-motion check) → 10–13.
Each step: narrow Playwright test first, then `pnpm validate`.

## 4. Status (2026-12-14, branch `feat/motion-parity-tokens`)

Applied: items 1–12 of section 2 and the back-to-top link (13).

- Item 10 runs on the home hero photo, not on the dark bands: those bands have no
  background photo, so there is nothing to move.
- The show gallery panel (item 9) only shows once a production has an authorised
  photo; today every tile is a gap that keeps its name visible.
- Tests: `tests/e2e/motion-{parity,navigation,images,extras}.spec.ts`.
- Not checked: Safari, real phones, VoiceOver.
