import Link from "next/link";
import type { ArticleSummary } from "@/lib/news";

export function MostRead({ articles }: { articles: ArticleSummary[] }) {
  if (articles.length === 0) return null;
  return (
    <section aria-labelledby="most-read">
      <div className="section-title"><h2 id="most-read">धेरै पढिएका</h2></div>
      <ol className="most-read">
        {articles.map(({ id, headline }) => (
          <li key={id}><Link href={`/news/${id}`}>{headline}</Link></li>
        ))}
      </ol>
    </section>
  );
}
