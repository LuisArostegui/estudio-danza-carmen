import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import {
  blogPosting,
  breadcrumbList,
  jsonLd,
  localBusiness,
  parseAddress,
} from "../../src/lib/seo.ts";
import { writeSeoFiles } from "../../scripts/seo-files.mjs";

const SITE = "https://carmendanza.es";

async function fakeDist(pages) {
  const dir = await mkdtemp(join(tmpdir(), "carmen-seo-"));
  for (const [path, html] of Object.entries(pages)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), html);
  }
  return dir;
}

describe("structured data", () => {
  test("text with a closing script tag cannot end the block", () => {
    const out = jsonLd({ name: "</script><b>" });
    assert.ok(!out.includes("<"));
    assert.equal(JSON.parse(out).name, "</script><b>");
  });

  test("splits the school address line", () => {
    assert.deepEqual(
      parseAddress("Calle Casillas de Prats, 10 · 18002 Granada"),
      {
        "@type": "PostalAddress",
        streetAddress: "Calle Casillas de Prats, 10",
        postalCode: "18002",
        addressLocality: "Granada",
        addressCountry: "ES",
      },
    );
    assert.throws(() => parseAddress("Granada"), /address/i);
  });

  test("business data holds confirmed facts only", () => {
    const data = localBusiness(
      {
        name: "Estudio de Danza Carmen",
        addressLine: "Calle Casillas de Prats, 10 · 18002 Granada",
        phoneHref: "tel:+34958961504",
      },
      SITE,
      `${SITE}/foto.jpg`,
    );
    assert.equal(data.telephone, "+34958961504");
    assert.equal(data.url, `${SITE}/`);
    for (const key of [
      "aggregateRating",
      "review",
      "openingHours",
      "email",
      "geo",
      "priceRange",
    ])
      assert.ok(!(key in data), key);
  });

  test("breadcrumbs use absolute URLs and omit the current page's", () => {
    const { itemListElement } = breadcrumbList(
      [{ label: "Inicio", href: "/" }, { label: "Blog" }],
      SITE,
    );
    assert.deepEqual(itemListElement, [
      { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Blog" },
    ]);
  });

  test("an article without a named author is signed by the school", () => {
    const base = {
      title: "T",
      description: "D",
      url: `${SITE}/blog/t/`,
      image: `${SITE}/t.jpg`,
      publishedAt: "2026-12-15",
      schoolName: "Estudio de Danza Carmen",
      siteUrl: SITE,
    };
    const school = blogPosting(base);
    assert.equal(school.author["@type"], "Organization");
    assert.equal(school.dateModified, "2026-12-15");
    const named = blogPosting({
      ...base,
      author: "Carmen Sánchez",
      updatedAt: "2026-12-20",
    });
    assert.deepEqual(
      [named.author["@type"], named.author.name, named.dateModified],
      ["Person", "Carmen Sánchez", "2026-12-20"],
    );
  });
});

describe("sitemap and robots", () => {
  const page = (url, extra = "") =>
    `<head><link rel="canonical" href="${url}">${extra}</head>`;

  test("list only pages with a canonical and no noindex", async () => {
    const dir = await fakeDist({
      "index.html": page(`${SITE}/`),
      "blog/a/index.html": page(
        `${SITE}/blog/a/`,
        '<meta property="article:modified_time" content="2026-12-20">',
      ),
      "cursos/index.html": page(
        `${SITE}/cursos/`,
        '<meta name="robots" content="noindex">',
      ),
      "404.html": "<head></head>",
    });
    assert.deepEqual(await writeSeoFiles(dir, SITE), [
      `${SITE}/`,
      `${SITE}/blog/a/`,
    ]);
    const xml = await readFile(join(dir, "sitemap.xml"), "utf8");
    assert.ok(!xml.includes("cursos"));
    assert.match(
      xml,
      /<loc>https:\/\/carmendanza\.es\/blog\/a\/<\/loc><lastmod>2026-12-20<\/lastmod>/,
    );
    assert.match(
      await readFile(join(dir, "robots.txt"), "utf8"),
      /Sitemap: https:\/\/carmendanza\.es\/sitemap\.xml/,
    );
  });

  test("a build with nothing to index has no sitemap", async () => {
    const dir = await fakeDist({ "index.html": "<head></head>" });
    assert.deepEqual(await writeSeoFiles(dir, SITE), []);
    await assert.rejects(readFile(join(dir, "sitemap.xml")));
    assert.ok(
      !(await readFile(join(dir, "robots.txt"), "utf8")).includes("Sitemap"),
    );
  });
});
