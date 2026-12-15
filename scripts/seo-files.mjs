// Writes sitemap.xml and robots.txt from the built HTML, so they can never
// disagree with the pages: a page is listed only when it declares a canonical
// URL and is not noindex. Runs after every build (see astro.config.mjs).

import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @param {string} outDir
 * @param {string} siteUrl
 * @returns {Promise<string[]>} listed URLs
 */
export async function writeSeoFiles(outDir, siteUrl) {
  const entries = await readdir(outDir, {
    withFileTypes: true,
    recursive: true,
  });
  const pages = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
    const html = await readFile(join(entry.parentPath, entry.name), "utf8");
    const head = html.split("</head>")[0];
    const url = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (!url || /<meta name="robots" content="noindex/.test(head)) continue;
    const lastmod = head.match(
      /<meta property="article:modified_time" content="([^"]+)"/,
    )?.[1];
    pages.push({ url, lastmod });
  }
  pages.sort((a, b) => (a.url < b.url ? -1 : 1));

  const robots = ["User-agent: *", "Allow: /"];
  if (pages.length > 0) {
    robots.push("", `Sitemap: ${new URL("/sitemap.xml", siteUrl).href}`);
    const urls = pages.map(
      ({ url, lastmod }) =>
        `  <url><loc>${url}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
    );
    await writeFile(
      join(outDir, "sitemap.xml"),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    );
  }
  await writeFile(join(outDir, "robots.txt"), `${robots.join("\n")}\n`);
  return pages.map(({ url }) => url);
}

/** Astro integration. @param {string} siteUrl */
export function seoFiles(siteUrl) {
  return {
    name: "carmen-seo-files",
    hooks: {
      /** @param {{ dir: URL, logger: { info(message: string): void } }} options */
      "astro:build:done": async ({ dir, logger }) => {
        const urls = await writeSeoFiles(fileURLToPath(dir), siteUrl);
        logger.info(`${urls.length} page(s) in sitemap.xml`);
      },
    },
  };
}
