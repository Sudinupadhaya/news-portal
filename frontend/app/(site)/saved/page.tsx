import type { Metadata } from "next";
import { SavedList } from "./SavedList";

export const metadata: Metadata = { title: "सेभ गरिएका समाचार", robots: { index: false } };

export default function SavedPage() {
  return (
    <>
      <h1 className="page-title">सेभ गरिएका समाचार</h1>
      <SavedList />
    </>
  );
}
