# Testing and Quality Gates

This project uses a proportionate quality gate for the current Astro and Sanity foundation. The goal is to catch broken project-owned behaviour before review without pretending that automated checks replace manual design, content, accessibility, or launch validation.

## Local Gate

Run the same command before opening or updating a pull request:

```bash
pnpm validate
```

The command currently runs:

- project tooling configuration checks;
- Astro and TypeScript checks;
- repository formatting checks for the configured source file set;
- Sanity Studio build;
- published Sanity content contract checks when Sanity environment variables are configured;
- media policy checks;
- production Astro build;
- shared site-shell smoke checks; and
- Home page smoke checks (Elena's copy read from the content file);
- Linkinator internal-link smoke checks over `dist`; and
- Playwright browser checks at 390 and 1440 px for the preview flow (see below).

The content check does not require committed secrets. Without `PUBLIC_SANITY_PROJECT_ID`, it skips live Sanity validation for that environment. Local development can use `.env` to validate real published content.

## CI

GitHub Actions runs `CI / quality` for pull requests into `main` and pushes to `main`.

The workflow uses `.nvmrc` for Node, pnpm `11.21.0`, a frozen lockfile install, installs Chromium for Playwright, and then runs `pnpm validate`. This keeps CI aligned with the local gate instead of maintaining a second list of commands.

After the first successful workflow run on GitHub, protect `main` by requiring the `CI / quality` check in the repository ruleset or branch-protection settings. That protection is a GitHub repository setting, not a committed file.

## Browser And Link Smoke Checks

Run the generated-site link smoke check directly with:

```bash
pnpm test:site
```

Run the browser smoke checks directly with:

```bash
pnpm test:e2e
```

`pnpm test:e2e` builds the Astro site and runs Playwright against Vite preview of `dist`, following the same static-output pattern used by the portfolio project.

Playwright runs two projects by default: `mobile-390` (390x844, touch) and `desktop-1440` (1440x900). The suite lives in `tests/e2e/`:

- `cross-engine.spec.ts` (#32, preliminary #33 reflow checks): no horizontal scroll on eight representative routes at 320x640 and 720x450 (a reflow check at the CSS width of a 1440 px window at 200 %; only the viewport changes and each project keeps its device scale, so real 200 % zoom stays manual), mobile menu and chevron usable at both sizes, the error summary focused and on screen after an empty submit, Inicio → menu → landing → ficha → Contacto with touch or hover, direct ficha URLs, every Inicio show tile resolving to an id on `/espectaculos/`, `/sobre-nosotros/#profesorado` and `#instalaciones` landing below the sticky header, and the Cursos and Horarios empty or example states.

### Extra engines (opt-in)

```bash
pnpm exec playwright install firefox webkit
pnpm test:e2e:engines
```

`PLAYWRIGHT_ENGINES=firefox,webkit` adds `firefox-390`, `firefox-1440`, `webkit-390` (touch, mobile), `webkit-768` (touch, tablet) and `webkit-1440`. They run the representative journeys only (`cross-engine`, `preview-flow`, `sobre-nosotros`, `espectaculos`, `support-pages`, `horarios`), not the whole suite. CI stays on Chromium. The Firefox projects get temporary `MOZ_APP_DATA` and `MOZ_LOCAL_APP_DATA` folders (unless already set) so Playwright's Firefox can create its profile on macOS. WebKit is Playwright's WebKit build, not Safari; like Safari's default, it skips links on Tab, so keyboard tests press Option+Tab there (`tabKey` in `helpers.ts`). Set `PLAYWRIGHT_PORT` when port 4321 is taken by the dev server.

- `home.spec.ts`: landmarks, Elena's literal hero copy (read from `src/content/home/inicio.md`), the six header entries, footer contact links, mobile menu, `?cms=keys` flag, axe.
- `preview-flow.spec.ts`: the Inicio -> Clases de ballet -> Ballet para adultos -> contacto journey, header dropdown (desktop hover/focus/Escape, mobile chevron and 44px targets), focus outlines, internal links returning 200, no horizontal overflow, image rendering, show gallery hover/focus/touch/reduced motion, carousel, enquiry form validation and test mode (no network POST), axe on each verified page, and the pending-page guard.
- `home-hero.spec.ts`: Home hero carousel (prev/next/ArrowLeft/ArrowRight change the one non-aria-hidden slide, no dots, fixed H1, only first image eager), the always-visible 44px `hero-pause` icon button (first control, reachable by Tab), 6s autoplay with the Playwright clock that stops after pausing from the keyboard, hover pause, `prefers-reduced-motion` (no autoplay, `Reanudar fotos`, no copy animation), mobile fold (CTAs above 844px, clear of the arrows, arrows >= 44px), desktop hero height, the `?titulo=serif` headline variant (computed fonts, axe), and the two-column ballet landing cards at 360px. It also writes `home-slide{1..4}-*-fold.png` and `home-serif-*-fold.png`.
- `home-sections.spec.ts`: testimonials (single placeholder slide with no controls while every review is pending; carousel navigation and inert slides are tested but skipped until two real reviews exist; never autoplays), gift button target, Instagram link attributes, click-to-load map (no `openstreetmap.org` request until "Ver mapa", then the titled iframe, on Home and `/contacto/`), scroll reveal (with and without reduced motion), `?paleta=escenario` (attribute, dark block background, axe). Writes `home-full-{default,escenario}-*.png` and `contacto-map-open-desktop-1440.png`.
- `seo.spec.ts`: canonical, sharing data and image (1200×630 JPEG under 300 KB), structured data, sitemap, robots and icons.
- `pnpm check:blog` (part of `validate`) builds fixture articles from `tests/fixtures/blog-*` in every state and checks pages, links, `noindex` and sitemap. The other blog checks read each article's real status, so approving one needs no test edit.
- `blog.spec.ts`: footer link, blog index, article template, related classes and `noindex` while in review.
- `horarios.spec.ts`: `/horarios/` shows the school's confirmed timetable (all 21 rows, in the table and in the phone list), indexing and banner match the data state, filter tabs (`aria-pressed`, hidden sessions, "Todas" restores), session links return 200, no overflow at 390px, axe, screenshots. With a confirmed timetable the page is also in `VERIFIED_PAGES` and `VERIFIED_ROUTES`; with `isExample: true` it leaves both (`scripts/schedule-state.mjs`).
- Screenshots (above the fold and full page, both widths) are written to `test-results/preview-shots/`, which is gitignored.

The axe result is an automated signal only; it is not a WCAG conformance claim.

## Unit tests

`pnpm test:unit` runs the unit tests with Node's built-in `node:test` runner. No npm test dependency is used, and the tests make no network calls.

- `tests/unit/contact-validation.test.mjs` covers the pure contact field rules in `src/lib/contact-validation.js`.
- `tests/unit/review-build.test.mjs` covers the private review build helpers: the separate `dist-review` output used by `env.review`, the `_headers` noindex file, and the photo pruning step and the artifact check (missing directory or required pages, noindex rule outside `/*`, indexable pages, missing or live form, visible review notes, photos without review permission, including partial approval) and the per-photo approval helpers in `src/lib/review-photos.js`.
- `tests/unit/contact-handler.test.mjs` runs the `/api/contact` Worker handler in `src/worker/contact.js` with an injected fake `fetch` (Turnstile Siteverify and Resend) and a fake log.

`pnpm validate` runs `pnpm test:unit` after the format check.

## Private Review Build

`pnpm build:review` builds the site for the private review Worker into `dist-review/` (never `dist/`): preview notes hidden, photos not listed in `src/assets/fotos/review-approved.json` replaced by «Foto pendiente» gaps and their unreferenced originals removed (`scripts/prune-review-photos.mjs`), `noindex` on every page, `dist-review/_headers` with `X-Robots-Tag: noindex, nofollow`, and an artifact check. `pnpm deploy:review` repeats the check on `dist-review/` before `wrangler deploy --env review`. Serve it locally with `pnpm dlx wrangler@4.164.0 dev --env review`. See [private-review-preview.md](private-review-preview.md). The latest manual and laboratory QA evidence is in [preview-qa-2026-11-19.md](preview-qa-2026-11-19.md).

## Verified vs Pending Pages

Four routes are always verified, plus `/horarios/` while its timetable is confirmed: `/`, `/clases-de-ballet-granada/`, `/clases-de-ballet-granada/ballet-para-adultos/` and `/contacto/` (`VERIFIED_ROUTES` in `scripts/verify-generated-site-links.mjs`, `VERIFIED_PAGES` in `tests/e2e/helpers.ts`).

Every other generated page (18 pending activity fichas, `/salud-corporal/`, `/otras-disciplinas/`, `/sobre-nosotros/`, `/espectaculos/`, `/examenes-rad/`, `/cursos/`, the legal stubs) renders `<body data-page-status="pending">` with `noindex`. `pnpm test:site` crawls everything with Linkinator (no route is skipped), then prints a `COMPLETE` and a `PENDING (not verified)` list and fails if a verified route is pending or missing, or if a pending page lacks `noindex`. Pending pages are only checked for being reachable and non-indexable, never counted as verified content. The enquiry form is in test mode (empty `formEndpoint`): valid submissions send nothing.

## Dependency Updates

Dependabot checks npm and pnpm workspace dependencies weekly on Monday. Minor and patch updates are grouped as routine updates, and the repository keeps at most two open dependency update pull requests at a time.

Every dependency PR still needs normal review:

- read changelogs for framework, Sanity, Astro, build, and type tooling updates;
- verify that `pnpm validate` passes;
- avoid merging major updates just because they are automated; and
- handle security updates promptly while still checking compatibility.

## Boundaries

These checks do not provide coverage of pending pages, visual regression testing, WCAG conformance, production deployment validation, or real form-delivery validation.

CD-42 owns expansion of route, link, and browser smoke checks as additional pages become real. CD-32, CD-33, CD-34, and CD-37 remain responsible for responsive QA, accessibility audit, performance/SEO verification, and production launch validation.
