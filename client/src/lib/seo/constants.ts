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
export const DEFAULT_OG_IMAGE_ALT = "TechantMedia — Photography, Videography, Drone & Livestreaming";
/** Photography-first default description for the homepage and site-wide structured data. */
export const DEFAULT_SITE_DESCRIPTION =
  "TechantMedia is a Kenya-based photography and videography studio offering weddings, events, drone aerials, real estate photography, and live event streaming.";
export const DEFAULT_LOCALE = "en_KE";
