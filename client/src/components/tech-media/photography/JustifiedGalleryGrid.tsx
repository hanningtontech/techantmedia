import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import justifiedLayout from "justified-layout";
import type { SitePhotoItem } from "@/lib/portfolio/portfolioTypes";
import { getPhotoAspectRatio } from "@/lib/portfolio/photoDimensions";
import { toMediaCdnUrl } from "@/lib/mediaCdn";
import { usePreloadImages } from "@/lib/media/preloadImages";
import { cn } from "@/lib/utils";
import { Bookmark, Check, ImageOff } from "lucide-react";

type Props = {
  items: SitePhotoItem[];
  onOpen: (photoId: string) => void;
  className?: string;
  /** Target row height in px (scales with viewport). */
  targetRowHeight?: number;
  boxSpacing?: number;
  selectable?: boolean;
  isSelected?: (id: string) => boolean;
  onToggleSelect?: (photo: SitePhotoItem) => void;
  /** Floating bookmark on each tile (homepage previews + category pages). */
  showInspoBookmarks?: boolean;
  isInspoBookmarked?: (id: string) => boolean;
  onInspoBookmark?: (photo: SitePhotoItem) => void;
  /** Shrink grid height to fit rows (category previews). */
  fitContent?: boolean;
};

type LayoutBox = {
  photo: SitePhotoItem;
  top: number;
  left: number;
  width: number;
  height: number;
};

function useContainerWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return width;
}

/** Row height for justified rows on tablet/desktop. */
function resolveTargetRowHeight(
  containerWidth: number,
  itemCount: number,
  targetRowHeight: number,
  fitContent: boolean,
): number {
  if (!fitContent) {
    return Math.max(160, Math.min(targetRowHeight, Math.round(containerWidth / (itemCount > 6 ? 4 : 3))));
  }

  const minRow = Math.max(150, Math.round(targetRowHeight * 0.75));
  const idealTileWidth = Math.max(targetRowHeight * 1.1, 160);
  const photosPerRow = Math.min(
    itemCount,
    Math.max(2, Math.floor(containerWidth / idealTileWidth)),
  );
  const fromWidth = Math.round(containerWidth / photosPerRow);
  return Math.max(minRow, Math.min(targetRowHeight, fromWidth));
}

function TileContent({
  photo,
  onMeasured,
  selectable,
  selected,
  showInspoBookmark,
  inspoBookmarked,
  onInspoBookmark,
}: {
  photo: SitePhotoItem;
  onMeasured?: (id: string, ratio: number) => void;
  selectable?: boolean;
  selected?: boolean;
  showInspoBookmark?: boolean;
  inspoBookmarked?: boolean;
  onInspoBookmark?: (photo: SitePhotoItem) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const [errored, setErrored] = useState(false);
  // Grids load the lightweight WebP thumbnail when available; otherwise the (CDN) display image.
  const fullSrc = toMediaCdnUrl(photo.src);
  const thumbSrc = photo.thumbUrl ? toMediaCdnUrl(photo.thumbUrl) : "";
  const [useFullSrc, setUseFullSrc] = useState(false);
  const displaySrc = thumbSrc && !useFullSrc ? thumbSrc : fullSrc;

  // Cached images can finish before React attaches onLoad; sync from the element itself.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) setLoaded(true);
  }, [displaySrc]);

  return (
    <>
      {!loaded && !errored ? (
        // Soft placeholder sits BEHIND the image, so a decoded photo is never hidden by it.
        <span className="absolute inset-0 animate-pulse bg-[#141923]" aria-hidden />
      ) : null}
      {errored ? (
        <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-zinc-600">
          <ImageOff className="h-6 w-6" aria-hidden />
        </div>
      ) : (
        <img
          ref={imgRef}
          src={displaySrc}
          alt={photo.alt}
          loading="eager"
          decoding="async"
          draggable={false}
          onLoad={(e) => {
            setLoaded(true);
            if (!photo.aspectRatio && onMeasured) {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                onMeasured(photo.id, img.naturalWidth / img.naturalHeight);
              }
            }
          }}
          onError={() => {
            if (thumbSrc && !useFullSrc) {
              setUseFullSrc(true);
              return;
            }
            setErrored(true);
            setLoaded(true);
          }}
          className={cn(
            "relative block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]",
          )}
        />
      )}
      {selectable ? (
        <span
          className={cn(
            "absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/40 shadow-md transition-colors",
            selected ? "bg-orange-500 text-black" : "bg-black/55 text-white",
          )}
          aria-hidden
        >
          {selected ? <Check className="h-4 w-4" /> : null}
        </span>
      ) : null}
      {showInspoBookmark && onInspoBookmark ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspoBookmark(photo);
          }}
          className={cn(
            "absolute bottom-2 right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-md transition-all active:scale-95",
            inspoBookmarked
              ? "bg-orange-500 text-black ring-1 ring-orange-300/80"
              : "bg-black/60 text-white backdrop-blur-sm hover:bg-black/80",
          )}
          aria-label={inspoBookmarked ? "Remove from Inspos" : "Save to Inspos"}
          title={inspoBookmarked ? "Remove from Inspos" : "Save to Inspos"}
        >
          <Bookmark className={cn("h-4 w-4", inspoBookmarked && "fill-current")} />
        </button>
      ) : null}
    </>
  );
}

export function JustifiedGalleryGrid({
  items,
  onOpen,
  className,
  targetRowHeight = 220,
  boxSpacing = 4,
  selectable,
  isSelected,
  onToggleSelect,
  showInspoBookmarks,
  isInspoBookmarked,
  onInspoBookmark,
  fitContent = false,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const containerWidth = useContainerWidth(containerRef);
  const [refinedRatios, setRefinedRatios] = useState<Record<string, number>>({});

  const isMobileWidth = containerWidth > 0 && containerWidth < 640;

  const aspectRatios = useMemo(
    () =>
      items.map((photo) => {
        const refined = refinedRatios[photo.id];
        if (refined && refined > 0) return refined;
        return getPhotoAspectRatio(photo);
      }),
    [items, refinedRatios],
  );

  const layout = useMemo(() => {
    if (!containerWidth || isMobileWidth || !items.length) {
      return { boxes: [] as LayoutBox[], height: 0 };
    }

    const rowHeight = resolveTargetRowHeight(
      containerWidth,
      items.length,
      targetRowHeight,
      fitContent,
    );

    const geometry = justifiedLayout(aspectRatios, {
      containerWidth,
      targetRowHeight: rowHeight,
      boxSpacing,
      containerPadding: 0,
      maxNumRows: Number.POSITIVE_INFINITY,
      showWidows: true,
      widowLayoutStyle: "left",
    });

    const boxes: LayoutBox[] = geometry.boxes.map((b, i) => ({
      photo: items[i]!,
      top: b.top,
      left: b.left,
      width: b.width,
      height: b.height,
    }));

    return { boxes, height: geometry.containerHeight };
  }, [aspectRatios, boxSpacing, containerWidth, fitContent, isMobileWidth, items, targetRowHeight]);

  // Warm every tile on this page in the background as soon as the list is known,
  // so scrolling never reveals unloaded (black) tiles.
  const preloadUrls = useMemo(
    () => items.map((photo) => toMediaCdnUrl(photo.thumbUrl || photo.src)),
    [items],
  );
  usePreloadImages(preloadUrls);

  const onImageMeasured = useCallback((id: string, ratio: number) => {
    if (!Number.isFinite(ratio) || ratio <= 0) return;
    setRefinedRatios((prev) => {
      const existing = prev[id];
      if (existing != null && Math.abs(existing - ratio) < 0.05) return prev;
      return { ...prev, [id]: ratio };
    });
  }, []);

  if (!items.length) return null;

  const handleTileClick = (photo: SitePhotoItem) => {
    if (selectable && onToggleSelect) {
      onToggleSelect(photo);
      return;
    }
    onOpen(photo.id);
  };

  // On phones (< 640px), render a crisp 2-column grid — zero 120px cramping or stretched widow rows
  if (isMobileWidth) {
    return (
      <div ref={containerRef} className={cn("grid w-full grid-cols-2 gap-1.5", className)}>
        {items.map((photo, idx) => {
          const selected = isSelected?.(photo.id);
          const bookmarked = isInspoBookmarked?.(photo.id);
          const isLeadWide = items.length % 2 === 1 && idx === 0;
          return (
            <div
              key={photo.id}
              role="button"
              tabIndex={0}
              className={cn(
                "group relative cursor-pointer overflow-hidden rounded-lg bg-[#0d0d14] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500",
                isLeadWide ? "col-span-2 aspect-[16/10]" : "aspect-[4/5]",
                selectable && selected && "ring-2 ring-inset ring-orange-400",
              )}
              onClick={() => handleTileClick(photo)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleTileClick(photo);
                }
              }}
            >
              <TileContent
                photo={photo}
                selectable={selectable}
                selected={selected}
                showInspoBookmark={showInspoBookmarks}
                inspoBookmarked={bookmarked}
                onInspoBookmark={onInspoBookmark}
              />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full", className)}
      style={{
        height: layout.height || 1,
        minHeight:
          fitContent && items.length
            ? Math.max(180, Math.round(targetRowHeight * 0.85))
            : fitContent
              ? 0
              : 140,
      }}
    >
      {layout.boxes.map((box) => {
        const selected = isSelected?.(box.photo.id);
        const bookmarked = isInspoBookmarked?.(box.photo.id);
        return (
          <div
            key={box.photo.id}
            role="button"
            tabIndex={0}
            className={cn(
              "group absolute cursor-pointer overflow-hidden rounded-md bg-[#0d0d14] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500",
              selectable && selected && "ring-2 ring-inset ring-orange-400",
            )}
            style={{
              top: box.top,
              left: box.left,
              width: box.width,
              height: box.height,
            }}
            onClick={() => handleTileClick(box.photo)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleTileClick(box.photo);
              }
            }}
          >
            <TileContent
              photo={box.photo}
              onMeasured={onImageMeasured}
              selectable={selectable}
              selected={selected}
              showInspoBookmark={showInspoBookmarks}
              inspoBookmarked={bookmarked}
              onInspoBookmark={onInspoBookmark}
            />
          </div>
        );
      })}
    </div>
  );
}
