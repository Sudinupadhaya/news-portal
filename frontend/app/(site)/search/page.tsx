import type { Metadata } from "next";
import Form from "next/form";
import { Search } from "lucide-react";
import { Pagination, parsePage } from "@/components/Pagination";
import { StoryCard } from "@/components/StoryCard";
import { nepaliDigits } from "@/lib/dates";
import { getArticles } from "@/lib/news";

export const metadata: Metadata = { title: "समाचार खोज", robots: { index: false } };

const PAGE_SIZE = 18;

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const page = parsePage(params.page);
  const results = query
    ? await getArticles({ q: query, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })
    : null;

  return (
    <>
      <h1 className="page-title">समाचार खोज</h1>
      <Form action="/search" className="search-form" role="search">
        <input
          key={query} type="search" name="q" defaultValue={query} maxLength={100} required
          autoFocus={!query} aria-label="खोज्ने शब्द" placeholder="शब्द वा विषय लेख्नुहोस्"
        />
        <button type="submit" className="button"><Search size={18} aria-hidden="true" /> खोज्नुहोस्</button>
      </Form>
      {results && (
        <>
          <p className="page-note" role="status">
            {results.total > 0
              ? `“${query}” का ${nepaliDigits(results.total)} समाचार`
              : `“${query}” सँग मिल्ने समाचार भेटिएन। अर्को शब्द प्रयोग गर्नुहोस्।`}
          </p>
          <div className="story-grid">
            {results.items.map((item) => <StoryCard key={item.id} article={item} />)}
          </div>
          <Pagination
            page={page} total={results.total} pageSize={PAGE_SIZE}
            href={(target) => `/search?${new URLSearchParams({ q: query, page: String(target) })}`}
          />
        </>
      )}
    </>
  );
}
