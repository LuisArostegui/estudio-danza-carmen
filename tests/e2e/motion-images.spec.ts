import { expect, test, type Locator } from "@playwright/test";

/**
 * Image motion inspired by Arabesque, rebuilt for Carmen
 * (docs/motion-audit-arabesque-2026-12-14.md, items 6-9).
 */

const pseudo = (locator: Locator, name: string, property: string) =>
  locator.evaluate(
    (el, [pseudoElement, prop]) =>
      getComputedStyle(el, pseudoElement).getPropertyValue(prop),
    [name, property] as const,
  );

const hoverCapable = (locator: Locator) =>
  locator.evaluate(() => matchMedia("(hover: hover)").matches);

test.describe("colour wipe", () => {
  for (const selector of [".class-card__photo", ".instagram-strip__tile"]) {
    test(`${selector}: a grey layer lifts to reveal colour on hover`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto("/");
      const frame = page.locator(`main ${selector}`).first();
      await frame.scrollIntoViewIfNeeded();

      if (!(await hoverCapable(frame))) {
        // Touch: no hover, so photos stay in colour.
        expect(await pseudo(frame, "::after", "content")).toBe("none");
        return;
      }

      expect(await pseudo(frame, "::after", "backdrop-filter")).toBe(
        "grayscale(1)",
      );
      expect(await pseudo(frame, "::after", "clip-path")).toBe("inset(0px)");
      await frame.hover();
      await expect
        .poll(() => pseudo(frame, "::after", "clip-path"))
        .toBe("inset(0px 0px 100%)");
    });
  }

  test("hovering one Instagram photo leaves the others grey", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const tiles = page.locator("main .instagram-strip__tile");
    await tiles.first().scrollIntoViewIfNeeded();
    test.skip(
      !(await hoverCapable(tiles.first())),
      "hover-capable devices only",
    );
    await tiles.first().hover();
    await expect
      .poll(() => pseudo(tiles.first(), "::after", "clip-path"))
      .toBe("inset(0px 0px 100%)");
    const count = await tiles.count();
    for (let index = 1; index < count; index++) {
      expect(await pseudo(tiles.nth(index), "::after", "clip-path")).toBe(
        "inset(0px)",
      );
    }
  });

  test("keyboard focus on a class card pans and zooms its photo too", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const card = page.locator("main .class-card").first();
    await card.scrollIntoViewIfNeeded();
    await page.keyboard.press("Shift+Tab");
    await card.focus();
    const image = card.locator(".class-card__photo img");
    await expect
      .poll(() =>
        image.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e),
      )
      .toBeGreaterThan(0);
  });

  test("class card photos pan sideways as well as zoom on hover", async ({
    page,
  }) => {
    await page.goto("/");
    const card = page.locator("main .class-card").first();
    await card.scrollIntoViewIfNeeded();
    test.skip(!(await hoverCapable(card)), "hover-capable devices only");
    await card.hover();
    const image = card.locator(".class-card__photo img");
    await expect
      .poll(() =>
        image.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).e),
      )
      .toBeGreaterThan(0);
  });
});

test.describe("hero entrance", () => {
  test("copy rises over 800ms with Arabesque's stagger", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const title = page.locator(".home-hero__copy > h1");
    await expect(title).toHaveCSS("animation-duration", "0.8s");
    await expect(title).toHaveCSS("animation-delay", "0.22s");
  });

  test("the first photo settles from a slight zoom once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const image = page.locator(".home-hero__slide").first().locator("img");
    await expect(image).toHaveCSS("animation-name", "hero-settle");
    await expect(image).toHaveCSS("animation-iteration-count", "1");
  });

  test("reduced motion keeps the photo still", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const image = page.locator(".home-hero__slide").first().locator("img");
    await expect(image).toHaveCSS("animation-name", "none");
  });
});

test("RAD photo sits on a solid pink block that slides out as it scrolls in", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const frame = page.locator(".home-rad__frame");
  expect(await pseudo(frame, "::before", "background-color")).toBe(
    "rgb(253, 216, 214)",
  );
  expect(await pseudo(frame, "::before", "animation-name")).toBe(
    "rad-block-slide",
  );
});

test.describe("show gallery panel", () => {
  test("a panel rises from the bottom, then the name fades in", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    // No production has an authorised photo yet, so every tile is a gap that
    // keeps its name visible. Treat the first one as a photo tile to test the
    // panel the photo tiles will get.
    const tile = page.getByTestId("show-gallery").locator("a").first();
    await tile.evaluate((el) => el.classList.remove("is-gap"));
    await tile.scrollIntoViewIfNeeded();
    test.skip(!(await hoverCapable(tile)), "hover-capable devices only");

    const caption = tile.locator(".gallery__caption");
    const panelY = () =>
      caption.evaluate(
        (el) => new DOMMatrix(getComputedStyle(el, "::before").transform).f,
      );
    expect(await panelY()).toBeGreaterThan(0);

    const text = caption.locator(".gallery__caption-text");
    const delay = await text.evaluate(
      (el) => getComputedStyle(el).transitionDelay,
    );
    await tile.hover();
    await expect.poll(panelY).toBe(0);
    await expect
      .poll(() => text.evaluate((el) => getComputedStyle(el).transitionDelay))
      .not.toBe(delay);
  });
});
