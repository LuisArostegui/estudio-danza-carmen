import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  assertArticle,
  formatDate,
  isVisible,
  relatedArticles,
} from "../../src/lib/blog-rules.ts";

describe("article visibility", () => {
  const local = { hideNotes: false, reviewBuild: false };
  const review = { hideNotes: true, reviewBuild: true };
  const publicBuild = { hideNotes: true, reviewBuild: false };

  test("drafts are never visible", () => {
    for (const build of [local, review, publicBuild])
      assert.equal(isVisible("draft", build), false);
  });

  test("articles in review stay out of the public build only", () => {
    assert.equal(isVisible("review", local), true);
    assert.equal(isVisible("review", review), true);
    assert.equal(isVisible("review", publicBuild), false);
    assert.equal(isVisible("complete", publicBuild), true);
  });
});

describe("related articles", () => {
  const make = (id, category, publishedAt) => ({
    id,
    data: { category, publishedAt },
  });
  const current = make("a", "Ballet infantil", "2026-01-01");

  test("same category first, then newest, without the current one", () => {
    const all = [
      current,
      make("b", "Salud corporal", "2026-03-01"),
      make("c", "Ballet infantil", "2026-01-02"),
      make("d", "Salud corporal", "2026-04-01"),
    ];
    assert.deepEqual(
      relatedArticles(current, all, 2).map((item) => item.id),
      ["c", "d"],
    );
  });
});

describe("article checks", () => {
  const ok = {
    id: "a",
    data: { relatedActivities: ["pre-ballet"] },
    body: "## Apartado\n\nTexto",
  };

  test("accepts a valid article", () => {
    assert.doesNotThrow(() => assertArticle(ok, ["pre-ballet"]));
  });

  test("names the article when a related class does not exist", () => {
    assert.throws(() => assertArticle(ok, ["pilates"]), /a.*pre-ballet/);
  });

  test("rejects a second H1 but not a # inside a code block", () => {
    assert.throws(
      () => assertArticle({ ...ok, body: "# Otro título" }, ["pre-ballet"]),
      /H1/,
    );
    assert.doesNotThrow(() =>
      assertArticle({ ...ok, body: "```\n# nota\n```" }, ["pre-ballet"]),
    );
  });
});

test("dates read in Spanish and never shift a day", () => {
  assert.equal(formatDate("2026-12-01"), "1 de diciembre de 2026");
});
