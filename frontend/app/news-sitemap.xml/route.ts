import { connection } from "next/server";
import { getArticles } from "@/lib/news";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { escapeXml, xmlResponse } from "@/lib/xml";

const TWO_DAYS = 48 * 60 * 60 * 1000;

/** Google News reads only stories from the last two days. */
export async function GET() {
  await connection();
  const oldest = Date.now() - TWO_DAYS;
  const { items } = await getArticles({ limit: 100 });
  const urls = items
    .filter((article) => Date.parse(article.published_at) > oldest)
    .map((article) => `<url><loc>${SITE_URL}/news/${article.id}</loc><news:news>
<news:publication><news:name>${SITE_NAME}</news:name><news:language>ne</news:language></news:publication>
<news:publication_date>${new Date(article.published_at).toISOString()}</news:publication_date>
<news:title>${escapeXml(article.headline)}</news:title></news:news></url>`);
  return xmlResponse(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls.join("\n")}
</urlset>`);
}
