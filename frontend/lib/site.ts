export const SITE_NAME = "NEWSNEPAL";
export const SITE_DESCRIPTION = "नेपाल र विश्वका ताजा समाचार, नेपालीमा।";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const CATEGORIES = [
  { slug: "politics", name: "राजनीति" },
  { slug: "national", name: "समाज" },
  { slug: "business", name: "अर्थतन्त्र" },
  { slug: "international", name: "विश्व" },
  { slug: "sports", name: "खेलकुद" },
  { slug: "entertainment", name: "मनोरञ्जन" },
  { slug: "technology", name: "प्रविधि" },
  { slug: "health", name: "स्वास्थ्य" },
  { slug: "education", name: "शिक्षा" },
  { slug: "science", name: "विज्ञान" },
] as const;

export function categoryName(slug: string | null | undefined): string | null {
  return CATEGORIES.find((category) => category.slug === slug)?.name ?? null;
}
