/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string;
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
