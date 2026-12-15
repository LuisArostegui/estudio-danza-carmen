/**
 * Structured data (schema.org) built only from facts shown on the site.
 * Opening hours, email, coordinates, prices and ratings are left out on
 * purpose: see docs/seo-metadata-matrix.md.
 */
type JsonLd = Record<string, unknown>;

const CONTEXT = "https://schema.org";

/** JSON for a <script> block; `<` is escaped so text cannot end the block. */
export function jsonLd(data: JsonLd): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

/** "Calle X, 10 · 18002 Granada" → schema.org PostalAddress. */
export function parseAddress(line: string): JsonLd {
  const match = line.match(/^(.+?)\s*·\s*(\d{5})\s+(.+)$/);
  if (!match)
    throw new Error(
      `School address must read "calle, número · CP ciudad": ${line}`,
    );
  return {
    "@type": "PostalAddress",
    streetAddress: match[1],
    postalCode: match[2],
    addressLocality: match[3],
    addressCountry: "ES",
  };
}

export function localBusiness(
  school: { name: string; addressLine: string; phoneHref: string },
  siteUrl: string,
  image: string,
): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "LocalBusiness",
    "@id": new URL("/#escuela", siteUrl).href,
    name: school.name,
    url: new URL("/", siteUrl).href,
    image,
    telephone: school.phoneHref.replace(/^tel:/, ""),
    address: parseAddress(school.addressLine),
  };
}

export function breadcrumbList(
  items: { label: string; href?: string }[],
  siteUrl: string,
): JsonLd & { itemListElement: JsonLd[] } {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ label, href }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: label,
      ...(href ? { item: new URL(href, siteUrl).href } : {}),
    })),
  };
}

export function blogPosting(input: {
  title: string;
  description: string;
  url: string;
  image: string;
  publishedAt: string;
  updatedAt?: string;
  author?: string;
  schoolName: string;
  siteUrl: string;
}): JsonLd {
  const aboutUrl = new URL("/sobre-nosotros/", input.siteUrl).href;
  const school = {
    "@type": "Organization",
    name: input.schoolName,
    url: aboutUrl,
  };
  return {
    "@context": CONTEXT,
    "@type": "BlogPosting",
    headline: input.title,
    description: input.description,
    image: [input.image],
    datePublished: input.publishedAt,
    dateModified: input.updatedAt ?? input.publishedAt,
    author: input.author
      ? { "@type": "Person", name: input.author, url: aboutUrl }
      : school,
    publisher: school,
    mainEntityOfPage: input.url,
    inLanguage: "es",
  };
}
