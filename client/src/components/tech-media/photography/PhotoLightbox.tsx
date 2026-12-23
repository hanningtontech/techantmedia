import { useEffect, useRef, useState, type TouchEvent } from "react";
import { motion } from "framer-motion";
import { Bookmark, ChevronLeft, ChevronRight, Heart, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { toMediaCdnUrl } from "@/lib/mediaCdn";

type LightboxImage = {
  id?: string;
  src: string;
  alt: string;
};

type Props = {
  images: LightboxImage[];
  index: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  isInspoBookmarked?: (id: string) => boolean;
  onToggleInspo?: (img: LightboxImage) => void;
  isFavorite?: (id: string) => boolean;
  onToggleFavorite?: (img: LightboxImage) => void;
  watermarked?: boolean;
  watermarkLabel?: string;
};

/** Subtle repeating diagonal studio watermark for unpaid / proofing previews. */
export function WatermarkOverlay({ label = "TechantMedia" }: { label?: string }) {
  const svg = encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='150' viewBox='0 0 220 150'><text x='110' y='78' text-anchor='middle' fill='rgba(255,255,255,0.22)' font-family='system-ui,sans-serif' font-size='15' font-weight='700' letter-spacing='3' transform='rotate(-26 110 75)'>${label.toUpperCase()}</text></svg>`,
  );
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 select-none"
      style={{
        backgroundImage: `url("data:image/svg+xml,${svg}")`,
        backgroundRepeat: "repeat",
        backgroundSize: "220px 150px",
      }}
      aria-hidden
    />
  );
}

export function PhotoLightbox({
  images,
  index,
  onClose,
  onNavigate,
  isInspoBookmarked,
  onToggleInspo,
  isFavorite,
  onToggleFavorite,
  watermarked = false,
  watermarkLabel = "TechantMedia",
}: Props) {
  const [zoomed, setZoomed] = useState(false);
  const touchStart = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTap = useRef<number>(0);

  const current = images[index];

  // Reset zoom when navigating
  useEffect(() => {
    setZoomed(false);
  }, [index]);

  // Preload adjacent images for instant next/prev swipes
  useEffect(() => {
    if (images.length <= 1) return;
    const next = images[(index + 1) % images.length];
    const prev = images[(index - 1 + images.length) % images.length];
    [next, prev].forEach((item) => {
      if (!item?.src) return;
      const preload = new Image();
      preload.decoding = "async";
      preload.src = toMediaCdnUrl(item.src);
    });
  }, [images, index]);

  // Keyboard navigation & scroll lock (always runs unconditionally before early return)
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (images.length > 1 && e.key === "ArrowLeft") {
        onNavigate((index - 1 + images.length) % images.length);
      }
      if (images.length > 1 && e.key === "ArrowRight") {
        onNavigate((index + 1) % images.length);
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [current, images.length, index, onClose, onNavigate]);

  if (!current) return null;

  const bookmarked = Boolean(current.id && isInspoBookmarked?.(current.id));
  const favorited = Boolean(current.id && isFavorite?.(current.id));

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStart.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    const dt = Date.now() - touchStart.current.time;
    touchStart.current = null;

    // Swipe down to close when not zoomed
    if (!zoomed && dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) {
      onClose();
      return;
    }

    // Horizontal swipe to navigate
    if (!zoomed && images.length > 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      onNavigate(dx < 0 ? (index + 1) % images.length : (index - 1 + images.length) % images.length);
      return;
    }

    // Double-tap to toggle zoom
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 280) {
      const now = Date.now();
      if (now - lastTap.current < 320) {
        setZoomed((z) => !z);
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Image viewer"
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div
        className="absolute right-3 top-3 z-20 flex items-center gap-2 sm:right-5 sm:top-5"
        onClick={(e) => e.stopPropagation()}
      >
        {onToggleFavorite && current.id ? (
          <button
            type="button"
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition sm:text-sm",
              favorited
                ? "border-[#D4A853] bg-[#D4A853] text-[#0A0D12]"
                : "border-white/20 bg-black/60 text-white hover:bg-white/15",
            )}
            onClick={() => onToggleFavorite(current)}
            aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
          >
            <Heart className={cn("h-4 w-4", favorited && "fill-current")} />
            <span className="hidden sm:inline">{favorited ? "Favorited" : "Favorite"}</span>
          </button>
        ) : null}
        {onToggleInspo && current.id ? (
          <button
            type="button"
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition sm:text-sm",
              bookmarked
                ? "border-orange-400/60 bg-orange-500 text-black"
                : "border-white/20 bg-black/60 text-white hover:bg-white/15",
            )}
            onClick={() => onToggleInspo(current)}
            aria-label={bookmarked ? "Remove from Inspos" : "Save to Inspos"}
          >
            <Bookmark className={cn("h-4 w-4", bookmarked && "fill-current")} />
            <span className="hidden sm:inline">{bookmarked ? "Saved" : "Inspo"}</span>
          </button>
        ) : null}
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/15"
          onClick={() => setZoomed((z) => !z)}
          aria-label={zoomed ? "Zoom out" : "Zoom in"}
        >
          {zoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
        </button>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/15"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            className="absolute left-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/15 sm:left-6 sm:flex"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate((index - 1 + images.length) % images.length);
            }}
            aria-label="Previous image"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            className="absolute right-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/15 sm:right-6 sm:flex"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate((index + 1) % images.length);
            }}
            aria-label="Next image"
          >
            <ChevronRight size={24} />
          </button>
        </>
      )}

      <div
        className={cn(
          "relative flex max-h-[86dvh] max-w-full items-center justify-center",
          zoomed ? "overflow-auto" : "overflow-hidden",
        )}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={watermarked ? (e) => e.preventDefault() : undefined}
      >
        <div className="relative inline-flex max-h-[84dvh] max-w-full overflow-hidden rounded-lg">
          <motion.img
            key={current.src}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: zoomed ? 1.65 : 1 }}
            transition={{ duration: 0.2 }}
            src={toMediaCdnUrl(current.src)}
            alt={current.alt}
            draggable={!watermarked}
            onDoubleClick={() => setZoomed((z) => !z)}
            className={cn(
              "max-h-[84dvh] max-w-full rounded-lg object-contain select-none",
              zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
            )}
          />
          {watermarked ? <WatermarkOverlay label={watermarkLabel} /> : null}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full bg-black/60 px-3.5 py-1.5 text-xs text-zinc-300 backdrop-blur sm:text-sm">
        <span>
          {index + 1} / {images.length}
        </span>
        {images.length > 1 ? (
          <span className="hidden text-zinc-500 sm:inline">· Swipe or use arrow keys</span>
        ) : null}
      </div>
    </div>
  );
}
