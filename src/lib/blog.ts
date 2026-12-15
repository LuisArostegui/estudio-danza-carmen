import { getCollection, type CollectionEntry } from "astro:content";
import { assertArticle, isVisible } from "./blog-rules";
import { getActivities } from "./catalog";

export type Article = CollectionEntry<"blog">;

export function articleHref(article: Article): string {
  return `/blog/${article.id}/`;
}

/** Pages that exist only while there are visible articles (header, footer). */
export async function hasBlog(): Promise<boolean> {
  return (await getArticles()).length > 0;
}

/** Articles this build may show, newest first. */
export async function getArticles(): Promise<Article[]> {
  const build = {
    hideNotes: import.meta.env.PUBLIC_HIDE_PREVIEW_NOTES === "true",
    reviewBuild: import.meta.env.PUBLIC_REVIEW_NOINDEX === "true",
  };
  const activityIds = (await getActivities()).map(({ id }) => id);
  const articles = (await getCollection("blog")).filter(({ data }) =>
    isVisible(data.status, build),
  );
  for (const article of articles) assertArticle(article, activityIds);
  return articles.sort((a, b) =>
    b.data.publishedAt.localeCompare(a.data.publishedAt),
  );
}
