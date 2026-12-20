import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { BottomNav, SectionNav } from "@/components/SiteNav";
import { formatDate, nepaliDigits } from "@/lib/dates";
import { CATEGORIES } from "@/lib/site";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  await connection(); // The masthead shows today's date.
  const now = new Date();

  return (
    <div className="site">
      <a className="skip-link" href="#content">मुख्य सामग्रीमा जानुहोस्</a>
      <div className="topbar">
        <div className="container">
          <time dateTime={now.toISOString()}>{formatDate(now, { weekday: true })}</time>
          <nav aria-label="सहायक मेनु">
            <Link href="/saved">सेभ गरिएका</Link>
            <Link href="/editorial-policy">सम्पादकीय नीति</Link>
            <Link href="/contact">सम्पर्क</Link>
          </nav>
        </div>
      </div>
      <header className="container masthead">
        <Link href="/" className="brand" aria-label="NEWSNEPAL गृहपृष्ठ">NEWS<span>NEPAL</span></Link>
        <Form action="/search" className="masthead-search" role="search">
          <input type="search" name="q" required maxLength={100} aria-label="समाचार खोज्नुहोस्" placeholder="समाचार खोज्नुहोस्" />
          <button type="submit" aria-label="खोज्नुहोस्"><Search size={19} aria-hidden="true" /></button>
        </Form>
      </header>
      <SectionNav />

      <main id="content" className="container">{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <Link href="/" className="brand">NEWS<span>NEPAL</span></Link>
            <p>समाचारहरू अनुमतिप्राप्त स्रोतबाट AI को सहयोगमा तयार गरिन्छन्। हरेक समाचारमा मूल स्रोतको लिङ्क हुन्छ।</p>
          </div>
          <nav aria-label="खण्डहरू" className="footer-sections">
            {CATEGORIES.map(({ slug, name }) => <Link key={slug} href={`/category/${slug}`}>{name}</Link>)}
          </nav>
          <nav aria-label="हाम्रो बारेमा" className="footer-about">
            <Link href="/editorial-policy">सम्पादकीय नीति</Link>
            <Link href="/contact">सम्पर्क</Link>
            <a href="/rss.xml">RSS</a>
            <Link href="/admin">सम्पादक लगइन</Link>
          </nav>
        </div>
        <p className="container footer-copy">© {nepaliDigits(now.getFullYear())} NEWSNEPAL</p>
      </footer>
      <BottomNav />
    </div>
  );
}
