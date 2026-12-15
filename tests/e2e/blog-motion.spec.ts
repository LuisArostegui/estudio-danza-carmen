import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { BLOG_ARTICLES } from "./helpers";

/** Blog visuals: full-width photo, scroll motion and animated questions. */
const ARTICLE = "/blog/a-que-edad-empezar-ballet/";
const ACTIVITY = "/clases-de-ballet-granada/tecnica-de-puntas/";

test.describe("article", () => {
  test.skip(
    !BLOG_ARTICLES.some(({ path }) => path === ARTICLE),
    "the sample article is a draft",
  );

  test("the photo spans the screen and the title panel overlaps it", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(ARTICLE);
    const photo = (await page.getByTestId("article-photo").boundingBox())!;
    const panel = (await page.getByTestId("article-header").boundingBox())!;
    const width = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(photo.x).toBe(0);
    expect(photo.width).toBe(width);
    expect(panel.y).toBeGreaterThan(photo.y);
    expect(panel.y).toBeLessThan(photo.y + photo.height);
  });

  test("the photo opens like a curtain once, then drifts on scroll", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(ARTICLE);
    const photo = page.getByTestId("article-photo");
    await expect(photo).toHaveCSS("animation-name", "curtain-open");
    await expect(photo).toHaveCSS("animation-iteration-count", "1");
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect
      .poll(() =>
        photo
          .locator(".article__drift")
          .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).f),
      )
      .toBeGreaterThan(0);
  });

  test("text below the screen waits for the reader, however slow", async ({
    page,
  }) => {
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(ARTICLE);
    const last = page.locator(".article__prose > :last-child");
    await page.clock.runFor(5000);
    await expect(last).not.toHaveClass(/is-revealed/);
    await last.scrollIntoViewIfNeeded();
    await expect(last).toHaveClass(/is-revealed/);
  });

  test("reduced motion shows everything at once and still", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(ARTICLE);
    await expect(page.getByTestId("article-photo")).toHaveCSS(
      "animation-name",
      "none",
    );
    await expect(page.locator(".article__prose > :last-child")).toHaveCSS(
      "opacity",
      "1",
    );
    await expect(page.locator(".article__progress")).toBeHidden();
  });
});

for (const path of [ARTICLE, ACTIVITY]) {
  test.describe(`questions on ${path}`, () => {
    test.skip(
      path === ARTICLE &&
        !BLOG_ARTICLES.some((article) => article.path === path),
      "the sample article is a draft",
    );

    test("an answer unfolds and folds gradually", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(path);
      const item = page.getByTestId("faq-item").first();
      await item.scrollIntoViewIfNeeded();
      const closed = (await item.boundingBox())!.height;
      // Heights on every frame, from the click until the motion is over.
      const toggle = () =>
        item.evaluate(async (el) => {
          const heights: number[] = [];
          el.querySelector("summary")!.click();
          const start = performance.now();
          while (performance.now() - start < 900) {
            await new Promise(requestAnimationFrame);
            heights.push(el.getBoundingClientRect().height);
          }
          return heights;
        });
      const opening = await toggle();
      const open = opening.at(-1)!;
      expect(open).toBeGreaterThan(closed + 20);
      const between = (heights: number[]) =>
        heights.filter((h) => h > closed + 2 && h < open - 2).length;
      expect(between(opening)).toBeGreaterThan(2);
      const closing = await toggle();
      expect(closing.at(-1)).toBeCloseTo(closed, 0);
      expect(between(closing)).toBeGreaterThan(2);
    });

    test("the plus and minus stay visible in high contrast", async ({
      page,
    }) => {
      await page.emulateMedia({
        reducedMotion: "reduce",
        forcedColors: "active",
      });
      await page.goto(path);
      const item = page.getByTestId("faq-item").first();
      const icon = item.locator(".faq__icon");
      // Contrast between the darkest and lightest pixel in the icon's centre,
      // inside the disc outline, so only the strokes count.
      const contrast = async () => {
        const image = sharp(await icon.screenshot());
        const { width, height } = await image.metadata();
        const { channels } = await image
          .extract({
            left: Math.round(width! * 0.25),
            top: Math.round(height! * 0.25),
            width: Math.round(width! * 0.5),
            height: Math.round(height! * 0.5),
          })
          .greyscale()
          .toBuffer()
          .then((buffer) => sharp(buffer).stats());
        return channels[0].max - channels[0].min;
      };
      expect(await contrast()).toBeGreaterThan(100);
      await item.locator("summary").click();
      await expect(item).toHaveAttribute("open", "");
      await page.mouse.move(0, 0);
      expect(await contrast()).toBeGreaterThan(100);
    });

    test("the keyboard opens an answer", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      const item = page.getByTestId("faq-item").first();
      await item.locator("summary").focus();
      await page.keyboard.press("Enter");
      await expect(item).toHaveAttribute("open", "");
      await expect(item.locator("p")).toBeVisible();
    });
  });
}
