"use client";

import { useState } from "react";
import { Bookmark, Share2 } from "lucide-react";
import type { ArticleSummary } from "@/lib/news";
import { toggleSaved, useSavedArticles } from "@/lib/saved";

export function SaveButton({ article }: { article: ArticleSummary }) {
  const saved = useSavedArticles()?.some((item) => item.id === article.id) ?? false;
  return (
    <button type="button" className="action" aria-pressed={saved} onClick={() => toggleSaved(article)}>
      <Bookmark size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      {saved ? "सेभ भयो" : "सेभ गर्नुहोस्"}
    </button>
  );
}

export function ArticleActions({ article }: { article: ArticleSummary }) {
  const [notice, setNotice] = useState("");

  async function share() {
    const url = `${window.location.origin}/news/${article.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: article.headline, url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice("लिङ्क कपी भयो");
        window.setTimeout(() => setNotice(""), 2500);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice("सेयर गर्न सकिएन");
    }
  }

  return (
    <div className="article-actions">
      <button type="button" className="action" onClick={share}>
        <Share2 size={18} aria-hidden="true" /> सेयर गर्नुहोस्
      </button>
      <SaveButton article={article} />
      <span role="status">{notice}</span>
    </div>
  );
}
