import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { nepaliDigits } from "@/lib/dates";

export function parsePage(value: string | string[] | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}

type Props = { page: number; total: number; pageSize: number; href: (page: number) => string };

export function Pagination({ page, total, pageSize, href }: Props) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="पृष्ठ">
      {page > 1 ? <Link href={href(page - 1)}><ArrowLeft size={18} aria-hidden="true" /> नयाँ</Link> : <span />}
      <span>पृष्ठ {nepaliDigits(page)} / {nepaliDigits(pages)}</span>
      {page < pages ? <Link href={href(page + 1)}>पुराना <ArrowRight size={18} aria-hidden="true" /></Link> : <span />}
    </nav>
  );
}
