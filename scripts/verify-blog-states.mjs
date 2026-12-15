import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Builds the site with fixture articles (tests/fixtures/blog-*), independent
 * of the real ones, and checks every blog state: page, links, robots, sitemap.
 * This is what keeps approving or withdrawing an article from breaking the
 * site. Each build has its own outDir and cacheDir (as in
 * verify-courses-page.mjs).
 */
const require = createRequire(import.meta.url);
const astroCli = path.join(
  path.dirname(require.resolve("astro/package.json")),
  "bin",
  "astro.mjs",
);
const SITE = "https://carmendanza.es";
const PUBLIC = {
  PUBLIC_HIDE_PREVIEW_NOTES: "true",
  PUBLIC_REVIEW_NOINDEX: "false",
};
const PRIVATE = {
  PUBLIC_HIDE_PREVIEW_NOTES: "true",
  PUBLIC_REVIEW_NOINDEX: "true",
};

/** `indexed` and `noindex` list every blog route the build must contain. */
const CASES = [
  {
    name: "public, only a draft",
    fixture: "blog-draft",
    env: PUBLIC,
    indexed: [],
    noindex: [],
    absent: ["/blog/", "/blog/borrador/"],
  },
  {
    name: "public, only an article in review",
    fixture: "blog-review",
    env: PUBLIC,
    indexed: [],
    noindex: [],
    absent: ["/blog/", "/blog/en-revision/"],
  },
  {
    name: "public, one approved and one in review",
    fixture: "blog-mixed",
    env: PUBLIC,
    indexed: ["/blog/", "/blog/aprobado/"],
    noindex: [],
    absent: ["/blog/en-revision/"],
  },
  {
    name: "private review, only an article in review",
    fixture: "blog-review",
    env: PRIVATE,
    indexed: [],
    noindex: ["/blog/", "/blog/en-revision/"],
    absent: [],
  },
];

const problems = [];

for (const { name, fixture, env, indexed, noindex, absent } of CASES) {
  const work = await mkdtemp(path.join(tmpdir(), `carmen-${fixture}-`));
  try {
    const outDir = path.join(work, "dist");
    const build = spawnSync(
      process.execPath,
      [astroCli, "build", "--outDir", outDir],
      {
        env: {
          ...process.env,
          ...env,
          CARMEN_BLOG_DIR: `./tests/fixtures/${fixture}`,
          CARMEN_CACHE_DIR: path.join(work, "cache"),
        },
        stdio: ["ignore", "ignore", "inherit"],
      },
    );
    if (build.status !== 0) throw new Error(`build failed: ${name}`);

    const read = (file) =>
      readFile(path.join(outDir, file), "utf8").catch(() => null);
    const check = (ok, message) => ok || problems.push(`${name}: ${message}`);
    const sitemap = (await read("sitemap.xml")) ?? "";
    const blogUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((match) => match[1])
      .filter((url) => url.startsWith(`${SITE}/blog/`));
    check(
      blogUrls.join() === indexed.map((route) => `${SITE}${route}`).join(),
      `sitemap lists [${blogUrls.join(", ")}]`,
    );

    for (const route of [...indexed, ...noindex]) {
      const html = await read(`${route}index.html`);
      check(html, `${route} is missing`);
      if (!html) continue;
      const isNoindex = html.includes('<meta name="robots" content="noindex">');
      check(
        isNoindex === noindex.includes(route),
        `${route} ${isNoindex ? "is" : "is not"} noindex`,
      );
    }
    for (const route of absent)
      check(!(await read(`${route}index.html`)), `${route} was built`);

    // Header bar, mobile menu and footer link the blog only when it exists.
    const home = await read("index.html");
    const links = home.split('href="/blog/"').length - 1;
    const expected = absent.includes("/blog/") ? 0 : 3;
    check(links === expected, `${links} blog links, expected ${expected}`);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

if (problems.length > 0) {
  console.error("Blog states check FAILED:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`Blog states verified: ${CASES.length} builds.`);
