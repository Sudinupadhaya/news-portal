"use client";

import { SaveButton } from "@/components/ArticleActions";
import { StoryCard } from "@/components/StoryCard";
import { useSavedArticles } from "@/lib/saved";

export function SavedList() {
  const saved = useSavedArticles();
  if (saved === null) return null;
  if (saved.length === 0) {
    return <p className="page-note">अहिलेसम्म कुनै समाचार सेभ गरिएको छैन। समाचारभित्रको “सेभ गर्नुहोस्” थिचेपछि यहाँ देखिन्छ।</p>;
  }
  return (
    <div className="story-grid">
      {saved.map((article) => (
        <div key={article.id} className="saved-item">
          <StoryCard article={article} />
          <SaveButton article={article} />
        </div>
      ))}
    </div>
  );
}
