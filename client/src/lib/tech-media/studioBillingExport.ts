import {
  formatKes,
  isInvoiceReceipt,
  type CustomPackageDoc,
  type InvoiceDoc,
} from "@/lib/tech-media/studioBilling";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";

const LOGO_SRC = "/brand/techantmedia-logo.png";
const TMP_SIG_SRC = "/brand/tmp-films-ke-dark.png";

const C = {
  bg: "#0A0D12",
  sheet: "#10131A",
  card: "#161B26",
  sunken: "#0B0F17",
  gold: "#D4A853",
  goldSoft: "rgba(212,168,83,0.14)",
  goldLine: "rgba(212,168,83,0.42)",
  emerald: "#34D399",
  emeraldSoft: "rgba(52,211,153,0.14)",
  ink: "#F5F3EE",
  body: "#CBD5E1",
  muted: "#94A3B8",
  line: "rgba(255,255,255,0.10)",
};

const FONT = "'Sora', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = line + " " + words[i];
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function clickDownloadLink(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function isIosDevice(): boolean {
  const ua = navigator.userAgent || "";
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/.test(ua) || iPadOs;
}

/**
 * Reliable PNG download on desktop and mobile.
 * - Blob + object URL works on desktop and Android Chrome.
 * - iOS Safari ignores the download attribute for blob URLs, so open the PNG in a new tab to save/share.
 * - Falls back to a data URL if toBlob is unavailable or fails.
 */
function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string) {
  const fallback = () => clickDownloadLink(canvas.toDataURL("image/png"), filename);
  if (typeof canvas.toBlob !== "function") {
    fallback();
    return;
  }
  // Open the tab synchronously on iOS so popup blockers don't swallow it.
  const iosWindow = isIosDevice() ? window.open("", "_blank") : null;
  try {
    canvas.toBlob((blob) => {
      if (!blob) {
        if (iosWindow) iosWindow.close();
        fallback();
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      if (iosWindow) {
        iosWindow.location.href = objectUrl;
      } else {
        clickDownloadLink(objectUrl, filename);
      }
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    }, "image/png");
  } catch {
    if (iosWindow) iosWindow.close();
    fallback();
  }
}

function sanitizeFileSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function exportCustomPackagePng(pkg: CustomPackageDoc): Promise<void> {
  const [logo, tmpSig] = await Promise.all([loadImage(LOGO_SRC), loadImage(TMP_SIG_SRC)]);
  const W = 1240;
  const PAD = 56;
  const INNER = W - PAD * 2;
  const SCALE = 2;

  const deliverables = pkg.deliverables.filter((d) => d.trim().length > 0);
  const addons = pkg.addons.filter((a) => a.label.trim().length > 0);
  const notesHeight = pkg.notes.trim() ? 92 : 0;

  const H =
    250 + // header + client meta
    110 + // package title banner
    Math.max(120, deliverables.length * 36 + 70) +
    (addons.length > 0 ? addons.length * 38 + 70 : 0) +
    190 + // pricing summary
    notesHeight +
    130; // footer

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(SCALE, SCALE);

  // Outer backdrop
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // Main sheet
  roundRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.fillStyle = C.sheet;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top gold accent bar
  ctx.fillStyle = C.gold;
  ctx.fillRect(24, 24, W - 48, 5);

  let y = 66;

  // Header: Logo + Brand + Quote Badge
  if (logo) {
    ctx.drawImage(logo, PAD, y - 6, 62, 62);
  }
  const brandX = logo ? PAD + 78 : PAD;
  ctx.fillStyle = C.ink;
  ctx.font = "700 28px " + FONT;
  ctx.fillText("TechantMedia", brandX, y + 22);
  ctx.fillStyle = C.gold;
  ctx.font = "600 13px " + FONT;
  ctx.fillText("CUSTOM STUDIO PACKAGE QUOTE", brandX, y + 44);

  // Quote number pill on right
  ctx.textAlign = "right";
  ctx.fillStyle = C.gold;
  ctx.font = "700 20px " + FONT;
  ctx.fillText(pkg.quoteNumber || "CUSTOM QUOTE", W - PAD, y + 22);
  ctx.fillStyle = C.muted;
  ctx.font = "500 13px " + FONT;
  ctx.fillText(
    pkg.validUntil ? "Valid until " + pkg.validUntil : "Category: " + (pkg.category || "Custom"),
    W - PAD,
    y + 44,
  );
  ctx.textAlign = "left";

  y += 86;

  // Client & Event card
  roundRect(ctx, PAD, y, INNER, 86, 16);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.stroke();

  ctx.fillStyle = C.muted;
  ctx.font = "600 11px " + FONT;
  ctx.fillText("PREPARED FOR", PAD + 22, y + 26);
  ctx.fillStyle = C.ink;
  ctx.font = "700 19px " + FONT;
  ctx.fillText(pkg.clientName || "Valued Client", PAD + 22, y + 52);
  ctx.fillStyle = C.muted;
  ctx.font = "400 13px " + FONT;
  ctx.fillText([pkg.clientPhone, pkg.clientEmail].filter(Boolean).join("  ·  ") || "—", PAD + 22, y + 73);

  ctx.textAlign = "right";
  ctx.fillStyle = C.muted;
  ctx.font = "600 11px " + FONT;
  ctx.fillText("EVENT DETAILS", W - PAD - 22, y + 26);
  ctx.fillStyle = C.ink;
  ctx.font = "600 16px " + FONT;
  ctx.fillText(pkg.eventDate || "Date TBD", W - PAD - 22, y + 52);
  ctx.fillStyle = C.muted;
  ctx.font = "400 13px " + FONT;
  ctx.fillText(pkg.location || pkg.category || "Kenya", W - PAD - 22, y + 73);
  ctx.textAlign = "left";

  y += 110;

  // Package Title & Base Price
  roundRect(ctx, PAD, y, INNER, 84, 16);
  ctx.fillStyle = C.goldSoft;
  ctx.fill();
  ctx.strokeStyle = C.goldLine;
  ctx.stroke();

  ctx.fillStyle = C.gold;
  ctx.font = "600 12px " + FONT;
  ctx.fillText((pkg.category || "CUSTOM").toUpperCase() + " PACKAGE", PAD + 22, y + 28);
  ctx.fillStyle = C.ink;
  ctx.font = "700 24px " + FONT;
  ctx.fillText(pkg.title || "Custom Studio Package", PAD + 22, y + 60);

  ctx.textAlign = "right";
  ctx.fillStyle = C.gold;
  ctx.font = "700 26px " + FONT;
  ctx.fillText(formatKes(pkg.total), W - PAD - 22, y + 52);
  ctx.textAlign = "left";

  y += 108;

  // Deliverables
  const delivH = Math.max(100, deliverables.length * 36 + 58);
  roundRect(ctx, PAD, y, INNER, delivH, 16);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.stroke();

  ctx.fillStyle = C.gold;
  ctx.font = "700 12px " + FONT;
  ctx.fillText("WHAT IS INCLUDED", PAD + 22, y + 30);

  let dy = y + 60;
  if (deliverables.length === 0) {
    ctx.fillStyle = C.muted;
    ctx.font = "400 14px " + FONT;
    ctx.fillText("Custom coverage & post-production deliverables as agreed.", PAD + 22, dy);
  } else {
    for (const item of deliverables) {
      ctx.fillStyle = C.gold;
      ctx.font = "700 15px " + FONT;
      ctx.fillText("✦", PAD + 22, dy);
      ctx.fillStyle = C.ink;
      ctx.font = "500 15px " + FONT;
      ctx.fillText(item, PAD + 44, dy);
      dy += 36;
    }
  }
  y += delivH + 20;

  // Optional Add-ons
  if (addons.length > 0) {
    const addH = addons.length * 38 + 56;
    roundRect(ctx, PAD, y, INNER, addH, 16);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.stroke();

    ctx.fillStyle = C.gold;
    ctx.font = "700 12px " + FONT;
    ctx.fillText("ADD-ONS & EXTRAS", PAD + 22, y + 30);

    let ay = y + 60;
    for (const addon of addons) {
      ctx.fillStyle = C.body;
      ctx.font = "500 15px " + FONT;
      ctx.fillText("+ " + addon.label, PAD + 22, ay);
      ctx.textAlign = "right";
      ctx.fillStyle = C.ink;
      ctx.font = "600 15px " + FONT;
      ctx.fillText(formatKes(addon.price), W - PAD - 22, ay);
      ctx.textAlign = "left";
      ay += 38;
    }
    y += addH + 20;
  }

  // Pricing breakdown box
  roundRect(ctx, PAD, y, INNER, 152, 16);
  ctx.fillStyle = C.sunken;
  ctx.fill();
  ctx.strokeStyle = C.goldLine;
  ctx.stroke();

  const rowX = PAD + 24;
  const valX = W - PAD - 24;
  let py = y + 34;

  ctx.fillStyle = C.muted;
  ctx.font = "500 14px " + FONT;
  ctx.fillText("Base Package", rowX, py);
  ctx.textAlign = "right";
  ctx.fillStyle = C.body;
  ctx.fillText(formatKes(pkg.basePrice), valX, py);
  ctx.textAlign = "left";
  py += 28;

  if (pkg.discount > 0) {
    ctx.fillStyle = C.muted;
    ctx.fillText("Discount", rowX, py);
    ctx.textAlign = "right";
    ctx.fillStyle = C.emerald;
    ctx.fillText("-" + formatKes(pkg.discount), valX, py);
    ctx.textAlign = "left";
    py += 28;
  }

  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(rowX, py - 8);
  ctx.lineTo(valX, py - 8);
  ctx.stroke();

  py += 16;
  ctx.fillStyle = C.ink;
  ctx.font = "700 18px " + FONT;
  ctx.fillText("Total Investment", rowX, py);
  ctx.textAlign = "right";
  ctx.fillStyle = C.gold;
  ctx.font = "700 22px " + FONT;
  ctx.fillText(formatKes(pkg.total), valX, py);
  ctx.textAlign = "left";

  py += 30;
  ctx.fillStyle = C.muted;
  ctx.font = "500 13px " + FONT;
  ctx.fillText(
    "Booking Deposit (" + pkg.depositPercent + "%): " + formatKes(pkg.depositAmount) + "  ·  Balance on delivery",
    rowX,
    py,
  );

  y += 172;

  if (pkg.notes.trim()) {
    roundRect(ctx, PAD, y, INNER, 72, 14);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.fillStyle = C.muted;
    ctx.font = "600 11px " + FONT;
    ctx.fillText("NOTES", PAD + 20, y + 24);
    ctx.fillStyle = C.body;
    ctx.font = "400 13px " + FONT;
    const noteLines = wrapText(ctx, pkg.notes, INNER - 40).slice(0, 2);
    noteLines.forEach((ln, idx) => ctx.fillText(ln, PAD + 20, y + 46 + idx * 18));
    y += 92;
  }

  // Footer: M-Pesa Till + TMP FILMS_KE signature
  const footY = H - 92;
  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(PAD, footY - 14);
  ctx.lineTo(W - PAD, footY - 14);
  ctx.stroke();

  ctx.fillStyle = C.gold;
  ctx.font = "700 14px " + FONT;
  ctx.fillText(
    "M-Pesa Buy Goods Till: " + MPESA_PAYMENT.tillNumber + "  ·  " + MPESA_PAYMENT.businessName,
    PAD,
    footY + 14,
  );
  ctx.fillStyle = C.muted;
  ctx.font = "400 12px " + FONT;
  ctx.fillText("TechantMedia Studio  ·  Nairobi, Kenya", PAD, footY + 36);

  if (tmpSig) {
    const sigH = 26;
    const sigW = (tmpSig.width / Math.max(1, tmpSig.height)) * sigH;
    ctx.drawImage(tmpSig, W - PAD - sigW, footY + 6, sigW, sigH);
  }

  const slug = sanitizeFileSlug(pkg.quoteNumber + "-" + (pkg.clientName || pkg.title || "quote"));
  triggerCanvasDownload(canvas, "techantmedia-" + slug + ".png");
}

export async function exportInvoicePng(inv: InvoiceDoc): Promise<void> {
  const [logo, tmpSig] = await Promise.all([loadImage(LOGO_SRC), loadImage(TMP_SIG_SRC)]);
  const receipt = isInvoiceReceipt(inv);
  const W = 1240;
  const PAD = 56;
  const INNER = W - PAD * 2;
  const SCALE = 2;

  const items = inv.items.length > 0 ? inv.items : [{ description: inv.projectTitle || "Studio Services", quantity: 1, unitPrice: inv.total }];
  const payments = inv.payments ?? [];
  const payBoxH = payments.length > 0 ? payments.length * 32 + 64 : 0;
  const notesH = inv.notes.trim() ? 86 : 0;

  const H =
    250 +
    (items.length * 44 + 78) +
    190 +
    (payBoxH ? payBoxH + 20 : 0) +
    notesH +
    130;

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(SCALE, SCALE);

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  roundRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.fillStyle = C.sheet;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = receipt ? C.emerald : C.gold;
  ctx.fillRect(24, 24, W - 48, 5);

  let y = 66;
  if (logo) ctx.drawImage(logo, PAD, y - 6, 62, 62);
  const brandX = logo ? PAD + 78 : PAD;
  ctx.fillStyle = C.ink;
  ctx.font = "700 28px " + FONT;
  ctx.fillText("TechantMedia", brandX, y + 22);
  ctx.fillStyle = receipt ? C.emerald : C.gold;
  ctx.font = "700 13px " + FONT;
  ctx.fillText(receipt ? "OFFICIAL PAYMENT RECEIPT" : "STUDIO INVOICE", brandX, y + 44);

  ctx.textAlign = "right";
  ctx.fillStyle = receipt ? C.emerald : C.gold;
  ctx.font = "700 22px " + FONT;
  ctx.fillText(inv.invoiceNumber || "TM-INV", W - PAD, y + 22);
  ctx.fillStyle = C.muted;
  ctx.font = "500 13px " + FONT;
  ctx.fillText(
    "Issued: " + (inv.issueDate || "—") + (!receipt && inv.dueDate ? "  ·  Due: " + inv.dueDate : ""),
    W - PAD,
    y + 44,
  );
  ctx.textAlign = "left";

  y += 86;

  // Client & Project Card
  roundRect(ctx, PAD, y, INNER, 86, 16);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.stroke();

  ctx.fillStyle = C.muted;
  ctx.font = "600 11px " + FONT;
  ctx.fillText("BILLED TO", PAD + 22, y + 26);
  ctx.fillStyle = C.ink;
  ctx.font = "700 19px " + FONT;
  ctx.fillText(inv.clientName || "Client", PAD + 22, y + 52);
  ctx.fillStyle = C.muted;
  ctx.font = "400 13px " + FONT;
  ctx.fillText([inv.clientPhone, inv.clientEmail].filter(Boolean).join("  ·  ") || "—", PAD + 22, y + 73);

  ctx.textAlign = "right";
  ctx.fillStyle = C.muted;
  ctx.font = "600 11px " + FONT;
  ctx.fillText("PROJECT / STATUS", W - PAD - 22, y + 26);
  ctx.fillStyle = C.ink;
  ctx.font = "600 16px " + FONT;
  ctx.fillText(inv.projectTitle || "Photography & Videography", W - PAD - 22, y + 52);
  ctx.fillStyle = receipt ? C.emerald : C.gold;
  ctx.font = "700 13px " + FONT;
  ctx.fillText(receipt ? "PAID IN FULL" : inv.status.toUpperCase(), W - PAD - 22, y + 73);
  ctx.textAlign = "left";

  y += 108;

  // Line Items Table
  const tableH = items.length * 44 + 62;
  roundRect(ctx, PAD, y, INNER, tableH, 16);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.stroke();

  ctx.fillStyle = C.gold;
  ctx.font = "700 11px " + FONT;
  ctx.fillText("DESCRIPTION", PAD + 22, y + 28);
  ctx.textAlign = "right";
  ctx.fillText("QTY", W - PAD - 290, y + 28);
  ctx.fillText("UNIT PRICE", W - PAD - 155, y + 28);
  ctx.fillText("AMOUNT", W - PAD - 22, y + 28);
  ctx.textAlign = "left";

  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(PAD + 16, y + 40);
  ctx.lineTo(W - PAD - 16, y + 40);
  ctx.stroke();

  let iy = y + 70;
  for (const it of items) {
    const lineAmt = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
    ctx.fillStyle = C.ink;
    ctx.font = "500 14px " + FONT;
    ctx.fillText(it.description || "Item", PAD + 22, iy);
    ctx.textAlign = "right";
    ctx.fillStyle = C.muted;
    ctx.fillText(String(it.quantity), W - PAD - 290, iy);
    ctx.fillText(formatKes(it.unitPrice), W - PAD - 155, iy);
    ctx.fillStyle = C.ink;
    ctx.font = "600 14px " + FONT;
    ctx.fillText(formatKes(lineAmt), W - PAD - 22, iy);
    ctx.textAlign = "left";
    iy += 44;
  }

  y += tableH + 20;

  // Totals box
  roundRect(ctx, PAD, y, INNER, 158, 16);
  ctx.fillStyle = C.sunken;
  ctx.fill();
  ctx.strokeStyle = receipt ? C.emerald : C.goldLine;
  ctx.stroke();

  const rowX = PAD + 24;
  const valX = W - PAD - 24;
  let ty = y + 32;

  ctx.fillStyle = C.muted;
  ctx.font = "500 14px " + FONT;
  ctx.fillText("Subtotal", rowX, ty);
  ctx.textAlign = "right";
  ctx.fillStyle = C.body;
  ctx.fillText(formatKes(inv.subtotal), valX, ty);
  ctx.textAlign = "left";
  ty += 26;

  if (inv.discount > 0) {
    ctx.fillStyle = C.muted;
    ctx.fillText("Discount", rowX, ty);
    ctx.textAlign = "right";
    ctx.fillStyle = C.emerald;
    ctx.fillText("-" + formatKes(inv.discount), valX, ty);
    ctx.textAlign = "left";
    ty += 26;
  }

  ctx.fillStyle = C.muted;
  ctx.fillText("Amount Paid", rowX, ty);
  ctx.textAlign = "right";
  ctx.fillStyle = C.emerald;
  ctx.fillText(formatKes(inv.amountPaid), valX, ty);
  ctx.textAlign = "left";
  ty += 34;

  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(rowX, ty - 16);
  ctx.lineTo(valX, ty - 16);
  ctx.stroke();

  ctx.fillStyle = C.ink;
  ctx.font = "700 19px " + FONT;
  ctx.fillText(receipt ? "Total Paid (Receipt)" : "Balance Due", rowX, ty + 8);
  ctx.textAlign = "right";
  ctx.fillStyle = receipt ? C.emerald : C.gold;
  ctx.font = "700 24px " + FONT;
  ctx.fillText(formatKes(receipt ? inv.total : inv.balanceDue), valX, ty + 8);
  ctx.textAlign = "left";

  y += 178;

  // Payment History
  if (payments.length > 0) {
    roundRect(ctx, PAD, y, INNER, payBoxH, 16);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.stroke();

    ctx.fillStyle = C.emerald;
    ctx.font = "700 12px " + FONT;
    ctx.fillText("PAYMENT HISTORY", PAD + 22, y + 28);

    let py = y + 56;
    for (const p of payments) {
      ctx.fillStyle = C.body;
      ctx.font = "500 13px " + FONT;
      ctx.fillText(
        (p.date || "—") + "  ·  " + p.method + (p.reference ? " (" + p.reference + ")" : ""),
        PAD + 22,
        py,
      );
      ctx.textAlign = "right";
      ctx.fillStyle = C.emerald;
      ctx.font = "700 14px " + FONT;
      ctx.fillText(formatKes(p.amount), W - PAD - 22, py);
      ctx.textAlign = "left";
      py += 32;
    }
    y += payBoxH + 20;
  }

  if (inv.notes.trim()) {
    roundRect(ctx, PAD, y, INNER, 66, 14);
    ctx.fillStyle = C.card;
    ctx.fill();
    ctx.fillStyle = C.muted;
    ctx.font = "600 11px " + FONT;
    ctx.fillText("NOTES", PAD + 20, y + 24);
    ctx.fillStyle = C.body;
    ctx.font = "400 13px " + FONT;
    ctx.fillText(inv.notes.slice(0, 120), PAD + 20, y + 46);
  }

  // Footer
  const footY = H - 92;
  ctx.strokeStyle = C.line;
  ctx.beginPath();
  ctx.moveTo(PAD, footY - 14);
  ctx.lineTo(W - PAD, footY - 14);
  ctx.stroke();

  ctx.fillStyle = C.gold;
  ctx.font = "700 14px " + FONT;
  ctx.fillText(
    "M-Pesa Buy Goods Till: " + MPESA_PAYMENT.tillNumber + "  ·  " + MPESA_PAYMENT.businessName,
    PAD,
    footY + 14,
  );
  ctx.fillStyle = C.muted;
  ctx.font = "400 12px " + FONT;
  ctx.fillText("TechantMedia Studio  ·  Nairobi, Kenya", PAD, footY + 36);

  if (tmpSig) {
    const sigH = 26;
    const sigW = (tmpSig.width / Math.max(1, tmpSig.height)) * sigH;
    ctx.drawImage(tmpSig, W - PAD - sigW, footY + 6, sigW, sigH);
  }

  const prefix = receipt ? "receipt-" : "invoice-";
  const slug = sanitizeFileSlug(inv.invoiceNumber + "-" + (inv.clientName || "client"));
  triggerCanvasDownload(canvas, "techantmedia-" + prefix + slug + ".png");
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Opens a crisp A4 printable window for Print / Save as PDF. */
export function printInvoiceDocument(inv: InvoiceDoc): void {
  const receipt = isInvoiceReceipt(inv);
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) {
    window.print();
    return;
  }

  const rowsHtml = inv.items
    .map(
      (it) =>
        "<tr>" +
        "<td>" + escapeHtml(it.description) + "</td>" +
        "<td class='num'>" + it.quantity + "</td>" +
        "<td class='num'>" + escapeHtml(formatKes(it.unitPrice)) + "</td>" +
        "<td class='num bold'>" + escapeHtml(formatKes(it.quantity * it.unitPrice)) + "</td>" +
        "</tr>",
    )
    .join("");

  const paymentsHtml =
    inv.payments && inv.payments.length > 0
      ? "<div class='box'><h3>Payment History</h3><table><tbody>" +
        inv.payments
          .map(
            (p) =>
              "<tr><td>" +
              escapeHtml(p.date || "—") +
              " · " +
              escapeHtml(p.method) +
              (p.reference ? " (" + escapeHtml(p.reference) + ")" : "") +
              "</td><td class='num green bold'>" +
              escapeHtml(formatKes(p.amount)) +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table></div>"
      : "";

  const html =
    "<!doctype html><html><head><meta charset='utf-8'/><title>" +
    escapeHtml((receipt ? "Receipt " : "Invoice ") + inv.invoiceNumber) +
    "</title><style>" +
    "@page{size:A4;margin:16mm;}body{font-family:Inter,system-ui,-apple-system,sans-serif;color:#111827;margin:0;padding:24px;background:#fff;}" +
    ".top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid " +
    (receipt ? "#059669" : "#D4A853") +
    ";padding-bottom:16px;margin-bottom:20px;}" +
    ".brand{display:flex;align-items:center;gap:12px;}.brand img{width:48px;height:48px;border-radius:999px;background:#0A0D12;padding:3px;}" +
    ".brand h1{margin:0;font-size:22px;}.tag{font-size:11px;font-weight:700;letter-spacing:.12em;color:" +
    (receipt ? "#059669" : "#B48327") +
    ";text-transform:uppercase;}" +
    ".meta{text-align:right;}.meta .num-id{font-size:18px;font-weight:700;}" +
    ".grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;}" +
    ".box{border:1px solid #e5e7eb;border-radius:10px;padding:14px;margin-bottom:16px;}" +
    ".box h3{margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;}" +
    "table{width:100%;border-collapse:collapse;font-size:13px;}th,td{padding:10px 8px;border-bottom:1px solid #f1f5f9;text-align:left;}" +
    "th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;background:#f8fafc;}" +
    ".num{text-align:right;font-variant-numeric:tabular-nums;}.bold{font-weight:700;}.green{color:#059669;}" +
    ".totals{max-width:320px;margin-left:auto;margin-top:12px;}.totals td{border:none;padding:5px 6px;}" +
    ".grand{border-top:2px solid #111827 !important;font-size:16px;font-weight:700;}" +
    ".mpesa{background:#fefce8;border:1px solid #facc15;border-radius:10px;padding:12px 14px;font-size:13px;margin-top:18px;}" +
    ".foot{margin-top:28px;font-size:11px;color:#6b7280;display:flex;justify-content:space-between;border-top:1px solid #e5e7eb;padding-top:12px;}" +
    "</style></head><body>" +
    "<div class='top'><div class='brand'><img src='/brand/techantmedia-logo.png' alt='TechantMedia'/><div><h1>TechantMedia</h1><div class='tag'>" +
    (receipt ? "Official Paid Receipt" : "Studio Invoice") +
    "</div></div></div><div class='meta'><div class='num-id'>" +
    escapeHtml(inv.invoiceNumber) +
    "</div><div>Issued: " +
    escapeHtml(inv.issueDate || "—") +
    (!receipt && inv.dueDate ? " · Due: " + escapeHtml(inv.dueDate) : "") +
    "</div></div></div>" +
    "<div class='grid'><div class='box'><h3>Billed To</h3><div class='bold'>" +
    escapeHtml(inv.clientName || "Client") +
    "</div><div>" +
    escapeHtml([inv.clientPhone, inv.clientEmail].filter(Boolean).join(" · ")) +
    "</div></div><div class='box'><h3>Project</h3><div class='bold'>" +
    escapeHtml(inv.projectTitle || "Studio Coverage") +
    "</div><div>Status: <strong>" +
    escapeHtml(receipt ? "PAID IN FULL" : inv.status.toUpperCase()) +
    "</strong></div></div></div>" +
    "<table><thead><tr><th>Description</th><th class='num'>Qty</th><th class='num'>Unit Price</th><th class='num'>Amount</th></tr></thead><tbody>" +
    rowsHtml +
    "</tbody></table>" +
    "<table class='totals'><tbody>" +
    "<tr><td>Subtotal</td><td class='num'>" + escapeHtml(formatKes(inv.subtotal)) + "</td></tr>" +
    (inv.discount > 0 ? "<tr><td>Discount</td><td class='num green'>-" + escapeHtml(formatKes(inv.discount)) + "</td></tr>" : "") +
    (inv.tax > 0 ? "<tr><td>Tax</td><td class='num'>" + escapeHtml(formatKes(inv.tax)) + "</td></tr>" : "") +
    "<tr><td>Total</td><td class='num bold'>" + escapeHtml(formatKes(inv.total)) + "</td></tr>" +
    "<tr><td>Amount Paid</td><td class='num green'>" + escapeHtml(formatKes(inv.amountPaid)) + "</td></tr>" +
    "<tr class='grand'><td>" + (receipt ? "Paid in Full" : "Balance Due") + "</td><td class='num'>" +
    escapeHtml(formatKes(receipt ? inv.total : inv.balanceDue)) +
    "</td></tr></tbody></table>" +
    paymentsHtml +
    (inv.notes ? "<div class='box'><h3>Notes</h3><div>" + escapeHtml(inv.notes) + "</div></div>" : "") +
    "<div class='mpesa'><strong>Pay via M-Pesa Buy Goods Till:</strong> " +
    escapeHtml(MPESA_PAYMENT.tillNumber) +
    " · <strong>" +
    escapeHtml(MPESA_PAYMENT.businessName) +
    "</strong></div>" +
    "<div class='foot'><span>TechantMedia Studio · Nairobi, Kenya</span><span>TMP FILMS_KE</span></div>" +
    "<script>window.onload=function(){setTimeout(function(){window.print();},250);};</script></body></html>";

  w.document.open();
  w.document.write(html);
  w.document.close();
}
