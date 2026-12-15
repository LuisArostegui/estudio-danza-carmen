import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { BLOG_ARTICLES, isMobileMenu } from "./helpers";

/**
 * Elena's dossier (01 · «Otras páginas») lists five pages apart from the main
 * menu. Desktop shows them in a bar above the header; mobile keeps a single
 * header and lists them at the end of the menu.
 */
const ALL_PAGES = [
  ["Sobre nosotros", "/sobre-nosotros/"],
  ["Regala danza", "/regala-danza/"],
  ["Blog", "/blog/"],
  ["Horarios", "/horarios/"],
  ["Contacto", "/contacto/"],
] as const;
// Blog is linked only while an article is visible.
const OTHER_PAGES = ALL_PAGES.filter(
  ([, path]) => path !== "/blog/" || BLOG_ARTICLES.length > 0,
);

const entries = (links: Element[]) =>
  links.map((link) => [
    link.textContent!.replace(/\s*\(en preparación\)/, "").trim(),
    link.getAttribute("href"),
  ]);

test.describe("desktop top bar", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, "desktop only");

  test("lists the five pages above the main header", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("navigation", { name: "Otras páginas" });
    await expect(bar).toBeVisible();
    expect(await bar.getByRole("link").evaluateAll(entries)).toEqual(
      OTHER_PAGES,
    );
    const barBox = (await bar.boundingBox())!;
    const headerBox = (await page.locator("[data-site-header]").boundingBox())!;
    expect(barBox.y).toBe(0);
    expect(headerBox.y).toBeCloseTo(barBox.y + barBox.height, 0);
    await expect(page.locator("[data-mobile-other-pages]")).toBeHidden();
  });

  test("scrolls away while the header stays reachable", async ({ page }) => {
    await page.goto("/");
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 900);
    const header = page.locator("[data-site-header]");
    await expect(header).toHaveAttribute("data-header-hidden", "");
    await page.mouse.wheel(0, -200);
    await expect(header).not.toHaveAttribute("data-header-hidden");
    await expect
      .poll(async () => (await header.boundingBox())!.y)
      .toBeCloseTo(0, 0);
    await expect(
      page.getByRole("navigation", { name: "Otras páginas" }),
    ).not.toBeInViewport();
  });

  test("marks the current page", async ({ page }) => {
    await page.goto("/horarios/");
    const current = page
      .getByRole("navigation", { name: "Otras páginas" })
      .locator('[aria-current="page"]');
    await expect(current).toHaveText("Horarios");
  });

  test("has no axe violations", async ({ page }) => {
    await page.goto("/horarios/");
    const results = await new AxeBuilder({ page })
      .include("[data-topbar]")
      .analyze();
    expect(results.violations).toEqual([]);
  });
});

test("mobile lists the five pages at the end of the menu", async ({ page }) => {
  await page.goto("/");
  test.skip(!(await isMobileMenu(page)), "mobile only");
  await expect(page.locator("[data-topbar]")).toBeHidden();

  await page.locator("[data-menu-button]").click();
  const list = page.locator("#site-navigation [data-mobile-other-pages]");
  await expect(list).toBeVisible();
  expect(await list.getByRole("link").evaluateAll(entries)).toEqual(
    OTHER_PAGES,
  );
  for (const link of await list.getByRole("link").all())
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  const results = await new AxeBuilder({ page })
    .include("#site-navigation")
    .analyze();
  expect(results.violations).toEqual([]);

  await list.getByRole("link", { name: "Contacto" }).click();
  await expect(page).toHaveURL(/\/contacto\/$/);
});

test("every top bar link opens a page of its own, the blog included", async ({
  page,
}) => {
  for (const [, path] of OTHER_PAGES) {
    await page.goto(path);
    await expect(page.locator("h1"), path).toHaveCount(1);
    // The Vite preview answers unknown routes with Inicio, where no top bar
    // link is current.
    await expect(
      page.locator('[data-topbar] [aria-current="page"]'),
    ).toHaveAttribute("href", path);
  }
});
