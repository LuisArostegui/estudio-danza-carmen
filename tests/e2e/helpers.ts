import { readFileSync, readdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { readScheduleState } from "../../scripts/schedule-state.mjs";

/**
 * The only routes that count as verified. Pending pages (data-page-status=
 * "pending") are deliberately absent: they must never be counted as verified.
 * Horarios is here only while its timetable is confirmed.
 */
export const VERIFIED_PAGES = [
  { slug: "home", path: "/" },
  { slug: "clases-de-ballet", path: "/clases-de-ballet-granada/" },
  {
    slug: "ballet-para-adultos",
    path: "/clases-de-ballet-granada/ballet-para-adultos/",
  },
  { slug: "contacto", path: "/contacto/" },
  ...(readScheduleState().isExample
    ? []
    : [{ slug: "horarios", path: "/horarios/" }]),
];

export const ADULTOS_PATH = "/clases-de-ballet-granada/ballet-para-adultos/";

/** Elena's literal Home copy, read from the content file. */
const homeSource = readFileSync("src/content/home/inicio.md", "utf8");
export function homeCopy(key: string, index = 0): string {
  const matches = [
    ...homeSource.matchAll(
      new RegExp(`^\\s*(?:- )?${key}:\\s*"(.*)"\\s*$`, "gm"),
    ),
  ];
  const value = matches[index]?.[1];
  if (value === undefined)
    throw new Error(`Missing home copy: ${key}[${index}]`);
  return value;
}

/** Real blog articles and their status, so approving one needs no test edit. */
export const BLOG_ARTICLES = readdirSync("src/content/blog")
  .filter((file) => file.endsWith(".md") && !file.startsWith("_"))
  .map((file) => ({
    path: `/blog/${file.replace(/\.md$/, "")}/`,
    status: readFileSync(`src/content/blog/${file}`, "utf8").match(
      /^status:\s*(\w+)/m,
    )?.[1],
  }))
  .filter(({ status }) => status !== "draft");

/** Blog pages search engines may index: none until an article is approved. */
const approved = BLOG_ARTICLES.filter(({ status }) => status === "complete");
export const INDEXED_BLOG_PATHS = approved.length
  ? ["/blog/", ...approved.map(({ path }) => path)]
  : [];

/** True when the header collapses into the mobile menu (< 64rem). */
export async function isMobileMenu(page: Page): Promise<boolean> {
  return page.evaluate(() => !window.matchMedia("(min-width: 64rem)").matches);
}

/**
 * Axe samples colours mid-transition, so a scroll-reveal or entrance animation
 * that is still running produces bogus contrast failures. Wait until every
 * [data-reveal] element in the viewport is fully revealed and no finite CSS
 * animation or transition is running.
 */
export async function waitForRevealsSettled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const revealed = [
      ...document.querySelectorAll<HTMLElement>("[data-reveal]"),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight;
      })
      .every((el) => {
        const s = getComputedStyle(el);
        return s.opacity === "1" && s.transform === "none";
      });
    // Scroll-driven animations (animation-timeline: view() in global.css)
    // never finish while the page is still; Firefox reports them as running.
    const running = document
      .getAnimations()
      .filter(
        (a) =>
          a.timeline === document.timeline &&
          a.playState === "running" &&
          Number.isFinite(a.effect?.getComputedTiming().endTime as number),
      );
    return revealed && running.length === 0;
  });
}

/**
 * WebKit follows macOS Safari's default, where Tab skips links unless the
 * user turns on "Press Tab to highlight each item"; Option+Tab reaches them.
 */
export function tabKey(browserName: string, shift = false): string {
  const key = shift ? "Shift+Tab" : "Tab";
  return browserName === "webkit" ? `Alt+${key}` : key;
}
