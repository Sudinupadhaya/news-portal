import { connection } from "next/server";
import { getArticles } from "@/lib/news";
import { categoryName, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { escapeXml, xmlResponse } from "@/lib/xml";

export async function GET() {
  await connection();
  const { items } = await getArticles({ limit: 30 });
  const entries = items.map((article) => {
    const url = `${SITE_URL}/news/${article.id}`;
    const category = categoryName(article.category);
    return `<item><title>${escapeXml(article.headline)}</title><link>${url}</link><guid>${url}</guid>
<pubDate>${new Date(article.published_at).toUTCString()}</pubDate>${category ? `<category>${category}</category>` : ""}
<description>${escapeXml(article.summary ?? "")}</description></item>`;
  });
  return xmlResponse(`<rss version="2.0"><channel><title>${SITE_NAME}</title><link>${SITE_URL}</link>
<description>${SITE_DESCRIPTION}</description><language>ne</language>
${entries.join("\n")}
</channel></rss>`, "application/rss+xml");
}
