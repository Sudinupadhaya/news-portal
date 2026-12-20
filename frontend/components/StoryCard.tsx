import Link from "next/link";
import { timeAgo } from "@/lib/dates";
import type { ArticleSummary } from "@/lib/news";
import { categoryName } from "@/lib/site";
import { StoryImage } from "./StoryImage";

type Props = {
  article: ArticleSummary;
  /** lead: top story. card: photo above text. row: text beside a small photo. line: text only. */
  variant?: "lead" | "card" | "row" | "line";
  showCategory?: boolean;
  breaking?: boolean;
};

export function StoryCard({ article, variant = "card", showCategory = true, breaking = false }: Props) {
  const Heading = variant === "lead" ? "h1" : "h3";
  const category = showCategory ? categoryName(article.category) : null;
  const withSummary = variant === "lead" || variant === "card";

  return (
    <article className={`story story-${variant}`}>
      {variant !== "line" && <StoryImage src={article.image_url} priority={variant === "lead"} />}
      <div className="story-text">
        {breaking && <strong className="breaking-label">ब्रेकिङ</strong>}
        {category && <span className="story-category">{category}</span>}
        <Heading>
          <Link href={`/news/${article.id}`}>{article.headline}</Link>
        </Heading>
        {withSummary && article.summary && <p>{article.summary}</p>}
        <div className="story-meta">
          <time dateTime={article.published_at} suppressHydrationWarning>{timeAgo(article.published_at)}</time>
          {variant === "lead" && article.source_name && <span>स्रोत: {article.source_name}</span>}
        </div>
      </div>
    </article>
  );
}
