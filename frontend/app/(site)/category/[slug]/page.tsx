import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pagination, parsePage } from "@/components/Pagination";
import { StoryCard } from "@/components/StoryCard";
import { getArticles } from "@/lib/news";
import { categoryName } from "@/lib/site";

const PAGE_SIZE = 18;

export async function generateMetadata({ params, searchParams }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const name = categoryName(slug);
  if (!name) return { title: "खण्ड भेटिएन" };
  const page = parsePage((await searchParams).page);
  return {
    title: name,
    description: `${name}सम्बन्धी ताजा समाचार`,
    alternates: { canonical: page > 1 ? `/category/${slug}?page=${page}` : `/category/${slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const name = categoryName(slug);
  if (!name) notFound();

  const page = parsePage((await searchParams).page);
  const { items, total } = await getArticles({ category: slug, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  if (items.length === 0 && page > 1) notFound();

  return (
    <>
      <h1 className="page-title">{name}</h1>
      {items.length === 0 ? (
        <p className="page-note">यस खण्डमा अहिले समाचार छैन।</p>
      ) : (
        <div className="story-grid">
          {items.map((item) => <StoryCard key={item.id} article={item} showCategory={false} />)}
        </div>
      )}
      <Pagination page={page} total={total} pageSize={PAGE_SIZE} href={(target) => `/category/${slug}?page=${target}`} />
    </>
  );
}
