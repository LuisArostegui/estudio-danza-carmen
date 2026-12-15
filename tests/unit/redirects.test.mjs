import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

/** URLs seen on the current carmendanza.es (sitemap and menu, 2026-12-15). */
const OLD_URLS = [
  "/academia-baile-granada",
  "/clases-de-danza-en-granada",
  "/disciplinas-baile-en-granada",
  "/galerias",
  "/galerias/espectaculos",
  "/galerias/instalaciones",
  "/noticias",
  "/noticias/back-in-ballet-shape",
  "/noticias/curso-de-ballet-con-pedro-cruz",
  "/noticias/cursos-de-flamenco-y-sevillanas",
  "/condiciones-de-la-lopd",
  "/politica-de-cookies",
];

const rules = async () =>
  (await readFile("public/_redirects", "utf8"))
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => line.trim().split(/\s+/));

test("every known old URL has one permanent redirect", async () => {
  const all = await rules();
  for (const url of OLD_URLS.flatMap((old) => [old, `${old}/`])) {
    const found = all.filter(([from]) => from === url);
    assert.equal(found.length, 1, url);
    assert.equal(found[0][2], "301", url);
    // Both spellings must lead to the same page.
    const plain = all.find(([from]) => from === url.replace(/\/$/, ""));
    assert.equal(found[0][1], plain[1], url);
  }
});

test("redirects go straight to a class, page or legal route", async () => {
  const families = {
    ballet: "clases-de-ballet-granada",
    salud: "salud-corporal",
    otras: "otras-disciplinas",
  };
  const routes = new Set([
    ...Object.values(families).map((slug) => `/${slug}/`),
    "/horarios/",
    "/sobre-nosotros/",
    "/espectaculos/",
    "/cursos/",
    "/legal/privacy-policy/",
    "/legal/cookie-policy/",
  ]);
  for (const file of await readdir("src/content/activities")) {
    const source = await readFile(`src/content/activities/${file}`, "utf8");
    const family = source.match(/^family:\s*(\w+)/m)?.[1];
    routes.add(`/${families[family]}/${file.replace(/\.md$/, "")}/`);
  }
  for (const [from, to] of await rules())
    assert.ok(routes.has(to.split("#")[0]), `${from} → ${to}`);
});
