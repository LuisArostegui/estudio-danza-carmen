import { expect, test, type Page } from "@playwright/test";
import { ADULTOS_PATH, INDEXED_BLOG_PATHS, VERIFIED_PAGES } from "./helpers";

const SITE = "https://carmendanza.es";

const meta = (page: Page, name: string) =>
  page
    .locator(`meta[property="${name}"], meta[name="${name}"]`)
    .getAttribute("content");

const structuredData = async (page: Page) =>
  (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).map((text) => JSON.parse(text));

for (const { slug, path } of VERIFIED_PAGES) {
  test(`${slug} can be shared and indexed`, async ({ page, request }) => {
    await page.goto(`${path}?utm_source=prueba`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${SITE}${path}`,
    );
    expect(await meta(page, "og:url")).toBe(`${SITE}${path}`);
    expect(await meta(page, "og:title")).toBe(await page.title());
    expect(await meta(page, "og:description")).toBe(
      await meta(page, "description"),
    );
    expect(await meta(page, "og:locale")).toBe("es_ES");
    expect(await meta(page, "twitter:card")).toBe("summary_large_image");
    expect(await meta(page, "og:image:alt")).toBeTruthy();

    // The sharing image is absolute, exists, and is light enough for WhatsApp.
    const image = await meta(page, "og:image");
    expect(image).toMatch(new RegExp(`^${SITE}/_astro/.+\\.jpe?g$`));
    const file = await request.get(new URL(image!).pathname);
    expect(file.headers()["content-type"]).toContain("image/jpeg");
    expect((await file.body()).length).toBeLessThan(300_000);
    const size = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, new URL(image!).pathname);
    expect(size).toEqual([1200, 630]);
  });
}

test("pages in review and the 404 page have no canonical", async ({ page }) => {
  for (const path of ["/cursos/", "/404.html"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  }
});

test("Inicio and Contacto describe the business", async ({ page }) => {
  for (const path of ["/", "/contacto/"]) {
    await page.goto(path);
    const business = (await structuredData(page)).filter(
      (item) => item["@type"] === "LocalBusiness",
    );
    expect(business).toHaveLength(1);
    expect(business[0].address.postalCode).toBe("18002");
  }
});

test("a class page publishes its breadcrumbs", async ({ page }) => {
  await page.goto(ADULTOS_PATH);
  const crumbs = (await structuredData(page)).find(
    (item) => item["@type"] === "BreadcrumbList",
  );
  expect(
    crumbs.itemListElement.map((item: { name: string }) => item.name),
  ).toEqual(["Inicio", "Clases de ballet", "Ballet para adultos"]);
});

test("sitemap lists exactly the indexable pages", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(urls).toEqual(
    [...VERIFIED_PAGES.map(({ path }) => path), ...INDEXED_BLOG_PATHS]
      .map((path) => `${SITE}${path}`)
      .sort(),
  );
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test("the tab icon exists", async ({ page, request }) => {
  await page.goto("/");
  for (const rel of ["icon", "apple-touch-icon"]) {
    const href = await page.locator(`link[rel="${rel}"]`).getAttribute("href");
    const type = (await request.get(href!)).headers()["content-type"];
    expect(type).toContain("image/");
  }
});
