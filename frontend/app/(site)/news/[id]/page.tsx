import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { ArticleActions } from "@/components/ArticleActions";
import { MostRead } from "@/components/MostRead";
import { StoryCard } from "@/components/StoryCard";
import { StoryImage } from "@/components/StoryImage";
import { ViewCounter } from "@/components/ViewCounter";
import { formatDateTime, nepaliDigits } from "@/lib/dates";
import { articleParagraphs, getArticle, getArticles, getTrending } from "@/lib/news";
import { categoryName, SITE_NAME, SITE_URL } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/news/[id]">): Promise<Metadata> {
  const article = await getArticle((await params).id);
  if (!article) return { title: "समाचार भेटिएन" };
  const description = article.summary || articleParagraphs(article.content)[0]?.slice(0, 200);
  const images = [article.image_url || "/og-default.png"];
  return {
    title: article.headline,
    description,
    alternates: { canonical: `/news/${article.id}` },
    openGraph: {
      type: "article",
      title: article.headline,
      description,
      url: `/news/${article.id}`,
      siteName: SITE_NAME,
      locale: "ne_NP",
      publishedTime: article.published_at,
      images,
    },
    twitter: { card: "summary_large_image", title: article.headline, description, images },
  };
}

export default async function ArticlePage({ params }: PageProps<"/news/[id]">) {
  const article = await getArticle((await params).id);
  if (!article) notFound();

  // Responses cached before this field existed do not have it.
  const { content, other_sources: otherSources = [], ...summary } = article;
  const category = categoryName(article.category);
  // Related stories are an extra; the article must not fail with them.
  const [related, trending] = await Promise.all([
    getArticles({ category: article.category ?? undefined, limit: 5 })
      .then(({ items }) => items.filter((item) => item.id !== article.id).slice(0, 4))
      .catch(() => []),
    getTrending().then((items) => items.filter((item) => item.id !== article.id)),
  ]);
  const confirmations = new Set(otherSources.filter(({ confirms }) => confirms).map(({ name, url }) => name ?? url)).size;
  const minutes = Math.max(1, Math.round(content.split(/\s+/).length / 180));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.headline,
    description: article.summary ?? undefined,
    datePublished: article.published_at,
    inLanguage: "ne",
    image: article.image_url ?? undefined,
    mainEntityOfPage: `${SITE_URL}/news/${article.id}`,
    isBasedOn: article.original_url,
    publisher: { "@type": "NewsMediaOrganization", name: SITE_NAME, url: SITE_URL },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ViewCounter id={article.id} />
      <div className={trending.length > 0 ? "with-aside article-page" : undefined}>
        <article className="article">
          <header>
            {category && <Link className="story-category" href={`/category/${article.category}`}>{category}</Link>}
            <h1>{article.headline}</h1>
            {article.summary && <p className="article-summary">{article.summary}</p>}
            <div className="story-meta">
              <time dateTime={article.published_at}>{formatDateTime(article.published_at)}</time>
              {article.source_name && <span>स्रोत: {article.source_name}</span>}
              {confirmations > 0 && (
                <span className="confirmed"><CheckCircle2 size={16} aria-hidden="true" /> थप {nepaliDigits(confirmations)} स्रोतले पुष्टि गरेका</span>
              )}
              <span>{nepaliDigits(minutes)} मिनेटको पढाइ</span>
            </div>
            <ArticleActions article={summary} />
          </header>
          <StoryImage src={article.image_url} alt={article.headline} credit={article.source_name} priority />
          <div className="article-body">
            {articleParagraphs(content).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </div>
          <footer className="article-source">
            <p>
              यो समाचार AI को सहयोगमा तयार गरिएको हो
              {article.fact_check_status === "passed" && " र मूल स्रोतको विवरणसँग स्वचालित रूपमा मिलाइएको छ"}।{" "}
              <Link href="/editorial-policy">सम्पादकीय नीति</Link> हेर्नुहोस् वा{" "}
              <Link href={`/contact?article=${article.id}`}>गल्ती भए जानकारी दिनुहोस्</Link>।
            </p>
            {/^https?:\/\//.test(article.original_url) && (
              <a className="action" href={article.original_url} target="_blank" rel="noopener noreferrer">
                मूल समाचार पढ्नुहोस् <ExternalLink size={16} aria-hidden="true" />
              </a>
            )}
            {otherSources.length > 0 && (
              <p className="other-sources">
                यही घटनाबारे अन्य स्रोत:{" "}
                {otherSources.map(({ name, url }, index) => (
                  <span key={url}>
                    {index > 0 && ", "}
                    <a href={url} target="_blank" rel="noopener noreferrer">{name ?? new URL(url).hostname}</a>
                  </span>
                ))}
              </p>
            )}
          </footer>
        </article>
        {trending.length > 0 && <div className="aside"><MostRead articles={trending} /></div>}
      </div>
      {related.length > 0 && (
        <section aria-labelledby="related-title" className="related">
          <div className="section-title"><h2 id="related-title">थप समाचार</h2></div>
          <div className="story-grid four">
            {related.map((item) => <StoryCard key={item.id} article={item} showCategory={false} />)}
          </div>
        </section>
      )}
    </>
  );
}
