/** Blog rules without Astro imports, so node:test can run them directly. */

export type ArticleStatus = "draft" | "review" | "complete";

/**
 * Drafts are never built. Articles in review appear locally and in the private
 * review build, never in the public one.
 */
export function isVisible(
  status: ArticleStatus,
  build: { hideNotes: boolean; reviewBuild: boolean },
): boolean {
  if (status === "draft") return false;
  return status === "complete" || !build.hideNotes || build.reviewBuild;
}

type Listed = { id: string; data: { category: string; publishedAt: string } };

/** Same category first, then newest. Never includes the current article. */
export function relatedArticles<T extends Listed>(
  current: Listed,
  all: T[],
  limit = 3,
): T[] {
  const sameCategory = (item: T) =>
    Number(item.data.category === current.data.category);
  return all
    .filter((item) => item.id !== current.id)
    .sort(
      (a, b) =>
        sameCategory(b) - sameCategory(a) ||
        b.data.publishedAt.localeCompare(a.data.publishedAt),
    )
    .slice(0, limit);
}

/** Stops the build on mistakes the content schema cannot see. */
export function assertArticle(
  article: {
    id: string;
    body?: string;
    data: { relatedActivities: string[] };
  },
  activityIds: string[],
): void {
  for (const id of article.data.relatedActivities) {
    if (!activityIds.includes(id))
      throw new Error(`Blog article "${article.id}": unknown class "${id}"`);
  }
  const prose = (article.body ?? "").replace(/^```[\s\S]*?^```/gm, "");
  if (/^#\s/m.test(prose))
    throw new Error(
      `Blog article "${article.id}": the title is already the H1; use ## in the text`,
    );
}

/** "2026-12-15" → "15 de diciembre de 2026". */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}
