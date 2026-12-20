import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getArticles } from "@/lib/news";
import { CATEGORIES, SITE_URL } from "@/lib/site";

/** The newest 1,000 articles plus the fixed pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const pages = await Promise.all(
    Array.from({ length: 10 }, (_, page) => getArticles({ limit: 100, offset: page * 100 })),
  );
  return [
    { url: SITE_URL, changeFrequency: "hourly", priority: 1 },
    ...CATEGORIES.map(({ slug }) => ({ url: `${SITE_URL}/category/${slug}`, changeFrequency: "hourly" as const })),
    ...["editorial-policy", "contact"].map((path) => ({ url: `${SITE_URL}/${path}` })),
    ...pages.flatMap(({ items }) => items).map((article) => ({
      url: `${SITE_URL}/news/${article.id}`,
      lastModified: article.published_at,
    })),
  ];
}
