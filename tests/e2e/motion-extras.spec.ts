import { expect, test } from "@playwright/test";

/**
 * Remaining motion from docs/motion-audit-arabesque-2026-12-14.md (items 10-13):
 * hero parallax, staggered reveals, cross-page fade and a back-to-top link.
 */

test.describe("hero parallax", () => {
  test("the hero photo drifts slower than the page as it scrolls away", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const media = page.locator(".home-hero__media");
    await expect(media).toHaveCSS("animation-name", "hero-parallax");
    // The timeline must follow the page scroll, not the clipped hero box.
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect
      .poll(() =>
        media.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).f),
      )
      .toBeGreaterThan(0);
  });

  test("reduced motion keeps the hero photo still", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".home-hero__media")).toHaveCSS(
      "animation-name",
      "none",
    );
  });
});

test("grid items reveal one after another, 80ms apart", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  for (const selector of [
    ".home-classes__grid > li",
    "[data-testid='show-gallery'] > a",
  ]) {
    const delays = await page
      .locator(selector)
      .evaluateAll((items) =>
        items
          .slice(0, 4)
          .map((el) => (el as HTMLElement).style.transitionDelay),
      );
    expect(delays, selector).toEqual(["", "80ms", "160ms", "240ms"]);
  }
});

test.describe("cross-page fade", () => {
  test("same-site navigations opt into view transitions", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const rules = await page.evaluate(() =>
      [...document.styleSheets].flatMap((sheet) => {
        const walk = (list: CSSRuleList): string[] =>
          [...list].flatMap((rule) =>
            "cssRules" in rule && (rule as CSSGroupingRule).cssRules
              ? walk((rule as CSSGroupingRule).cssRules)
              : [rule.cssText],
          );
        try {
          return walk(sheet.cssRules);
        } catch {
          return [];
        }
      }),
    );
    expect(
      rules.some((text) =>
        /@view-transition\s*\{\s*navigation:\s*auto/.test(text),
      ),
    ).toBe(true);
  });

  test("the header stays put while the page underneath fades", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-site-header]")).toHaveCSS(
      "view-transition-name",
      "site-header",
    );
  });
});

test.describe("back to top", () => {
  const link = (page: import("@playwright/test").Page) =>
    page.getByRole("link", { name: "Volver arriba" });

  test("is hidden at the top of the page", async ({ page }) => {
    await page.goto("/");
    await expect(link(page)).toBeHidden();
  });

  test("appears after a screen of scrolling and takes you back to the start", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2));
    await expect(link(page)).toBeVisible();

    await link(page).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("is a 44px target", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2));
    await expect(link(page)).toBeVisible();
    const box = (await link(page).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });
});
