import { expect, test } from "@playwright/test";

/**
 * Arabesque parity, rebuilt with Carmen tokens (docs/motion-audit-arabesque-2026-12-14.md):
 * pink text selection that stays readable, ink links by default and one
 * timing for every image hover (300ms on the Arabesque image curve).
 */

const IMAGE_EASE = "cubic-bezier(0.27, 0.76, 0.72, 0.9)";

test("selected text is ink on the Arabesque pink", async ({ page }) => {
  await page.goto("/");
  const selection = await page
    .locator("main p")
    .first()
    .evaluate((el) => {
      const style = getComputedStyle(el, "::selection");
      return { background: style.backgroundColor, color: style.color };
    });
  expect(selection).toEqual({
    background: "rgb(253, 216, 214)",
    color: "rgb(0, 0, 0)",
  });
});

test("text caret and form accents use ink, not the browser blue", async ({
  page,
}) => {
  await page.goto("/contacto/");
  const field = page.locator("main textarea, main input[type='text']").first();
  await expect(field).toHaveCSS("caret-color", "rgb(0, 0, 0)");
  await expect(field).toHaveCSS("accent-color", "rgb(0, 0, 0)");
});

test("a bare link inherits its colour and hovers to pink ink, not legacy burgundy", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const host = document.createElement("p");
    host.style.color = "rgb(1, 2, 3)";
    const link = document.createElement("a");
    link.id = "bare-link";
    link.href = "#";
    link.textContent = "enlace";
    host.append(link);
    document.querySelector("main")!.prepend(host);
  });
  const link = page.locator("#bare-link");
  await expect(link).toHaveCSS("color", "rgb(1, 2, 3)");
  await link.hover({ force: true });
  await expect(link).toHaveCSS("color", "rgb(138, 90, 99)");
});

for (const selector of [".class-card__photo img", ".gallery__tile .photo"]) {
  test(`image hover on ${selector} uses the shared image timing`, async ({
    page,
  }) => {
    await page.goto("/");
    const image = page.locator(`main ${selector}`).first();
    await expect(image).toHaveCount(1);
    const timing = await image.evaluate((el) => {
      const style = getComputedStyle(el);
      // Split on commas outside parentheses: cubic-bezier() has its own.
      const list = (value: string) => value.split(/,\s*(?![^(]*\))/);
      const index = list(style.transitionProperty).indexOf("transform");
      return {
        duration: list(style.transitionDuration)[index],
        ease: list(style.transitionTimingFunction)[index],
      };
    });
    expect(timing).toEqual({ duration: "0.3s", ease: IMAGE_EASE });
  });
}
