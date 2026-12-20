"use client";

import { useEffect } from "react";

export default function SiteError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="message" role="alert">
      <h1>समाचार खोल्न सकिएन</h1>
      <p>केही समस्या आयो। एकछिनपछि फेरि प्रयास गर्नुहोस्।</p>
      <button type="button" className="button" onClick={() => window.location.reload()}>फेरि प्रयास गर्नुहोस्</button>
    </div>
  );
}
