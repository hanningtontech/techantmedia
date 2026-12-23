import { useCallback, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Bookmark } from "lucide-react";
import type { PhotoCategory, SitePhotoItem } from "@/lib/portfolio/portfolioTypes";
import { JustifiedGalleryGrid } from "@/components/tech-media/photography/JustifiedGalleryGrid";
import { PhotoLightbox } from "./PhotoLightbox";
import { buildPhotosByCategory } from "@/lib/portfolio/galleryUtils";
import { useInspoOptional } from "@/contexts/InspoContext";
import { cn } from "@/lib/utils";
import { useGalleryPreviewLimit } from "@/hooks/useGalleryPreviewLimit";
import { useShuffledOnce } from "@/hooks/useShuffledOnce";
import { useShuffledPhotosByCategory } from "@/hooks/useShuffledPhotosByCategory";

type Props = {
  categories: PhotoCategory[];
  photos: SitePhotoItem[];
};

const GALLERY_SHELL =
  "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

export function CategoryGallery({ categories, photos }: Props) {
  const [activeCategory, setActiveCategory] = useState<string | "all">("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const { previewCount, previewRowHeight, isUltraWide } = useGalleryPreviewLimit();
  const inspo = useInspoOptional();

  const visibleCategoriesBase = useMemo(
    () => categories.filter((c) => c.visible),
    [categories],
  );

  const visibleCategories = useShuffledOnce(visibleCategoriesBase, "photo-gallery-categories");

  const photosByCategoryOrdered = useMemo(
    () => buildPhotosByCategory(photos, visibleCategories),
    [photos, visibleCategories],
  );

  const photosByCategory = useShuffledPhotosByCategory(photosByCategoryOrdered, "photo-gallery");

  const filteredSections = useMemo(() => {
    if (activeCategory === "all") {
      return visibleCategories
        .map((cat) => ({ cat, items: photosByCategory.get(cat.id) ?? [] }))
        .filter((s) => s.items.length > 0);
    }
    const cat = visibleCategories.find((c) => c.id === activeCategory);
    if (!cat) return [];
    const items = photosByCategory.get(cat.id) ?? [];
    return items.length ? [{ cat, items }] : [];
  }, [activeCategory, photosByCategory, visibleCategories]);

  const flatImages = useMemo(
    () =>
      filteredSections.flatMap((s) =>
        s.items.slice(0, previewCount).map((p) => ({
          src: p.src,
          alt: p.alt,
          id: p.id,
          categoryId: p.categoryId,
        })),
      ),
    [filteredSections, previewCount],
  );

  const openLightbox = (photoId: string) => {
    const idx = flatImages.findIndex((i) => i.id === photoId);
    if (idx >= 0) setLightboxIndex(idx);
  };

  const handleToggleInspo = useCallback(
    (photo: { id?: string; src: string; alt: string; categoryId?: string }) => {
      if (!inspo || !photo.id) return;
      inspo.toggle({
        id: photo.id,
        src: photo.src,
        alt: photo.alt,
        categoryId: photo.categoryId,
      });
    },
    [inspo],
  );

  const totalPhotos = useMemo(
    () => Array.from(photosByCategory.values()).reduce((n, list) => n + list.length, 0),
    [photosByCategory],
  );

  if (!totalPhotos) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="tm-muted text-center">Gallery coming soon.</p>
      </section>
    );
  }

  return (
    <section id="portfolio-gallery" className="w-full py-12 sm:py-16 lg:py-20">
      <div className={cn(GALLERY_SHELL, "flex flex-col gap-5 md:flex-row md:items-end md:justify-between")}>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">Portfolio</p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Selected Work
          </h2>
          <p className="mt-1.5 max-w-lg text-sm text-zinc-400">
            Tap any photograph to view full-screen, or bookmark shots you love to include in your shoot brief.
          </p>
        </div>

        <div className="tm-scroll-row flex items-center gap-1.5 pb-1 md:flex-wrap md:pb-0">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={cn(
              "min-h-[40px] shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
              activeCategory === "all"
                ? "bg-white text-zinc-950"
                : "border border-white/15 text-zinc-300 hover:border-white/30 hover:text-white",
            )}
          >
            All ({totalPhotos})
          </button>
          {visibleCategories.map((cat) => {
            const count = photosByCategory.get(cat.id)?.length ?? 0;
            if (count === 0) return null;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(active ? "all" : cat.id)}
                className={cn(
                  "min-h-[40px] shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                  active
                    ? "bg-white text-zinc-950"
                    : "border border-white/15 text-zinc-300 hover:border-white/30 hover:text-white",
                )}
              >
                {cat.label}
              </button>
            );
          })}
          <Link
            href="/inspos"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md border border-white/15 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/35 hover:text-white sm:text-sm"
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden />
            Inspos{inspo && inspo.count > 0 ? ` (${inspo.count})` : ""}
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-10 flex w-full max-w-7xl flex-col gap-12 px-4 sm:mt-14 sm:gap-16 sm:px-6 lg:px-8">
        {filteredSections.map(({ cat, items }) => {
          const preview = items.slice(0, previewCount);
          const hasMore = items.length > previewCount;
          const categoryHref = `/photography/gallery/${cat.slug}`;
          return (
            <div key={cat.id} id={`gallery-${cat.slug}`} className="border-t border-white/10 pt-8 sm:pt-10">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
                <div className="min-w-0">
                  <Link href={categoryHref} className="group inline-block">
                    <h3 className="text-xl font-semibold tracking-tight text-white transition-opacity group-hover:opacity-80 sm:text-2xl">
                      {cat.label}
                    </h3>
                  </Link>
                  {cat.description ? (
                    <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                      {cat.description}
                    </p>
                  ) : null}
                </div>
                <Link
                  href={categoryHref}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 text-sm font-medium text-zinc-300 transition-colors hover:text-white"
                >
                  {hasMore ? `View all ${items.length}` : `Open gallery (${items.length})`}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <JustifiedGalleryGrid
                items={preview}
                onOpen={openLightbox}
                className="tm-gallery-category-grid w-full overflow-hidden"
                targetRowHeight={previewRowHeight}
                boxSpacing={isUltraWide ? 8 : 6}
                fitContent
                showInspoBookmarks={Boolean(inspo)}
                isInspoBookmarked={inspo?.isSelected}
                onInspoBookmark={handleToggleInspo}
              />
            </div>
          );
        })}
      </div>

      {lightboxIndex !== null ? (
        <PhotoLightbox
          images={flatImages}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
          isInspoBookmarked={inspo?.isSelected}
          onToggleInspo={inspo ? handleToggleInspo : undefined}
        />
      ) : null}
    </section>
  );
}
