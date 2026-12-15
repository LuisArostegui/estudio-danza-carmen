# SEO base and blog: design

Approved by Luis on 2026-12-15 ("Nosotros, adelante"). Covers the technical part of #29 and the page template for #44.

## Intent

Links to the site should show a photo and a description when shared, search engines should find every approved page, and the school should have a blog whose articles answer real questions and lead to a class.

## Approaches

1. **Articles in the repository (chosen).** One Markdown file per article, like every other text. Simple; Elena depends on Luis to publish.
2. **Articles in Sanity.** Elena publishes alone, but the CMS must be connected and maintained. The template can be kept if this is adopted later.

## Decisions

- Canonical host: `https://carmendanza.es`. The current site already redirects `www` there and declares it as canonical.
- Only `complete` pages get a canonical URL and appear in `sitemap.xml`. The sitemap is made from the built HTML, so it cannot disagree with `noindex`.
- Every page gets Open Graph data. Image: its own photo, or `escenario-tutus-rosas.jpg`. Output is a 1200×630 JPEG under 300 KB (WhatsApp).
- Structured data: `LocalBusiness` on Inicio and Contacto, `BreadcrumbList` wherever there are breadcrumbs, `BlogPosting` on articles. No review or rating markup (Google does not allow it for a business's own reviews) and no `FAQPage` (Google removed that result in May 2026). Opening hours, email and coordinates stay out until confirmed.
- Blog routes: `/blog/` and `/blog/[slug]/`. The link goes in the footer and in the "Otras páginas" bar and mobile list (#83); Elena's six main menu entries do not change.
- Article status: `draft` is never built. `review` is built in local and private review builds, always `noindex`, and left out of the public build. `complete` is public.
- The build fails when a `review` or `complete` article lacks a description, photo, short answer or existing related class, or has an H1 in its body.
- `/blog/` and its links (bar, mobile menu, footer) do not exist while there are no visible articles.
- Byline: the school, until a named author approves the article.

## Non-goals

Comments, RSS, tag pages, pagination, search volumes, opening pages that Elena has not approved, deployment.

## Anti-goals

Bulk articles written to rank, or facts the dossier does not support.
