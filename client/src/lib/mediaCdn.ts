/**
 * Cloudflare media CDN helpers.
 *
 * Portfolio / gallery media lives in the public Backblaze B2 bucket
 * `myportofolio-techantmedia` and is stored in Firestore as plain
 * `https://f003.backblazeb2.com/file/myportofolio-techantmedia/...` URLs.
 *
 * `media.techantmedia.com` is a Cloudflare-proxied CNAME to f003.backblazeb2.com
 * with long edge/browser caching and `Access-Control-Allow-Origin: *`.
 * These helpers swap the B2 host for the CDN host when media is read or displayed.
 * Stored Firestore URLs stay unchanged (admin saves restore the B2 host).
 */

const DEFAULT_MEDIA_CDN_ORIGIN = "https://media.techantmedia.com";
const B2_ORIGIN = "https://f003.backblazeb2.com";
const B2_BUCKET = "myportofolio-techantmedia";

function readConfiguredOrigin(): string {
  try {
    const raw = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
      ?.VITE_MEDIA_CDN_ORIGIN;
    const v = typeof raw === "string" ? raw.trim().replace(/\/+$/, "") : "";
    if (/^https?:\/\//i.test(v)) return v;
  } catch {
    /* ignore */
  }
  return DEFAULT_MEDIA_CDN_ORIGIN;
}

/** CDN origin, e.g. https://media.techantmedia.com (override with VITE_MEDIA_CDN_ORIGIN). */
export const MEDIA_CDN_ORIGIN = readConfiguredOrigin();

const B2_URL_RE = new RegExp(
  "^https?://f\\d{3}\\.backblazeb2\\.com(/file/" + B2_BUCKET + "/)",
  "i",
);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?${}()|[\]\\]/g, "\\$&");
}

const CDN_URL_RE = new RegExp("^" + escapeRegExp(MEDIA_CDN_ORIGIN) + "(/file/" + B2_BUCKET + "/)", "i");

/** Rewrite a Backblaze B2 media URL to the Cloudflare media CDN. Other URLs pass through unchanged. */
export function toMediaCdnUrl(url: string): string;
export function toMediaCdnUrl(url: string | undefined | null): string | undefined;
export function toMediaCdnUrl(url: string | undefined | null): string | undefined {
  if (typeof url !== "string" || !url) return url ?? undefined;
  const m = B2_URL_RE.exec(url);
  if (!m) return url;
  return MEDIA_CDN_ORIGIN + url.slice(url.indexOf(m[1]!));
}

/** Convert a CDN URL back to the canonical Backblaze B2 URL (used before persisting admin edits). */
export function fromMediaCdnUrl(url: string): string {
  if (!url) return url;
  const m = CDN_URL_RE.exec(url);
  if (!m) return url;
  return B2_ORIGIN + url.slice(url.indexOf(m[1]!));
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function mapDeep<T>(value: T, fn: (s: string) => string): T {
  if (typeof value === "string") return fn(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => mapDeep(v, fn)) as unknown as T;
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = mapDeep(v, fn);
    return out as unknown as T;
  }
  return value;
}

/** Deep-rewrite every B2 media URL inside plain content objects/arrays (e.g. parsed site content). */
export function rewriteMediaUrlsDeep<T>(value: T): T {
  return mapDeep(value, (s) => toMediaCdnUrl(s));
}

/** Deep-restore canonical B2 URLs before saving content back to Firestore. */
export function restoreB2UrlsDeep<T>(value: T): T {
  return mapDeep(value, fromMediaCdnUrl);
}
