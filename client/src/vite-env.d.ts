/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string;
  /** Optional GA4 Measurement ID (G-...) for ads/analytics tracking; falls back to VITE_FIREBASE_MEASUREMENT_ID. */
  readonly VITE_GA_MEASUREMENT_ID?: string;
  /** Optional Google Ads tag ID (AW-...). */
  readonly VITE_GOOGLE_ADS_ID?: string;
  /** Optional Google Ads conversion label for Shoot Brief / Quick Note leads. */
  readonly VITE_GOOGLE_ADS_LEAD_LABEL?: string;
  /** Optional Google Ads conversion label for WhatsApp clicks. */
  readonly VITE_GOOGLE_ADS_WHATSAPP_LABEL?: string;
  readonly VITE_NCLEX_APP_URL?: string;
  readonly VITE_SITE_URL?: string;
  readonly VITE_LIVESTREAM_HLS_URL?: string;
  readonly VITE_LIVESTREAM_RTMP_URL?: string;
  readonly VITE_LIVESTREAM_ALLOWED_HOSTS?: string;
  /** Optional override for the Cloudflare media CDN origin (default https://media.techantmedia.com). */
  readonly VITE_MEDIA_CDN_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module "mammoth/mammoth.browser" {
  export function extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string }>;
}
