import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { MostRead } from "@/components/MostRead";
import { StoryCard } from "@/components/StoryCard";
import { type ArticleSummary, getArticles, getBreaking, getTrending } from "@/lib/news";
import { CATEGORIES } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FEATURED = 4;
const LATEST = 8;
const PER_SECTION = 4;

/** Moves the newest story with a photo to the front, where the layout shows it large. */
function photoFirst(stories: ArticleSummary[]) {
  const main = stories.find((item) => item.image_url);
  return main ? [main, ...stories.filter((item) => item !== main)] : stories;
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  // Links shared before articles had their own pages.
  const { article } = await searchParams;
  if (typeof article === "string" && /^\d+$/.test(article)) permanentRedirect(`/news/${article}`);

  const [[breaking], trending, latest, ...sections] = await Promise.all([
    getBreaking(),
    getTrending(),
    getArticles({ limit: 1 + FEATURED + LATEST }),
    ...CATEGORIES.map(async (category) => ({
      ...category,
      // Enough extra to fill the section after removing stories shown above it.
      items: (await getArticles({ category: category.slug, limit: PER_SECTION + 1 + FEATURED })).items,
    })),
  ]);

  // A story with a photo leads when one of the newest five has it.
  const lead = latest.items.slice(0, 1 + FEATURED).find((item) => item.image_url) ?? latest.items[0];
  if (!lead) {
    return (
      <div className="message">
        <h1>समाचार छिट्टै आउँदैछ</h1>
        <p>नयाँ समाचार प्रकाशित हुनेबित्तिकै यहाँ देखिनेछ।</p>
      </div>
    );
  }
  const rest = latest.items.filter((item) => item !== lead);
  const featured = rest.slice(0, FEATURED);
  const recent = rest.slice(FEATURED);
  const shown = new Set([lead, ...featured].map((item) => item.id));
  const visibleSections = sections
    .map(({ items, ...section }) => ({
      ...section,
      stories: photoFirst(items.filter((item) => !shown.has(item.id)).slice(0, PER_SECTION)),
    }))
    .filter(({ stories }) => stories.length > 0);

  return (
    <>
      {breaking && breaking.id !== lead.id && (
        <Link className="breaking" href={`/news/${breaking.id}`}>
          <strong>ब्रेकिङ</strong> <span>{breaking.headline}</span>
        </Link>
      )}
      <div className={`top-stories${featured.length ? "" : " single"}`}>
        <StoryCard article={lead} variant="lead" breaking={breaking?.id === lead.id} />
        {featured.length > 0 && (
          <div className="top-side">
            {featured.map((item) => <StoryCard key={item.id} article={item} variant="row" />)}
          </div>
        )}
      </div>
      <div className="with-aside">
        <div className="home-sections">
          {visibleSections.map(({ slug, name, stories }, index) => (
            <section key={slug} aria-labelledby={`section-${slug}`}>
              <div className="section-title">
                <h2 id={`section-${slug}`}><Link href={`/category/${slug}`}>{name}</Link></h2>
                <Link href={`/category/${slug}`} aria-label={`${name}का सबै समाचार`}>सबै <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
              {index % 2 === 1 && stories.length >= 3 ? (
                <div className="story-grid">
                  {stories.slice(0, 3).map((item) => <StoryCard key={item.id} article={item} showCategory={false} />)}
                </div>
              ) : (
                <div className={`section-split${stories.length === 1 ? " single" : ""}`}>
                  <StoryCard article={stories[0]} showCategory={false} />
                  <div>
                    {stories.slice(1).map((item) => <StoryCard key={item.id} article={item} variant="row" showCategory={false} />)}
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>
        <div className="aside">
          {recent.length > 0 && (
            <section aria-labelledby="latest-title" className="latest">
              <div className="section-title"><h2 id="latest-title">ताजा अपडेट</h2></div>
              {recent.map((item) => <StoryCard key={item.id} article={item} variant="line" showCategory={false} />)}
            </section>
          )}
          <MostRead articles={trending} />
        </div>
      </div>
    </>
  );
}
