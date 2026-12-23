/** Canonical production origin — override with VITE_SITE_URL for staging. */
export const SITE_URL = (
  (import.meta.env.VITE_SITE_URL as string | undefined) || "https://techantmedia.com"
).replace(/\/$/, "");

export const SITE_NAME = "TechantMedia";
export const SITE_OWNER = "Hannington Kuria Njuguna";
/** Branded 1200×630 photography-first share image for WhatsApp / Instagram / Google link previews. */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/brand/og-techantmedia.png`;
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE_ALT = "TechantMedia — Photography & Videography in Nairobi, Kenya";
export const DEFAULT_LOCALE = "en_KE";
