import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SHOTS_DIR = "test-results/preview-shots";

// /horarios/ works in two states, read from the page (src/content/schedule):
// - example data: pending, noindex, example banner; never counted as verified;
// - confirmed timetable: complete, indexable, no example banner.

/** Elena's timetable (questionnaire, question 27), as she sent it. */
const LX = ["Lunes", "Miércoles"];
const MJ = ["Martes", "Jueves"];
const V = ["Viernes"];
const TIMETABLE: [string[], string, string][] = [
  [LX, "9:45 – 10:40", "Pilates (específico mujer)"],
  [LX, "10:45 – 11:45", "Acondicionamiento físico femenino"],
  [LX, "17:00 – 18:00", "Diverballet"],
  [LX, "17:00 – 18:00", "Pilates (específico mujer)"],
  [LX, "18:00 – 19:30", "Ballet 3"],
  [LX, "18:00 – 19:30", "Ballet nivel medio"],
  [LX, "19:30 – 20:30", "Ballet adultos iniciación"],
  [LX, "19:30 – 21:00", "Ballet nivel avanzado"],
  [MJ, "9:30 – 11:00", "Ballet adultos nivel medio"],
  [MJ, "11:00 – 12:00", "Ballet adultos iniciación"],
  [MJ, "11:00 – 12:00", "Pilates (específico mujer)"],
  [MJ, "16:30 – 17:30", "Pre Ballet"],
  [MJ, "17:30 – 18:30", "Ballet 1"],
  [MJ, "18:00 – 19:30", "Ballet 4"],
  [MJ, "18:30 – 19:30", "Ballet 2"],
  [MJ, "19:30 – 21:00", "Ballet adultos nivel 1"],
  [V, "16:30 – 18:00", "Puntas nivel avanzado"],
  [V, "17:00 – 18:00", "Examen RAD Grado 2"],
  [V, "18:00 – 19:00", "Examen RAD Grado 3"],
  [V, "18:00 – 19:00", "Examen RAD Grado 6"],
  [V, "19:00 – 20:00", "Examen RAD Grado 4"],
];
const EXPECTED = TIMETABLE.flatMap(([days, time, name]) =>
  days.map((day) => `${day} | ${time} | ${name}`),
).sort();

test.describe("/horarios/", () => {
  test("table and phone list both show the school's timetable", async ({
    page,
  }) => {
    await page.goto("/horarios/");
    const table = await page
      .locator(".timetable__table")
      .evaluate((el: HTMLTableElement) => {
        const heads = [...el.tHead!.rows[0].cells].map((c) =>
          c.textContent!.trim(),
        );
        return [...el.tBodies[0].rows].flatMap((row) =>
          [...row.cells].flatMap((cell) =>
            [...cell.querySelectorAll(".timetable__session")].map(
              (s) =>
                `${heads[cell.cellIndex]} | ${s.querySelector(".timetable__time")!.textContent!.trim()} | ${s.querySelector(".timetable__name")!.textContent!.trim()}`,
            ),
          ),
        );
      });
    expect(table.sort()).toEqual(EXPECTED);

    const list = await page
      .locator("[data-timetable-day]")
      .evaluateAll((days) =>
        days.flatMap((day) =>
          [...day.querySelectorAll("li")].map(
            (li) =>
              `${day.querySelector("h2")!.textContent!.trim()} | ${li.querySelector(".timetable__item-time")!.textContent!.trim()} | ${li.querySelector(".timetable__item-name")!.textContent!.trim()}`,
          ),
        ),
      );
    expect(list.sort()).toEqual(EXPECTED);
  });

  test("status, indexing and banner match the timetable state", async ({
    page,
  }) => {
    await page.goto("/horarios/");
    const isExample =
      (await page
        .locator(".timetable-page")
        .getAttribute("data-schedule-example")) === "true";
    const note = page.getByTestId("schedule-example-note");
    if (isExample) {
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex/,
      );
      await expect(page.locator("body")).toHaveAttribute(
        "data-page-status",
        "pending",
      );
      await expect(note).toBeVisible();
      await expect(note).toContainText("Horario de ejemplo");
    } else {
      await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
      await expect(page.locator("body")).toHaveAttribute(
        "data-page-status",
        "complete",
      );
      await expect(note).toHaveCount(0);
      await expect(page.getByTestId("timetable")).toBeVisible();
    }
  });

  test("filter tabs set aria-pressed and hide non-matching sessions", async ({
    page,
  }) => {
    await page.goto("/horarios/");
    // Works with example or confirmed data: filter by the first family tab.
    const tabs = page.getByTestId("timetable-tab");
    const all = tabs.filter({ hasText: /^Todas$/ });
    const familyTab = page
      .locator("[data-timetable-tab]:not([data-family='all'])")
      .first();
    const family = (await familyTab.getAttribute("data-family"))!;
    expect(family).toBeTruthy();
    await expect(all).toHaveAttribute("aria-pressed", "true");

    // Table cells exist in the DOM at all widths; the list is the phone view.
    const sessions = page.locator(
      ".timetable__session[data-family], .timetable__items li[data-family]",
    );
    const total = await sessions.count();
    expect(total).toBeGreaterThan(0);
    const families = await sessions.evaluateAll((els) => [
      ...new Set(els.map((el) => (el as HTMLElement).dataset.family)),
    ]);
    expect(families).toContain(family);

    await familyTab.click();
    await expect(page.locator("[data-timetable-live]")).toHaveText(
      /\d+ clases? visibles?/,
    );
    await expect(familyTab).toHaveAttribute("aria-pressed", "true");
    await expect(all).toHaveAttribute("aria-pressed", "false");
    const states = await sessions.evaluateAll((els) =>
      els.map((el) => ({
        family: (el as HTMLElement).dataset.family,
        hidden: (el as HTMLElement).hidden,
      })),
    );
    for (const s of states)
      expect(s.hidden, `${s.family} hidden state`).toBe(s.family !== family);
    // Visible cells in the active view all belong to the chosen family.
    const visibleSessions = sessions.filter({ visible: true });
    expect(await visibleSessions.count()).toBeGreaterThan(0);
    const visibleFamilies = await visibleSessions.evaluateAll((els) =>
      els.map((el) => (el as HTMLElement).dataset.family),
    );
    for (const f of visibleFamilies) expect(f).toBe(family);

    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(familyTab).toHaveAttribute("aria-pressed", "false");
    expect(
      await sessions.evaluateAll(
        (els) => els.filter((el) => (el as HTMLElement).hidden).length,
      ),
    ).toBe(0);
  });

  test("session cells link to activity pages that return 200", async ({
    page,
    request,
  }) => {
    await page.goto("/horarios/");
    const hrefs = await page
      .locator("[data-testid='timetable-cell'] a")
      .evaluateAll((els) => [
        ...new Set(els.map((el) => el.getAttribute("href") ?? "")),
      ]);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(href, "internal link").toMatch(/^\//);
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
    }
  });

  test("classes that start together stay inside their own cell", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name.endsWith("-390"), "table view only");
    for (const width of [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/horarios/");
      const escaped = await page
        .locator(".timetable__session")
        .evaluateAll((els) =>
          els
            .filter((el) => {
              const cell = el.closest("td")!.getBoundingClientRect();
              const box = el.getBoundingClientRect();
              return (
                box.height === 0 ||
                box.top < cell.top ||
                box.bottom > cell.bottom ||
                el.scrollWidth > el.clientWidth
              );
            })
            .map((el) => el.textContent!.trim()),
        );
      expect(escaped, `${width}px`).toEqual([]);
    }
  });

  test("no horizontal overflow on mobile", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-390", "mobile only");
    await page.goto("/horarios/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("axe finds no violations", async ({ page }) => {
    await page.goto("/horarios/");
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  });

  test("screenshot", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/horarios/");
    await page.screenshot({
      path: `${SHOTS_DIR}/horarios-${testInfo.project.name}.png`,
      fullPage: true,
    });
  });
});
