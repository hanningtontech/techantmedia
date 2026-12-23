import { useEffect } from "react";

/**
 * Background image preloading so gallery photos are already in the browser cache
 * (and decoded) before the visitor scrolls to them — no black patches on scroll.
 */

const warmed = new Set<string>();
const inflight = new Map<string, Promise<void>>();

function loadOne(url: string): Promise<void> {
  if (warmed.has(url)) return Promise.resolve();
  const existing = inflight.get(url);
  if (existing) return existing;

  const p = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    const done = () => {
      warmed.add(url);
      inflight.delete(url);
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = () => {
      inflight.delete(url);
      resolve();
    };
    img.src = url;
  });
  inflight.set(url, p);
  return p;
}

/**
 * Fetch + decode the given URLs in parallel batches (default 6 at a time).
 * Returns a cancel function that stops scheduling further batches.
 */
export function preloadImages(
  urls: ReadonlyArray<string | null | undefined>,
  options: { batchSize?: number } = {},
): () => void {
  const batchSize = Math.max(1, options.batchSize ?? 6);
  const list = Array.from(new Set(urls.filter((u): u is string => typeof u === "string" && u.length > 0))).filter(
    (u) => !warmed.has(u),
  );
  let cancelled = false;

  if (!list.length || typeof window === "undefined") return () => undefined;

  const run = async () => {
    for (let i = 0; i < list.length && !cancelled; i += batchSize) {
      await Promise.all(list.slice(i, i + batchSize).map(loadOne));
    }
  };

  // Start right away on mount; defer only to the next macrotask so the first paint isn't blocked.
  const timer = window.setTimeout(() => {
    void run();
  }, 0);

  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}

/** React hook: preload the given URLs whenever the list changes. */
export function usePreloadImages(urls: ReadonlyArray<string | null | undefined>, batchSize = 6): void {
  const key = urls.filter(Boolean).join("\n");
  useEffect(() => {
    if (!key) return;
    return preloadImages(key.split("\n"), { batchSize });
  }, [key, batchSize]);
}
