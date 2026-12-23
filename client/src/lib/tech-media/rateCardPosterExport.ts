/**
 * One-page PNG poster export for a rate-card category.
 *
 * Drawn directly with the Canvas 2D API (no html2canvas): Tailwind v4 emits
 * oklch() colours that html2canvas cannot parse, and a dedicated renderer keeps
 * the poster print-crisp, free of interactive buttons, and fast to download.
 */
import type { RateCardGroup, RateCardPackage } from "@/lib/portfolio/portfolioTypes";
import { packageFeatures, packageIncludes } from "@/lib/tech-media/rateCardUtils";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";

export const RATE_CARD_POSTER_LOGO_SRC = "/brand/techantmedia-logo.png";
export const RATE_CARD_POSTER_SIGNATURE_SRC = "/brand/tmp-films-ke-dark.png";

export type RateCardPosterExportOptions = {
  /** Studio / brand name shown in the header eyebrow. Defaults to "TechantMedia". */
  brandName?: string;
  /** Booking phone shown in the footer. */
  phone?: string;
  /** WhatsApp number (digits or formatted) shown in the footer when different from phone. */
  whatsapp?: string;
  /** Website shown in the footer. Defaults to "techantmedia.com". */
  website?: string;
  /** Device pixel multiplier. Defaults to 2 (retina). */
  scale?: number;
  /** Logical poster width in CSS px. Defaults to 1400. */
  width?: number;
  /** Trigger a browser download. Defaults to true. */
  download?: boolean;
  /** Override the downloaded file name. */
  fileName?: string;
};

type Section = { title: string; lines: string[] };

const C = {
  frame: "#0A0D12",
  sheet: "#10131A",
  card: "#161B26",
  gold: "#D4A853",
  steel: "#3B4A6B",
  ink: "#F5F3EE",
  body: "#D4D4D8",
  muted: "#A1A1AA",
  faint: "#71717A",
  line: "rgba(255,255,255,0.10)",
  goldLine: "rgba(212,168,83,0.38)",
  goldSoft: "rgba(212,168,83,0.10)",
};

const FONT = "'Sora', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";

type Ctx = CanvasRenderingContext2D;

function font(ctx: Ctx, weight: number, size: number) {
  ctx.font = weight + " " + size + "px " + FONT;
}

function setSpacing(ctx: Ctx, px: number) {
  const c = ctx as Ctx & { letterSpacing?: string };
  if ("letterSpacing" in c) c.letterSpacing = px + "px";
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function wrapText(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  const breakLong = (word: string): string[] => {
    if (ctx.measureText(word).width <= maxWidth) return [word];
    const parts: string[] = [];
    let chunk = "";
    for (const ch of word) {
      if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
        parts.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) parts.push(chunk);
    return parts;
  };
  for (const word of words) {
    const next = cur ? cur + " " + word : word;
    if (ctx.measureText(next).width <= maxWidth) {
      cur = next;
      continue;
    }
    if (cur) lines.push(cur);
    const pieces = breakLong(word);
    cur = pieces.pop() ?? "";
    lines.push(...pieces);
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img.naturalWidth ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function waitForFonts() {
  try {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts) return;
    await Promise.all([
      fonts.ready,
      fonts.load("700 40px 'Sora'").catch(() => undefined),
      fonts.load("800 20px 'Sora'").catch(() => undefined),
    ]);
  } catch {
    /* fall back to system fonts */
  }
}

function isAddonGroup(group: RateCardGroup) {
  return /add[-\s]?on|extra|upgrade/i.test(group.label);
}

function featuredIndex(packages: RateCardPackage[]) {
  const flagged = packages.findIndex((p) => p.highlight);
  if (flagged >= 0) return flagged;
  if (packages.length === 3) return 1;
  return -1;
}

/** Mirrors the on-page poster: "LIVE STREAMING" / "Videography:" lines become section headings. */
function toSections(lines: string[], defaultTitle: string): Section[] {
  const sections: Section[] = [];
  let current: Section = { title: defaultTitle, lines: [] };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const colonHeading = /^([A-Za-z][A-Za-z &/'-]{2,28}):\s*$/.exec(line);
    const capsHeading = line.length <= 28 && /^[A-Z][A-Z &/'-]+$/.test(line) && !/\d/.test(line);
    if (colonHeading || capsHeading) {
      if (current.lines.length || sections.length) sections.push(current);
      current = { title: (colonHeading?.[1] ?? line).trim(), lines: [] };
      continue;
    }
    const inline = /^([A-Za-z][A-Za-z &/'-]{2,24}):\s+(.{3,})$/.exec(line);
    if (inline && current.lines.length === 0 && sections.length === 0 && current.title === defaultTitle) {
      current = { title: inline[1]!.trim(), lines: [inline[2]!.trim()] };
      continue;
    }
    current.lines.push(line.replace(/^[•\-–]\s*/, ""));
  }
  if (current.lines.length) sections.push(current);
  return sections.filter((s) => s.lines.length);
}

function packageSections(row: RateCardPackage, group: RateCardGroup): Section[] {
  const sections = [...toSections(packageFeatures(row), "Overview"), ...toSections(packageIncludes(row), "What's Included")];
  const delivery = (row.deliveryNote || "").trim() || (group.deliveryNote || "").trim();
  if (delivery) {
    sections.push({ title: "Delivery", lines: delivery.split(/\n|\s·\s/).map((s) => s.trim()).filter(Boolean) });
  }
  return sections;
}

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "packages"
  );
}

export function rateCardPosterFileName(group: RateCardGroup) {
  const label = (group.label || group.sectionTitle || "packages").trim();
  const slug = slugify(label).replace(/-?packages?$/, "");
  return slug ? "techantmedia-" + slug + "-packages.png" : "techantmedia-packages.png";
}

/* ------------------------------------------------------------------ */
/* Layout model                                                        */
/* ------------------------------------------------------------------ */

type CardLayout = {
  row: RateCardPackage;
  index: number;
  featured: boolean;
  w: number;
  h: number;
  nameLines: string[];
  /** Height of the horizontal title + price row at the top of the card. */
  headH: number;
  nameSize: number;
  nameLineH: number;
  priceText: string;
  priceW: number;
  suffixW: number;
  summaryLines: string[];
  sections: { title: string; items: string[][] }[];
  badge: string | null;
  priceSuffix: string;
};

type AddonRowLayout = { name: string; detailLines: string[]; price: string; suffix: string; h: number };

type Layout = {
  W: number;
  H: number;
  cols: number;
  cards: CardLayout[];
  rows: CardLayout[][];
  addons: AddonRowLayout[];
  addonOnly: boolean;
  headerH: number;
  gridTop: number;
  gridH: number;
  addonTop: number;
  addonH: number;
  footerTop: number;
  titleLines: string[];
  descLines: string[];
};

const FRAME = 22; // outer #0A0D12 frame
const SHEET_PAD_X = 64;
const GAP = 28;

function measureCard(ctx: Ctx, row: RateCardPackage, index: number, featured: boolean, w: number, group: RateCardGroup, addonOnly: boolean): CardLayout {
  const padX = 30;
  const inner = w - padX * 2;
  const priceText = (row.price || "").trim() || "On request";
  const priceSuffix = (row.priceSuffix || "").trim();
  font(ctx, 700, 24);
  const priceW = ctx.measureText(priceText).width;
  font(ctx, 500, 13);
  const suffixW = priceSuffix ? ctx.measureText("/ " + priceSuffix).width + 6 : 0;
  // Keep the title beside the price; shrink the title slightly before breaking a word.
  const nameAvail = inner - priceW - suffixW - 20;
  const words = (row.name.trim() || "Package").split(/\s+/).filter(Boolean);
  let nameSize = 26;
  const longest = () => {
    font(ctx, 700, nameSize);
    return Math.max(...words.map((wd) => ctx.measureText(wd).width));
  };
  while (nameSize > 19 && longest() > nameAvail) nameSize -= 1;
  font(ctx, 700, nameSize);
  const nameLines = wrapText(ctx, row.name.trim() || "Package", nameAvail);
  const nameLineH = Math.round(nameSize * 1.23);
  const headH = Math.max(nameLines.length * nameLineH, 32);

  const detail = (row.detail || "").trim();
  const hasStructured = Boolean(row.features?.length);
  font(ctx, 400, 15);
  const summaryLines = detail && hasStructured && !packageFeatures(row).includes(detail) ? wrapText(ctx, detail, inner) : [];

  const sections = (addonOnly ? [] : packageSections(row, group)).map((s) => {
    font(ctx, 400, 15.5);
    return { title: s.title, items: s.lines.map((l) => wrapText(ctx, l, inner - 20)) };
  });

  let h = 6; // top bar
  h += 30; // padding top
  h += headH;
  h += 18 + 1; // divider under the title row
  if (summaryLines.length) h += 10 + summaryLines.length * 22;
  if (sections.length) {
    h += 22 + 1;
    for (const s of sections) {
      h += 24 + 14 + 7; // gap + heading + underline
      h += 12;
      for (const item of s.items) h += item.length * 23 + 7;
    }
  }
  h += 32; // padding bottom

  const badge = null;
  return {
    row,
    index,
    featured,
    w,
    h,
    nameLines,
    headH,
    nameSize,
    nameLineH,
    priceText,
    priceW,
    suffixW,
    summaryLines,
    sections,
    badge,
    priceSuffix,
  };
}

function buildLayout(
  ctx: Ctx,
  group: RateCardGroup,
  W: number,
  logo: HTMLImageElement | null,
  signature: HTMLImageElement | null,
): Layout {
  const pkgs = group.packages.filter((p) => p.visible !== false);
  const addonOnly = isAddonGroup(group);
  const contentW = W - (FRAME + SHEET_PAD_X) * 2;

  // Header
  const label = (group.label || "").trim() || "Packages";
  const titleText = (/package/i.test(label) ? label : label + " Packages").toUpperCase();
  const logoSize = 112;
  const textLeft = FRAME + SHEET_PAD_X + (logo ? logoSize + 28 : 0);
  const textRight = W - FRAME - SHEET_PAD_X;
  font(ctx, 800, 50);
  const titleLines = wrapText(ctx, titleText, textRight - textLeft);
  const descLines: string[] = [];
  const headerTop = FRAME + 56;
  const leftBlockH = 18 + 12 + titleLines.length * 56 + 10 + 16;
  const headerH = Math.max(logoSize, leftBlockH);
  const headerBottom = headerTop + headerH + 30 + 2; // rule

  const gridTop = headerBottom + 40;
  const cards: CardLayout[] = [];
  const rows: CardLayout[][] = [];
  let gridH = 0;
  let cols = 1;
  const addons: AddonRowLayout[] = [];

  if (!addonOnly) {
    cols = pkgs.length >= 3 && pkgs.length !== 4 ? 3 : pkgs.length === 1 ? 1 : 2;
    const cardW = cols === 1 ? Math.min(contentW, 760) : (contentW - GAP * (cols - 1)) / cols;
    const featured = featuredIndex(pkgs);
    pkgs.forEach((row, i) => cards.push(measureCard(ctx, row, i, i === featured, cardW, group, false)));
    for (let i = 0; i < cards.length; i += cols) rows.push(cards.slice(i, i + cols));
    rows.forEach((r, ri) => {
      const rowH = Math.max(...r.map((c) => c.h));
      r.forEach((c) => (c.h = rowH));
      gridH += rowH + (ri > 0 ? GAP : 0);
    });
  } else {
    // Add-on-only category: render every item as a ledger row.
    for (const row of pkgs) addons.push(measureAddonRow(ctx, row, contentW - 64, true));
  }

  let addonTop = gridTop + gridH;
  let addonH = 0;
  if (addons.length) {
    addonTop = addonOnly ? gridTop : gridTop + gridH + 32;
    addonH = 6 + 30 + 16 + 14 + 8;
    for (const a of addons) addonH += a.h;
    addonH += 14;
  }

  const bodyBottom = addons.length ? addonTop + addonH : gridTop + gridH;
  const footnoteLines = (group.footnote || "").trim() ? 1 : 0;
  const footerTop = bodyBottom + 40 + (footnoteLines ? 34 : 0);
  const H = footerTop + 1 + 34 + 76 + FRAME + 6;

  return {
    W,
    H: Math.ceil(H),
    cols,
    cards,
    rows,
    addons,
    addonOnly,
    headerH,
    gridTop,
    gridH,
    addonTop,
    addonH,
    footerTop,
    titleLines,
    descLines,
  };
}

function measureAddonRow(ctx: Ctx, row: RateCardPackage, innerW: number, addonOnly: boolean): AddonRowLayout {
  font(ctx, 700, 17);
  const price = (row.price || "").trim();
  font(ctx, 700, 17);
  const priceW = Math.max(150, ctx.measureText(price).width + 40);
  const textW = innerW - priceW - 20;
  const lines = [...packageFeatures(row), ...packageIncludes(row)];
  const delivery = (row.deliveryNote || "").trim();
  if (delivery) lines.push(delivery);
  font(ctx, 400, 14.5);
  const detailLines = lines.length ? wrapText(ctx, lines.join("  ·  "), textW - 18) : [];
  font(ctx, 600, 17);
  const nameLines = wrapText(ctx, row.name.trim(), textW - 18).length;
  void addonOnly;
  const h = 18 + nameLines * 24 + (detailLines.length ? 4 + detailLines.length * 21 : 0) + 18;
  return { name: row.name.trim(), detailLines, price, suffix: (row.priceSuffix || "").trim(), h };
}

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

function drawHeader(ctx: Ctx, group: RateCardGroup, L: Layout, opts: RateCardPosterExportOptions, logo: HTMLImageElement | null) {
  const { W } = L;
  const left = FRAME + SHEET_PAD_X;
  const right = W - FRAME - SHEET_PAD_X;
  const top = FRAME + 56;
  const logoSize = 112;
  let textX = left;
  if (logo) {
    ctx.drawImage(logo, left, top - 4, logoSize, logoSize);
    textX = left + logoSize + 28;
  }

  const label = (group.label || "").trim() || "Packages";
  const brand = (opts.brandName || "TechantMedia").trim();
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  let y = top + 16;
  ctx.fillStyle = C.ink;
  font(ctx, 800, 19);
  setSpacing(ctx, 2.6);
  ctx.fillText(brand.toUpperCase(), textX, y + 4);
  setSpacing(ctx, 0);
  y += 18 + 12 + 14;

  ctx.fillStyle = C.gold;
  font(ctx, 600, 13);
  setSpacing(ctx, 2.8);
  ctx.fillText((/package/i.test(label) ? label : label + " Packages").toUpperCase(), textX, y);
  setSpacing(ctx, 0);
  y += 12;

  ctx.fillStyle = C.ink;
  font(ctx, 800, 50);
  for (const line of L.titleLines) {
    y += 44;
    ctx.fillText(line, textX, y);
    y += 12;
  }

  // Gold rule
  const ruleY = top + L.headerH + 30;
  const grad = ctx.createLinearGradient(left, 0, right, 0);
  grad.addColorStop(0, C.gold);
  grad.addColorStop(0.6, "rgba(212,168,83,0.55)");
  grad.addColorStop(1, "rgba(212,168,83,0.15)");
  ctx.fillStyle = grad;
  ctx.fillRect(left, ruleY, right - left, 2);
}

function drawCard(ctx: Ctx, card: CardLayout, x: number, y: number) {
  const { w, h } = card;
  const r = 14;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.48)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  if (card.featured) {
    const g = ctx.createLinearGradient(0, y, 0, y + 220);
    g.addColorStop(0, "rgba(212,168,83,0.10)");
    g.addColorStop(1, "rgba(212,168,83,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, 220);
  }
  ctx.fillStyle = card.featured ? C.gold : C.steel;
  ctx.fillRect(x, y, w, 6);
  ctx.restore();

  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = card.featured ? "rgba(212,168,83,0.38)" : C.line;
  ctx.lineWidth = 1;
  ctx.stroke();

  const padX = 30;
  const left = x + padX;
  const right = x + w - padX;
  let cy = y + 6 + 30;

  // Horizontal top row: package title on the left, price on the right.
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const firstBaseline = cy + 26;
  ctx.fillStyle = C.ink;
  font(ctx, 700, card.nameSize);
  card.nameLines.forEach((line, li) => {
    ctx.fillText(line, left, firstBaseline + li * card.nameLineH);
  });
  ctx.textAlign = "right";
  font(ctx, 700, 24);
  ctx.fillText(card.priceText, right - card.suffixW, firstBaseline - 1);
  if (card.priceSuffix) {
    font(ctx, 500, 13);
    ctx.fillStyle = C.muted;
    ctx.fillText("/ " + card.priceSuffix, right, firstBaseline - 1);
  }
  ctx.textAlign = "left";
  cy += card.headH + 18;
  ctx.fillStyle = C.line;
  ctx.fillRect(left, cy, right - left, 1);
  cy += 1;

  if (card.summaryLines.length) {
    cy += 10;
    ctx.fillStyle = C.body;
    font(ctx, 400, 15);
    for (const line of card.summaryLines) {
      cy += 16;
      ctx.fillText(line, left, cy);
      cy += 6;
    }
  }

  if (card.sections.length) {
    cy += 22;
    ctx.fillStyle = C.line;
    ctx.fillRect(left, cy, right - left, 1);
    cy += 1;
    for (const s of card.sections) {
      cy += 24;
      ctx.fillStyle = C.ink;
      font(ctx, 700, 12.5);
      setSpacing(ctx, 2);
      const title = s.title.toUpperCase();
      ctx.fillText(title, left, cy + 12);
      const tw = ctx.measureText(title).width;
      setSpacing(ctx, 0);
      cy += 14 + 7;
      // gold underline beneath the heading, fading into a hairline
      ctx.fillStyle = C.goldLine;
      ctx.fillRect(left, cy, right - left, 1);
      ctx.fillStyle = C.gold;
      ctx.fillRect(left, cy - 0.5, Math.min(tw, right - left), 2);
      cy += 12;
      for (const item of s.items) {
        item.forEach((line, li) => {
          if (li === 0) {
            ctx.beginPath();
            ctx.arc(left + 3.5, cy + 11, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = C.gold;
            ctx.fill();
          }
          ctx.fillStyle = C.body;
          font(ctx, 400, 15.5);
          ctx.fillText(line, left + 20, cy + 16);
          cy += 23;
        });
        cy += 7;
      }
    }
  }
}

function drawAddons(ctx: Ctx, group: RateCardGroup, L: Layout) {
  const { W } = L;
  const x = FRAME + SHEET_PAD_X;
  const w = W - x * 2;
  const y = L.addonTop;
  const h = L.addonH;
  const r = 14;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.42)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = C.gold;
  ctx.fillRect(x, y, w, 6);
  ctx.restore();
  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  ctx.stroke();

  const left = x + 32;
  const right = x + w - 32;
  let cy = y + 6 + 30;
  ctx.textAlign = "left";
  ctx.fillStyle = C.ink;
  font(ctx, 700, 13);
  setSpacing(ctx, 2.2);
  const heading = L.addonOnly ? "ADD-ONS & EXTRAS" : "OPTIONAL ADD-ONS";
  ctx.fillText(heading, left, cy + 12);
  const hw = ctx.measureText(heading).width;
  setSpacing(ctx, 0);
  cy += 16 + 8;
  ctx.fillStyle = C.goldLine;
  ctx.fillRect(left, cy, right - left, 1);
  ctx.fillStyle = C.gold;
  ctx.fillRect(left, cy - 0.5, hw, 2);
  cy += 1;

  L.addons.forEach((a, i) => {
    const top = cy;
    ctx.beginPath();
    ctx.arc(left + 3.5, top + 18 + 9, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = C.gold;
    ctx.fill();
    ctx.fillStyle = C.ink;
    font(ctx, 600, 17);
    ctx.fillText(a.name, left + 18, top + 18 + 17);
    if (a.detailLines.length) {
      ctx.fillStyle = C.body;
      font(ctx, 400, 14.5);
      a.detailLines.forEach((line, li) => {
        ctx.fillText(line, left + 18, top + 18 + 24 + 4 + 15 + li * 21);
      });
    }
    ctx.textAlign = "right";
    ctx.fillStyle = C.gold;
    font(ctx, 700, 18);
    ctx.fillText(a.price, right, top + 18 + 17);
    if (a.suffix) {
      ctx.fillStyle = C.muted;
      font(ctx, 500, 12);
      ctx.fillText("/ " + a.suffix, right, top + 18 + 34);
    }
    ctx.textAlign = "left";
    cy += a.h;
    if (i < L.addons.length - 1) {
      ctx.fillStyle = C.line;
      ctx.fillRect(left, cy, right - left, 1);
    }
  });
  void group;
}

function drawFooter(ctx: Ctx, group: RateCardGroup, L: Layout, opts: RateCardPosterExportOptions, signature: HTMLImageElement | null) {
  const { W } = L;
  const left = FRAME + SHEET_PAD_X;
  const right = W - FRAME - SHEET_PAD_X;

  const footnote = (group.footnote || "").trim();
  if (footnote) {
    ctx.textAlign = "center";
    ctx.fillStyle = C.faint;
    font(ctx, 400, 13.5);
    const maxW = right - left;
    const line = wrapText(ctx, footnote, maxW)[0] ?? footnote;
    ctx.fillText(line, W / 2, L.footerTop - 22);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = C.line;
  ctx.fillRect(left, L.footerTop, right - left, 1);

  const y1 = L.footerTop + 34 + 18;
  const y2 = y1 + 26;
  ctx.textAlign = "left";
  ctx.fillStyle = C.gold;
  font(ctx, 700, 15);
  ctx.fillText("M-Pesa Buy Goods Till: " + MPESA_PAYMENT.tillNumber + "  ·  " + MPESA_PAYMENT.businessName, left, y1);

  const website = (opts.website || "techantmedia.com").trim();
  const phone = (opts.phone || "").trim();
  const wa = (opts.whatsapp || "").trim();
  const contact: string[] = ["Book: " + website + "/contact"];
  if (phone) contact.push("Call / WhatsApp: " + phone);
  if (wa && wa.replace(/\D/g, "") !== phone.replace(/\D/g, "")) contact.push("WhatsApp: " + wa);
  ctx.fillStyle = C.muted;
  font(ctx, 500, 14);
  ctx.fillText(contact.join("    ·    "), left, y2);

  // Right: videography signature lockup
  ctx.textAlign = "right";
  const sigH = 32;
  const midY = (y1 + y2) / 2 + 2;
  if (signature) {
    const sigW = sigH * (signature.naturalWidth / signature.naturalHeight);
    ctx.drawImage(signature, right - sigW, midY - sigH / 2, sigW, sigH);
  } else {
    ctx.fillStyle = C.ink;
    font(ctx, 800, 22);
    ctx.fillText("TMP FILMS_KE", right, midY + 7);
  }
  ctx.textAlign = "left";
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Renders one rate-card category as a single share-ready PNG poster and
 * (by default) downloads it. Resolves with the PNG blob.
 */
export async function exportRateCardPosterPng(
  category: RateCardGroup,
  options: RateCardPosterExportOptions = {},
): Promise<Blob> {
  const scale = options.scale ?? 2;
  const W = options.width ?? 1400;

  const [logo, signature] = await Promise.all([
    loadImage(RATE_CARD_POSTER_LOGO_SRC),
    loadImage(RATE_CARD_POSTER_SIGNATURE_SRC),
    waitForFonts(),
  ]);

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  if (!mctx) throw new Error("Canvas is not supported in this browser.");
  const L = buildLayout(mctx, category, W, logo, signature);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(L.H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Outer frame + sheet
  ctx.fillStyle = C.frame;
  ctx.fillRect(0, 0, W, L.H);
  roundRectPath(ctx, FRAME, FRAME, W - FRAME * 2, L.H - FRAME * 2, 22);
  ctx.fillStyle = C.sheet;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, FRAME + 0.5, FRAME + 0.5, W - FRAME * 2 - 1, L.H - FRAME * 2 - 1, 22);
  ctx.stroke();

  drawHeader(ctx, category, L, options, logo);

  if (!L.addonOnly) {
    const contentW = W - (FRAME + SHEET_PAD_X) * 2;
    let y = L.gridTop;
    for (const row of L.rows) {
      const rowH = row[0]?.h ?? 0;
      const cardW = row[0]?.w ?? contentW;
      const rowW = row.length * cardW + (row.length - 1) * GAP;
      let x = FRAME + SHEET_PAD_X + (contentW - rowW) / 2;
      for (const card of row) {
        drawCard(ctx, card, x, y);
        x += cardW + GAP;
      }
      y += rowH + GAP;
    }
  }
  if (L.addons.length) drawAddons(ctx, category, L);
  drawFooter(ctx, category, L, options, signature);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create the PNG image.");
  if (options.download !== false) triggerDownload(blob, options.fileName || rateCardPosterFileName(category));
  return blob;
}
