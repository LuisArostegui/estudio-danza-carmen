import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  BLOG_ARTICLES,
  INDEXED_BLOG_PATHS,
  waitForRevealsSettled,
} from "./helpers";

const ARTICLE = "/blog/a-que-edad-empezar-ballet/";
const isIndexed = (path: string) => INDEXED_BLOG_PATHS.includes(path);

test.skip(
  !BLOG_ARTICLES.some(({ path }) => path === ARTICLE),
  "the sample article is a draft",
);

test("the footer leads to the blog and to its article", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Blog" })
    .click();
  await expect(page).toHaveURL(/\/blog\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page
    .getByTestId("article-card")
    .and(page.locator(`[href="${ARTICLE}"]`))
    .click();
  await expect(page).toHaveURL(new RegExp(`${ARTICLE}$`));
});

test("an article answers, links to its classes and offers contact", async ({
  page,
}) => {
  await page.goto(ARTICLE);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByTestId("article-answer")).toBeVisible();
  await expect(page.getByTestId("article-date")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}$/,
  );
  await expect(
    page.getByTestId("article-classes").getByTestId("activity-card"),
  ).not.toHaveCount(0);
  await page.getByTestId("article-cta").click();
  await expect(page).toHaveURL(/\/contacto\/\?actividad=diverballet$/);
});

test("the index jumps to every section", async ({ page }) => {
  await page.goto(ARTICLE);
  const links = page.getByTestId("article-toc").getByRole("link");
  expect(await links.count()).toBeGreaterThanOrEqual(4);
  for (const href of await links.evaluateAll((all) =>
    all.map((a) => a.getAttribute("href")!),
  ))
    await expect(page.locator(`[id="${href.slice(1)}"]`)).toHaveCount(1);
});

test("an article has BlogPosting data and is noindex until approved", async ({
  page,
}) => {
  await page.goto(ARTICLE);
  const data = (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).map((text) => JSON.parse(text));
  const post = data.find((item) => item["@type"] === "BlogPosting");
  expect(post.headline).toBe(
    (await page.getByRole("heading", { level: 1 }).textContent())?.trim(),
  );
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
    "content",
    "article",
  );
  await expect(
    page.locator('meta[name="robots"][content="noindex"]'),
  ).toHaveCount(isIndexed(ARTICLE) ? 0 : 1);
});

test("a class page links back to the articles about it", async ({ page }) => {
  await page.goto("/clases-de-ballet-granada/diverballet/");
  await expect(
    page.getByTestId("activity-articles").locator(`a[href="${ARTICLE}"]`),
  ).toHaveCount(1);
  await page.goto("/otras-disciplinas/sevillanas/");
  await expect(page.getByTestId("activity-articles")).toHaveCount(0);
});

for (const path of ["/blog/", ARTICLE]) {
  test(`${path} is accessible and fits the screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("body")).toHaveAttribute(
      "data-page-status",
      isIndexed(path) ? "complete" : "review",
    );
    await waitForRevealsSettled(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((item) => item.id)).toEqual([]);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
}
