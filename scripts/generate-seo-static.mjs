/**
 * Writes sitemap.xml into client/public before Vite build.
 * Run: node scripts/generate-seo-static.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "client", "public", "sitemap.xml");

const SITE_URL = (process.env.VITE_SITE_URL || "https://techantmedia.com").replace(/\/$/, "");

const GALLERY_SLUGS = [
  "wedding",
  "traditional",
  "engagement",
  "couples",
  "ladies",
  "gents",
  "kids-family",
  "maternity",
  "graduation",
  "corporate",
  "studio",
  "black-white",
  "fashion",
  "events",
  "product",
  "lifestyle",
];

const CONTRACT_SLUGS = ["photography-videography", "vixen-release"];

// Photography-first ordering and priorities. Development / NCLEX tutoring stay listed
// but are secondary (priority 0.3), as is the privacy policy.
const ENTRIES = [
  { path: "/", priority: "1.0" },
  { path: "/photography", priority: "0.9" },
  { path: "/contact", priority: "0.8" },
  { path: "/livestream", priority: "0.8" },
  { path: "/portfolio", priority: "0.7" },
  { path: "/photography/contracts", priority: "0.7" },
  ...GALLERY_SLUGS.map((s) => ({ path: `/photography/gallery/${s}`, priority: "0.7" })),
  ...CONTRACT_SLUGS.map((s) => ({ path: `/photography/contracts/${s}`, priority: "0.6" })),
  { path: "/privacy", priority: "0.3" },
  { path: "/development", priority: "0.3" },
  { path: "/tutoring", priority: "0.3" },
  { path: "/nclex-platform", priority: "0.3" },
  { path: "/developer-portfolio", priority: "0.3" },
];

const lastmod = new Date().toISOString().slice(0, 10);

const urls = ENTRIES.map(
  ({ path: p, priority }) => `  <url>
    <loc>${SITE_URL}${p}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${p === "/" ? "weekly" : "monthly"}</changefreq>
    <priority>${priority}</priority>
  </url>`,
).join("\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, xml, "utf8");
console.log(`[seo] Wrote ${ENTRIES.length} URLs to client/public/sitemap.xml`);
