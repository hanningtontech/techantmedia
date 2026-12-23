/**
 * Google Ads / GA4 conversion tracking + ad attribution (UTM & gclid) for TechantMedia.
 *
 * Env (Vite, build-time):
 *  - VITE_GA_MEASUREMENT_ID          GA4 Measurement ID (G-...), falls back to VITE_FIREBASE_MEASUREMENT_ID
 *  - VITE_GOOGLE_ADS_ID              Google Ads tag ID (AW-...)
 *  - VITE_GOOGLE_ADS_LEAD_LABEL      Conversion label for Shoot Brief / Quick Note leads
 *  - VITE_GOOGLE_ADS_WHATSAPP_LABEL  Conversion label for WhatsApp clicks
 *
 * Everything is a safe no-op when the IDs are not configured, so the site works unchanged
 * until the Google Ads account exists and the IDs are added to .env.
 */

type GtagArgs = [command: string, ...rest: unknown[]];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: GtagArgs) => void;
  }
}

export type LeadAttribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
  landing_path?: string;
  captured_at?: string;
};

const ATTRIBUTION_STORAGE_KEY = "techantmedia-ad-attribution-v1";
const ATTRIBUTION_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
] as const;
const MAX_VALUE_LENGTH = 200;

function envValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const GA_MEASUREMENT_ID =
  envValue(import.meta.env.VITE_GA_MEASUREMENT_ID) || envValue(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID);
const GOOGLE_ADS_ID = envValue(import.meta.env.VITE_GOOGLE_ADS_ID);
const GOOGLE_ADS_LEAD_LABEL = envValue(import.meta.env.VITE_GOOGLE_ADS_LEAD_LABEL);
const GOOGLE_ADS_WHATSAPP_LABEL = envValue(import.meta.env.VITE_GOOGLE_ADS_WHATSAPP_LABEL);

let bootStarted = false;
let memoryAttribution: LeadAttribution | null = null;

function clean(value: string | null | undefined, max = MAX_VALUE_LENGTH): string | undefined {
  const v = (value ?? "").trim();
  return v ? v.slice(0, max) : undefined;
}

function hasAttributionSignal(a: LeadAttribution | null | undefined): a is LeadAttribution {
  if (!a) return false;
  return ATTRIBUTION_PARAMS.some((k) => Boolean(a[k]));
}

function readStoredAttribution(): LeadAttribution | null {
  if (memoryAttribution) return memoryAttribution;
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LeadAttribution;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredAttribution(a: LeadAttribution) {
  memoryAttribution = a;
  try {
    window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(a));
  } catch {
    // sessionStorage may be unavailable (private mode); keep in-memory copy
  }
}

/** Capture UTM / gclid from the current URL. First non-empty attribution wins for the session. */
function captureAttribution() {
  if (typeof window === "undefined") return;
  try {
    const existing = readStoredAttribution();
    if (hasAttributionSignal(existing)) return;

    const params = new URLSearchParams(window.location.search);
    const next: LeadAttribution = {};
    for (const key of ATTRIBUTION_PARAMS) {
      const v = clean(params.get(key));
      if (v) next[key] = v;
    }
    if (!hasAttributionSignal(next)) return;
    next.landing_path = clean(window.location.pathname + window.location.search, 500);
    next.captured_at = new Date().toISOString();
    writeStoredAttribution(next);
  } catch {
    // never break the page for attribution
  }
}

/** Returns the captured ad attribution for this session, or undefined when the visitor arrived without ad/UTM params. */
export function getLeadAttribution(): LeadAttribution | undefined {
  if (typeof window === "undefined") return undefined;
  captureAttribution();
  const stored = readStoredAttribution();
  if (!hasAttributionSignal(stored)) return undefined;
  const out: LeadAttribution = {};
  for (const [k, v] of Object.entries(stored)) {
    if (typeof v === "string" && v) (out as Record<string, string>)[k] = v;
  }
  return out;
}

function ensureGtag(): ((...args: GtagArgs) => void) | null {
  if (typeof window === "undefined") return null;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    // gtag.js requires the Arguments object (not a plain array) to be pushed.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
  return window.gtag;
}

function injectGtagScript(id: string) {
  const selector = 'script[src*="googletagmanager.com/gtag/js"]';
  if (document.querySelector(selector)) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Call once on app boot: captures attribution and loads Google tag when a GA4 or Ads ID is configured. */
export function initAdTracking() {
  if (typeof window === "undefined" || bootStarted) return;
  bootStarted = true;

  captureAttribution();

  const primaryId = GA_MEASUREMENT_ID || GOOGLE_ADS_ID;
  if (!primaryId) return;

  try {
    const gtag = ensureGtag();
    if (!gtag) return;
    injectGtagScript(primaryId);
    gtag("js", new Date());
    if (GA_MEASUREMENT_ID) gtag("config", GA_MEASUREMENT_ID);
    if (GOOGLE_ADS_ID) gtag("config", GOOGLE_ADS_ID);
  } catch {
    /* tracking is optional */
  }
}

function sendEvent(name: string, params: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (!GA_MEASUREMENT_ID && !GOOGLE_ADS_ID) return;
  try {
    const gtag = ensureGtag();
    if (!gtag) return;
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") cleaned[k] = v;
    }
    gtag("event", name, cleaned);
  } catch {
    /* tracking is optional */
  }
}

function sendAdsConversion(label: string, valueKes?: number) {
  if (!GOOGLE_ADS_ID || !label) return;
  sendEvent("conversion", {
    send_to: `${GOOGLE_ADS_ID}/${label}`,
    ...(typeof valueKes === "number" && Number.isFinite(valueKes) && valueKes > 0
      ? { value: valueKes, currency: "KES" }
      : {}),
  });
}

function attributionParams(): Record<string, unknown> {
  const a = getLeadAttribution();
  if (!a) return {};
  return {
    campaign_source: a.utm_source,
    campaign_medium: a.utm_medium,
    campaign_name: a.utm_campaign,
  };
}

/** Shoot Brief submitted on /contact. */
export function trackShootBriefLead(input: {
  serviceType?: string;
  packageTitle?: string;
  valueKes?: number;
} = {}) {
  sendEvent("generate_lead", {
    method: "shoot_brief",
    service_type: input.serviceType,
    package_title: input.packageTitle,
    ...(typeof input.valueKes === "number" && Number.isFinite(input.valueKes) && input.valueKes > 0
      ? { value: input.valueKes, currency: "KES" }
      : {}),
    ...attributionParams(),
  });
  sendAdsConversion(GOOGLE_ADS_LEAD_LABEL, input.valueKes);
}

/** Quick Note sent from the "Talk to us" dialog. */
export function trackQuickNoteLead() {
  sendEvent("generate_lead", {
    method: "quick_note",
    ...attributionParams(),
  });
  sendAdsConversion(GOOGLE_ADS_LEAD_LABEL);
}

/** Visitor tapped a WhatsApp chat button. */
export function trackWhatsAppClick(source: string) {
  sendEvent("contact", {
    method: "whatsapp",
    source,
    ...attributionParams(),
  });
  sendAdsConversion(GOOGLE_ADS_WHATSAPP_LABEL);
}

/** Human-friendly label for the Studio Inbox badge, e.g. "Google Ads · wedding-nairobi". */
export function describeLeadAttribution(a: LeadAttribution | null | undefined): string | null {
  if (!hasAttributionSignal(a)) return null;
  const src = (a.utm_source ?? "").toLowerCase();
  const medium = (a.utm_medium ?? "").toLowerCase();
  let channel: string;
  if (a.gclid || ((src === "google" || src === "google_ads" || src === "googleads") && /cpc|ppc|paid/.test(medium))) {
    channel = "Google Ads";
  } else if (a.utm_source) {
    channel = a.utm_source + (a.utm_medium ? ` / ${a.utm_medium}` : "");
  } else {
    channel = "Campaign";
  }
  return a.utm_campaign ? `${channel} · ${a.utm_campaign}` : channel;
}
