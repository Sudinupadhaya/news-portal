"use client";

import { useSyncExternalStore } from "react";
import type { ArticleSummary } from "./news";

const KEY = "newsnepal-saved-articles";
const CHANGE = "newsnepal-saved-change";
const EMPTY: ArticleSummary[] = [];

let cachedRaw: string | null = null;
let cachedList: ArticleSummary[] = EMPTY;

function read(): ArticleSummary[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cachedList; // Storage is blocked; keep this visit's list in memory.
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed: unknown = JSON.parse(raw ?? "[]");
      cachedList = Array.isArray(parsed) ? parsed : EMPTY;
    } catch {
      cachedList = EMPTY;
    }
  }
  return cachedList;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

/** Saved articles, or null while the server-rendered page is hydrating. */
export function useSavedArticles(): ArticleSummary[] | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function toggleSaved(article: ArticleSummary) {
  const current = read();
  const next = current.some((item) => item.id === article.id)
    ? current.filter((item) => item.id !== article.id)
    : [article, ...current];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    cachedList = next;
  }
  window.dispatchEvent(new Event(CHANGE));
}
