import type { Metadata } from "next";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "सम्पर्क", alternates: { canonical: "/contact" } };

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const { article } = await searchParams;
  // The article page links here so a reader can report a mistake in it.
  const id = typeof article === "string" && /^[1-9]\d{0,17}$/.test(article) ? article : null;
  return <ContactForm subject={id ? `समाचार #${id} मा गल्ती` : undefined} />;
}
