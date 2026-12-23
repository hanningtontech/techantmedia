/**
 * Browser-side (Canvas) image optimization for admin uploads.
 *
 * - Public portfolio uploads: an optimized WebP "display" image (long edge <= 2000px,
 *   quality 0.84) becomes the stored `src`, plus a lightweight WebP thumbnail
 *   (long edge <= 640px, quality 0.78) stored as `thumbUrl` for grids.
 * - Client gallery uploads: the ORIGINAL file is uploaded untouched (paid HD / ZIP
 *   downloads stay full resolution). Only an additional lightweight WebP preview
 *   (long edge <= 1600px, quality 0.82) is generated and stored as `previewUrl`.
 *
 * No native binaries are used, so Windows builds are unaffected. If the browser
 * cannot encode WebP, or anything fails, the original file is uploaded as before.
 */

export type ImageVariantKind = "display" | "thumb" | "preview";

export type ImageVariants = {
  /** Public portfolio: optimized WebP display image. */
  displayUrl?: string;
  /** Public portfolio: lightweight WebP thumbnail for grids. */
  thumbUrl?: string;
  /** Client gallery: lightweight WebP preview (original stays in `src`). */
  previewUrl?: string;
};

export const DISPLAY_MAX_EDGE = 2000;
export const DISPLAY_QUALITY = 0.84;
export const THUMB_MAX_EDGE = 640;
export const THUMB_QUALITY = 0.78;
export const PREVIEW_MAX_EDGE = 1600;
export const PREVIEW_QUALITY = 0.82;

const variantRegistry = new Map<string, ImageVariants>();

/** Remember variants produced for an uploaded URL so upload UI callbacks can attach them. */
export function rememberImageVariants(url: string, variants: ImageVariants): void {
  if (!url) return;
  const prev = variantRegistry.get(url) ?? {};
  variantRegistry.set(url, { ...prev, ...variants });
}

/** Look up variants produced during this session for an uploaded URL. */
export function imageVariantsFor(url: string | undefined | null): ImageVariants {
  if (!url) return {};
  return variantRegistry.get(url) ?? {};
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

async function decodeImage(file: Blob): Promise<DecodedImage | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      try {
        const bmp = await createImageBitmap(file);
        return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
      } catch {
        /* fall through to <img> decoding */
      }
    }
  }
  if (typeof document === "undefined") return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    return null;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), type, quality);
    } catch {
      resolve(null);
    }
  });
}

function withExtension(name: string, ext: string): string {
  const base = (name || "image").replace(/\.[a-z0-9]+$/i, "");
  return `${base || "image"}.${ext}`;
}

/**
 * Resize so the long edge is <= maxEdge (never upscales) and encode as WebP.
 * Returns null when WebP encoding is unavailable or fails.
 */
export async function encodeResizedWebP(
  decoded: DecodedImage,
  maxEdge: number,
  quality: number,
  fileName: string,
): Promise<File | null> {
  if (typeof document === "undefined") return null;
  const longEdge = Math.max(decoded.width, decoded.height);
  if (!longEdge) return null;
  const scale = Math.min(1, maxEdge / longEdge);
  const w = Math.max(1, Math.round(decoded.width * scale));
  const h = Math.max(1, Math.round(decoded.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(decoded.source, 0, 0, w, h);
  const blob = await canvasToBlob(canvas, "image/webp", quality);
  canvas.width = 0;
  canvas.height = 0;
  if (!blob || blob.type !== "image/webp") return null;
  return new File([blob], withExtension(fileName, "webp"), { type: "image/webp" });
}

function isOptimizableImage(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  if (type === "image/gif" || name.endsWith(".gif")) return false; // keep animation
  if (type === "image/svg+xml" || name.endsWith(".svg")) return false;
  return type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(name);
}

export type PortfolioOptimizedUpload = {
  /** File to store as `src` (WebP display image, or the original when optimization is skipped). */
  display: File;
  /** Lightweight WebP thumbnail, when generated. */
  thumb: File | null;
  optimized: boolean;
};

/** Public portfolio: optimized WebP display image + WebP thumbnail. */
export async function preparePortfolioUpload(file: File): Promise<PortfolioOptimizedUpload> {
  const fallback: PortfolioOptimizedUpload = { display: file, thumb: null, optimized: false };
  if (!isOptimizableImage(file)) return fallback;
  const decoded = await decodeImage(file);
  if (!decoded) return fallback;
  try {
    const displayWebp = await encodeResizedWebP(decoded, DISPLAY_MAX_EDGE, DISPLAY_QUALITY, file.name);
    const thumb = await encodeResizedWebP(decoded, THUMB_MAX_EDGE, THUMB_QUALITY, file.name);
    if (!displayWebp) return { ...fallback, thumb };
    // Keep the original when it is already small and re-encoding would not save bytes.
    const longEdge = Math.max(decoded.width, decoded.height);
    const originalIsWebp = (file.type || "").toLowerCase() === "image/webp";
    if (longEdge <= DISPLAY_MAX_EDGE && displayWebp.size >= file.size && (originalIsWebp || file.size < 300_000)) {
      return { display: file, thumb, optimized: false };
    }
    return { display: displayWebp, thumb, optimized: true };
  } catch {
    return fallback;
  } finally {
    decoded.close();
  }
}

/** Client gallery: lightweight WebP preview only. The original file is never modified. */
export async function prepareClientGalleryPreview(file: File): Promise<File | null> {
  if (!isOptimizableImage(file)) return null;
  const decoded = await decodeImage(file);
  if (!decoded) return null;
  try {
    return await encodeResizedWebP(decoded, PREVIEW_MAX_EDGE, PREVIEW_QUALITY, file.name);
  } catch {
    return null;
  } finally {
    decoded.close();
  }
}
