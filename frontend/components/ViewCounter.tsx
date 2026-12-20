"use client";

import { useEffect } from "react";

/** Counts one read per article per browser session, for the most-read list. */
export function ViewCounter({ id }: { id: number }) {
  useEffect(() => {
    const key = `viewed-${id}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage is blocked; still count the read.
    }
    fetch(`/api/articles/${id}/view`, { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
