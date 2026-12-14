import { expect, test, type Page } from "@playwright/test";

/**
 * Arabesque navigation feel, rebuilt for Carmen (docs/motion-audit-arabesque-2026-12-14.md):
 * underlines that draw instead of switching, and a header that slides away
 * while reading down and comes back on the way up.
 */

const scaleX = (page: Page, selector: string, pseudo: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, pseudoElement) => {
      const transform = getComputedStyle(el, pseudoElement).transform;
      if (transform === "none") return 1;
      return Number(transform.match(/matrix\(([^,]+)/)?.[1]);
    }, pseudo);

test("text links draw their underline: it retracts, then redraws on hover", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.locator("main .text-link").first();
  await link.scrollIntoViewIfNeeded();
  await expect(link).toHaveCSS("text-decoration-line", "none");
  expect(await scaleX(page, "main .text-link", "::after")).toBe(1);
  expect(await scaleX(page, "main .text-link", "::before")).toBe(0);

  await link.hover();
  await expect.poll(() => scaleX(page, "main .text-link", "::after")).toBe(0);
  await expect.poll(() => scaleX(page, "main .text-link", "::before")).toBe(1);
});

test.describe("desktop menu", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, "desktop only");

  test("a category underline grows from the centre on hover", async ({
    page,
  }) => {
    await page.goto("/contacto/");
    const label = ".site-nav__link:not(.is-current) .site-nav__label";
    expect(await scaleX(page, label, "::after")).toBe(0);
    await page.locator(label).first().hover();
    await expect.poll(() => scaleX(page, label, "::after")).toBe(1);
  });

  test("the current category keeps its underline", async ({ page }) => {
    await page.goto("/espectaculos/");
    const current = ".site-nav__link.is-current .site-nav__label";
    await expect(page.locator(current)).toHaveCount(1);
    expect(await scaleX(page, current, "::after")).toBe(1);
  });
});

test.describe("header on scroll", () => {
  const header = "[data-site-header]";
  const headerBottom = (page: Page) =>
    page.locator(header).evaluate((el) => el.getBoundingClientRect().bottom);

  test("hides while scrolling down and returns when scrolling up", async ({
    page,
  }) => {
    await page.goto("/");
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 900);
    await expect(page.locator(header)).toHaveAttribute(
      "data-header-hidden",
      "",
    );
    await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);

    await page.mouse.wheel(0, -200);
    await expect(page.locator(header)).not.toHaveAttribute(
      "data-header-hidden",
    );
    await expect.poll(() => headerBottom(page)).toBeGreaterThan(40);
  });

  test("comes back as soon as keyboard focus enters it", async ({ page }) => {
    await page.goto("/");
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 900);
    await expect(page.locator(header)).toHaveAttribute(
      "data-header-hidden",
      "",
    );
    // Wait until the slide-away has finished, then Tab into the header.
    await expect.poll(() => headerBottom(page)).toBeLessThanOrEqual(0);
    await page.locator(".site-header__brand").focus();
    await expect(page.locator(header)).not.toHaveAttribute(
      "data-header-hidden",
    );
    // The focused link must be on screen at once, not after the 600ms slide.
    const brand = await page
      .locator(".site-header__brand")
      .evaluate((el) => el.getBoundingClientRect().top);
    expect(brand).toBeGreaterThanOrEqual(0);
  });

  test("stays at the top of the page", async ({ page }) => {
    await page.goto("/");
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 20);
    await page.waitForTimeout(200);
    await expect(page.locator(header)).not.toHaveAttribute(
      "data-header-hidden",
    );
  });
});
