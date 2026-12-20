"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Bookmark, House, LayoutGrid, Search } from "lucide-react";
import { CATEGORIES } from "@/lib/site";

const SECTIONS = [
  { href: "/", name: "गृहपृष्ठ" },
  ...CATEGORIES.map(({ slug, name }) => ({ href: `/category/${slug}`, name })),
];

export function SectionNav() {
  const pathname = usePathname();
  const list = useRef<HTMLDivElement>(null);

  // On phones the bar scrolls sideways; keep the open section in view.
  useEffect(() => {
    const bar = list.current;
    const active = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && active) {
      bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    }
  }, [pathname]);

  return (
    <nav className="section-nav" aria-label="समाचार खण्ड">
      <div className="container section-nav-list" ref={list}>
        {SECTIONS.map(({ href, name }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
            {name}
          </Link>
        ))}
      </div>
    </nav>
  );
}

const TABS = [
  { href: "/", name: "गृहपृष्ठ", Icon: House },
  { href: "/category", name: "खण्ड", Icon: LayoutGrid },
  { href: "/search", name: "खोज", Icon: Search },
  { href: "/saved", name: "सेभ", Icon: Bookmark },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="bottom-nav" aria-label="मुख्य मेनु">
      {TABS.map(({ href, name, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
