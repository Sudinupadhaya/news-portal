import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CATEGORIES } from "@/lib/site";

export const metadata: Metadata = { title: "समाचार खण्ड", alternates: { canonical: "/category" } };

export default function CategoriesPage() {
  return (
    <>
      <h1 className="page-title">समाचार खण्ड</h1>
      <nav className="category-list" aria-label="सबै खण्ड">
        {CATEGORIES.map(({ slug, name }) => (
          <Link key={slug} href={`/category/${slug}`}>{name} <ChevronRight size={20} aria-hidden="true" /></Link>
        ))}
      </nav>
    </>
  );
}
