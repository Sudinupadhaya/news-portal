import { API_URL } from "./api";

export type ArticleSummary = {
  id: number;
  headline: string;
  summary: string | null;
  language: string;
  original_url: string;
  published_at: string;
  category: string | null;
  fact_check_status: "pending" | "passed" | "failed";
  image_url: string | null;
  source_name: string | null;
  is_breaking: boolean;
};

export type Article = ArticleSummary & {
  content: string;
  other_sources: { name: string | null; url: string; confirms?: boolean }[];
};

export type ArticleList = {
  items: ArticleSummary[];
  total: number;
  limit: number;
  offset: number;
};

const REVALIDATE_SECONDS = 60;

async function getJson<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API_URL}${path}`, {
    next: { revalidate: REVALIDATE_SECONDS },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`News API responded with ${response.status}`);
  return response.json();
}

export async function getArticles(
  options: { category?: string; q?: string; limit?: number; offset?: number } = {},
): Promise<ArticleList> {
  const query = new URLSearchParams({ language: "ne" });
  for (const [key, value] of Object.entries(options)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const list = await getJson<ArticleList>(`/api/articles/?${query}`);
  if (!list) throw new Error("News API has no article list");
  return list;
}

/** Extras on the homepage: an outage here must not take the page down. */
async function getExtra(path: string): Promise<ArticleSummary[]> {
  try {
    return (await getJson<ArticleSummary[]>(path)) ?? [];
  } catch (error) {
    console.error(`Could not load ${path}`, error);
    return [];
  }
}

export const getBreaking = () => getExtra("/api/articles/breaking?language=ne");
export const getTrending = () => getExtra("/api/articles/trending?language=ne&limit=5");

export async function getArticle(id: string): Promise<Article | null> {
  // The database id is a BIGINT; anything else cannot be an article.
  if (!/^[1-9]\d{0,17}$/.test(id)) return null;
  return getJson<Article>(`/api/articles/${id}?language=ne`);
}

/** Paragraphs of the article text, without the attribution line stored after it. */
export function articleParagraphs(content: string): string[] {
  return content
    .replace(/\n+Source:[^\n]*\s*$/, "")
    .split(/\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
