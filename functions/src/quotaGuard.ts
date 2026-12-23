import * as admin from "firebase-admin";
import * as crypto from "crypto";

/**
 * Rate limits & daily caps — protect against abuse and billing spikes.
 *
 * Layers:
 *  1. Per-IP hourly cap on every /api request (generous, so admin bulk uploads are never blocked).
 *  2. Stricter per-IP hourly caps on public, unauthenticated writes (lead forms, inspo boards)
 *     and on simulation PIN redemption (brute-force protection).
 *  3. Site-wide hourly cap on public writes, which holds even if a client spoofs its IP.
 *  4. Daily API read/write budgets and a daily egress budget (billing backstops).
 */

/** Daily caps — protect against billing spikes. */
export const MAX_DAILY_EGRESS_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB
export const MAX_DAILY_FIRESTORE_READS = 50_000;
export const MAX_DAILY_FIRESTORE_WRITES = 20_000;

/** Per-IP hourly caps. */
export const MAX_REQUESTS_PER_IP_PER_HOUR = 1_200;
export const MAX_PUBLIC_WRITES_PER_IP_PER_HOUR = 10;
export const MAX_PIN_REDEEMS_PER_IP_PER_HOUR = 10;
/** Site-wide hourly cap for public writes (IP-independent backstop). */
export const MAX_PUBLIC_WRITES_GLOBAL_PER_HOUR = 200;

export type RateLimitClass = "general" | "public-write" | "pin-redeem";

const CRAWLER_UA =
  /GPTBot|ChatGPT-User|OAI-SearchBot|PerplexityBot|anthropic-ai|ClaudeBot|Claude-Web|Google-Extended|Bytespider|CCBot|Amazonbot|SemrushBot|AhrefsBot|DotBot|PetalBot|MJ12bot|Baiduspider|YandexBot|facebookexternalhit|meta-externalagent|Applebot-Extended|cohere-ai|Diffbot|Scrapy|python-requests|curl\/|wget\/|Go-http-client|HeadlessChrome|Puppeteer|Playwright|PhantomJS|ia_archiver/i;

type QuotaDoc = {
  egressBytes?: number;
  firestoreReads?: number;
  firestoreWrites?: number;
  publicWrites?: Record<string, number>;
};

function ensureAdmin() {
  if (!admin.apps.length) admin.initializeApp();
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function currentHourKey(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 13)}`; // YYYY-MM-DDTHH
}

function normalizeIp(ip: string): string {
  return ip.replace(/^::ffff:/i, "").trim();
}

/**
 * Best-effort client IP.
 *
 * - Direct calls to the Cloud Functions (Cloud Run) URL: the LAST X-Forwarded-For entry is the
 *   address Cloud Run itself observed and cannot be spoofed by the caller.
 * - Calls through the Firebase Hosting /api/** rewrite: Hosting (Fastly) forwards the visitor IP in
 *   Fastly-Client-IP, and the last X-Forwarded-For entry is the Fastly edge. Use Fastly-Client-IP
 *   when the request carries Firebase Hosting's x-fh-requested-host marker.
 *
 * Header-derived IPs can be forged by a caller that reaches the function URL directly, so public
 * writes also have the site-wide hourly cap below, which does not depend on IP.
 */
export function clientIp(req: { headers?: Record<string, unknown>; ip?: string }): string {
  const headers = req.headers ?? {};
  const fwd = String(headers["x-forwarded-for"] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const last = fwd.length ? fwd[fwd.length - 1]! : "";
  const viaHosting = Boolean(headers["x-fh-requested-host"]);
  const fastly = String(headers["fastly-client-ip"] ?? "").trim();
  if (viaHosting && fastly) return normalizeIp(fastly);
  if (last) return normalizeIp(last);
  return normalizeIp(String(req.ip ?? "unknown")) || "unknown";
}

export function userAgent(req: { headers?: Record<string, unknown> }): string {
  return String(req.headers?.["user-agent"] ?? "");
}

export function isBlockedCrawler(req: { headers?: Record<string, unknown> }): boolean {
  return CRAWLER_UA.test(userAgent(req));
}

function quotaRef() {
  ensureAdmin();
  // Kept under system/apiQuota/* which Firestore rules deny to all clients.
  return admin.firestore().doc(`system/apiQuota/${todayKey()}/days/summary`);
}

function ipBucketRef(kind: string, ip: string) {
  ensureAdmin();
  const hash = crypto.createHash("sha256").update(`${kind}|${ip}`).digest("hex").slice(0, 40);
  return admin.firestore().doc(`system/apiQuota/${todayKey()}/ipBuckets/${hash}`);
}

function dailyDocRef() {
  ensureAdmin();
  // Legacy single daily doc (kept for the egress budget, which reserveEgress writes here).
  return admin.firestore().doc(`system/apiQuota/${todayKey()}`);
}

export type QuotaCheckResult =
  | { ok: true }
  | { ok: false; status: 429 | 403; message: string; retryAfterSeconds?: number };

function secondsToNextHour(): number {
  const now = new Date();
  return Math.max(1, 3600 - (now.getUTCMinutes() * 60 + now.getUTCSeconds()));
}

/** Gate API traffic: per-IP hourly caps + public-write caps + daily read/write budgets. */
export async function checkApiQuota(
  req: { headers?: Record<string, unknown>; ip?: string; method?: string },
  opts: { isWrite?: boolean; blockCrawlers?: boolean; rateClass?: RateLimitClass } = {},
): Promise<QuotaCheckResult> {
  if (opts.blockCrawlers && isBlockedCrawler(req)) {
    return { ok: false, status: 403, message: "Automated crawlers are not permitted on this endpoint." };
  }

  const ip = clientIp(req);
  const hour = currentHourKey();
  const isWrite = opts.isWrite === true;
  const rateClass: RateLimitClass = opts.rateClass ?? "general";

  try {
    const db = admin.firestore();
    const result = await db.runTransaction(async (tx) => {
      const generalRef = ipBucketRef("general", ip);
      const classRef = rateClass === "general" ? null : ipBucketRef(rateClass, ip);
      const summaryRef = quotaRef();
      const legacyRef = dailyDocRef();

      const [generalSnap, classSnap, summarySnap, legacySnap] = await Promise.all([
        tx.get(generalRef),
        classRef ? tx.get(classRef) : Promise.resolve(null),
        tx.get(summaryRef),
        tx.get(legacyRef),
      ]);

      const bump = (snap: FirebaseFirestore.DocumentSnapshot | null) => {
        const d = snap?.exists ? (snap.data() as { hour?: string; count?: number }) : undefined;
        return d && d.hour === hour ? Number(d.count ?? 0) + 1 : 1;
      };

      const generalCount = bump(generalSnap);
      if (generalCount > MAX_REQUESTS_PER_IP_PER_HOUR) {
        return { ok: false as const, status: 429 as const, message: "Too many requests from this IP. Try again later.", retryAfterSeconds: secondsToNextHour() };
      }

      let classCount = 0;
      if (classRef) {
        classCount = bump(classSnap);
        const max = rateClass === "pin-redeem" ? MAX_PIN_REDEEMS_PER_IP_PER_HOUR : MAX_PUBLIC_WRITES_PER_IP_PER_HOUR;
        if (classCount > max) {
          return {
            ok: false as const,
            status: 429 as const,
            message:
              rateClass === "pin-redeem"
                ? "Too many PIN attempts. Try again later."
                : "Too many submissions from this connection. Please try again later or message us on WhatsApp.",
            retryAfterSeconds: secondsToNextHour(),
          };
        }
      }

      const summary = (summarySnap.exists ? (summarySnap.data() as QuotaDoc) : {}) ?? {};
      const legacy = (legacySnap.exists ? (legacySnap.data() as QuotaDoc) : {}) ?? {};
      // Include legacy counters written earlier today by the previous implementation.
      const firestoreReads = Number(summary.firestoreReads ?? 0) + (summarySnap.exists ? 0 : Number(legacy.firestoreReads ?? 0));
      const firestoreWrites = Number(summary.firestoreWrites ?? 0) + (summarySnap.exists ? 0 : Number(legacy.firestoreWrites ?? 0));

      const nextReads = firestoreReads + 1;
      if (nextReads > MAX_DAILY_FIRESTORE_READS) {
        return {
          ok: false as const,
          status: 429 as const,
          message: "Daily API read quota reached. Resets at midnight UTC.",
        };
      }

      let nextWrites = firestoreWrites;
      if (isWrite) {
        nextWrites += 1;
        if (nextWrites > MAX_DAILY_FIRESTORE_WRITES) {
          return {
            ok: false as const,
            status: 429 as const,
            message: "Daily API write quota reached. Resets at midnight UTC.",
          };
        }
      }

      const publicWrites = { ...(summary.publicWrites ?? {}) };
      if (rateClass === "public-write") {
        const n = Number(publicWrites[hour] ?? 0) + 1;
        if (n > MAX_PUBLIC_WRITES_GLOBAL_PER_HOUR) {
          return {
            ok: false as const,
            status: 429 as const,
            message: "The studio is receiving a lot of submissions right now. Please try again later or message us on WhatsApp.",
            retryAfterSeconds: secondsToNextHour(),
          };
        }
        // Keep only the current hour to bound doc size.
        for (const k of Object.keys(publicWrites)) if (k !== hour) delete publicWrites[k];
        publicWrites[hour] = n;
      }

      const expireAt = admin.firestore.Timestamp.fromMillis(Date.now() + 3 * 24 * 3600 * 1000);
      tx.set(generalRef, { hour, count: generalCount, kind: "general", expireAt }, { merge: true });
      if (classRef) tx.set(classRef, { hour, count: classCount, kind: rateClass, expireAt }, { merge: true });
      tx.set(
        summaryRef,
        {
          firestoreReads: nextReads,
          firestoreWrites: nextWrites,
          publicWrites,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      return { ok: true as const };
    });
    return result;
  } catch {
    // Fail open for authenticated admin flows if quota doc fails — still rate-limit crawlers above.
    return { ok: true };
  }
}

/** Reserve egress budget before streaming (redirects should not call this). */
export async function reserveEgress(bytes: number): Promise<QuotaCheckResult> {
  if (!Number.isFinite(bytes) || bytes <= 0) return { ok: true };
  try {
    return await admin.firestore().runTransaction(async (tx) => {
      const ref = dailyDocRef();
      const snap = await tx.get(ref);
      const data = (snap.exists ? (snap.data() as QuotaDoc) : {}) ?? {};
      const egressBytes = Number(data.egressBytes ?? 0);
      const next = egressBytes + bytes;
      if (next > MAX_DAILY_EGRESS_BYTES) {
        return {
          ok: false as const,
          status: 429 as const,
          message: "Daily download bandwidth quota reached. Resets at midnight UTC.",
        };
      }
      tx.set(ref, { egressBytes: next, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return { ok: true as const };
    });
  } catch {
    return { ok: true };
  }
}

export function redirectToExternal(res: any, url: string): void {
  res.set("Cache-Control", "public, max-age=3600");
  res.redirect(302, url);
}
