import { toMediaCdnUrl } from "@/lib/mediaCdn";

/**
 * Zero-dependency PKZIP 2.0 STORE-mode (uncompressed) ZIP builder for bulk
 * HD photo downloads. JPEGs / WebPs are already compressed, so STORE mode is
 * instant, uses minimal memory, and opens natively on Windows, macOS, iOS,
 * and Android.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

export interface ZipInputFile {
  name: string;
  data: Uint8Array;
}

export function buildStoreZip(files: ZipInputFile[]): Blob {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = dosTimeDate(new Date());

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = file.data;
    const crc = crc32(data);
    const size = data.length;

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // local file header signature
    lv.setUint16(4, 20, true); // version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression method: STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra field length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // central file header signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra len
    cv.setUint16(32, 0, true); // comment len
    cv.setUint16(34, 0, true); // disk number
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true); // disk number
  ev.setUint16(6, 0, true); // disk with central dir
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true); // comment length

  const parts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];
  return new Blob(parts, { type: "application/zip" });
}

function sanitizeZipFilename(raw: string, fallbackExt: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const hasExt = /\.(jpe?g|png|gif|webp)$/i.test(cleaned);
  if (!cleaned) return `photo.${fallbackExt}`;
  return hasExt ? cleaned : `${cleaned}.${fallbackExt}`;
}

export function slugifyArchiveName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "techantmedia-gallery";
}

export interface ZipDownloadProgress {
  done: number;
  total: number;
  currentName: string;
}

export async function downloadGalleryPhotosAsZip(
  photos: { id: string; src: string; alt?: string }[],
  zipFilename: string,
  onProgress?: (progress: ZipDownloadProgress) => void,
): Promise<{ packed: number; skipped: number }> {
  const usedNames = new Set<string>();
  const entries: ZipInputFile[] = [];
  let skipped = 0;

  for (let i = 0; i < photos.length; i++) {
    const p = { ...photos[i]!, src: toMediaCdnUrl(photos[i]!.src) };
    const ext = p.src.match(/\.(jpe?g|png|gif|webp)(\?|$)/i)?.[1]?.toLowerCase() ?? "jpg";
    const baseName = sanitizeZipFilename(p.alt || `photo-${i + 1}`, ext);
    let uniqueName = baseName;
    let suffix = 2;
    while (usedNames.has(uniqueName.toLowerCase())) {
      const dot = baseName.lastIndexOf(".");
      uniqueName =
        dot > 0
          ? `${baseName.slice(0, dot)}-${suffix}${baseName.slice(dot)}`
          : `${baseName}-${suffix}`;
      suffix++;
    }
    usedNames.add(uniqueName.toLowerCase());

    onProgress?.({ done: i + 1, total: photos.length, currentName: uniqueName });

    try {
      const res = await fetch(p.src, { mode: "cors" });
      if (!res.ok) {
        skipped++;
        continue;
      }
      const buf = await res.arrayBuffer();
      entries.push({ name: uniqueName, data: new Uint8Array(buf) });
    } catch {
      skipped++;
    }
  }

  if (entries.length === 0) {
    throw new Error("Could not fetch any photos for ZIP download. Try saving individual HD photos instead.");
  }

  const blob = buildStoreZip(entries);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipFilename.endsWith(".zip") ? zipFilename : `${zipFilename}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);

  return { packed: entries.length, skipped };
}
