import { useEffect, useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft, ArrowRight, Bookmark, Copy, MessageCircle, Share2 } from "lucide-react";
import { TechMediaLayout } from "@/components/tech-media/TechMediaLayout";
import { JustifiedGalleryGrid } from "@/components/tech-media/photography/JustifiedGalleryGrid";
import { PhotoLightbox } from "@/components/tech-media/photography/PhotoLightbox";
import { useInspo } from "@/contexts/InspoContext";
import { useSiteContent } from "@/contexts/SiteContentContext";
import { fetchInspoBoard, type InspoBoard } from "@/lib/portfolio/inspoBoards";
import { buildPhotosByCategory } from "@/lib/portfolio/galleryUtils";
import { INSPO_NOTE_STORAGE_KEY } from "@/lib/tech-media/studioSubmissions";
import {
  buildInspoWhatsAppMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppNumber,
} from "@/lib/tech-media/whatsapp";
import type { SitePhotoItem } from "@/lib/portfolio/portfolioTypes";
import { scrollPageToTop } from "@/lib/scrollToTop";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function boardToSitePhotos(board: InspoBoard): SitePhotoItem[] {
  return board.photos.map((p, i) => ({
    id: p.id,
    src: p.src,
    alt: p.alt,
    categoryId: p.categoryId ?? "",
    tall: false,
    featured: false,
    order: i,
    orientation: "auto",
  }));
}

export default function InsposPage() {
  const [, shareParams] = useRoute("/inspos/:boardId");
  const boardId = shareParams?.boardId;
  const isSharedView = Boolean(boardId);

  const { content } = useSiteContent();
  const { brand, photographySettings, photoCategories, photoGallery } = content;
  const inspo = useInspo();

  const [tab, setTab] = useState<"studio" | "saved">(() => (inspo.count > 0 ? "saved" : "studio"));
  const [studioCategory, setStudioCategory] = useState<string>("all");
  const [sharedBoard, setSharedBoard] = useState<InspoBoard | null>(null);
  const [loading, setLoading] = useState(isSharedView);
  const [clientName, setClientName] = useState("");
  const [inspoNote, setInspoNote] = useState(() => {
    try {
      return localStorage.getItem(INSPO_NOTE_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [shareUrl, setShareUrl] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const whatsappNumber =
    normalizeWhatsAppNumber(photographySettings.whatsappNumber) ||
    normalizeWhatsAppNumber(brand.phone);

  useEffect(() => {
    scrollPageToTop("instant");
  }, [boardId]);

  useEffect(() => {
    if (!boardId) {
      setSharedBoard(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetchInspoBoard(boardId)
      .then((b) => setSharedBoard(b))
      .finally(() => setLoading(false));
  }, [boardId]);

  const visibleCategories = useMemo(
    () => photoCategories.filter((c) => c.visible),
    [photoCategories],
  );

  const photosByCat = useMemo(
    () => buildPhotosByCategory(photoGallery, visibleCategories),
    [photoGallery, visibleCategories],
  );

  const studioItems: SitePhotoItem[] = useMemo(() => {
    if (studioCategory === "all") {
      return visibleCategories.flatMap((c) => photosByCat.get(c.id) ?? []);
    }
    return photosByCat.get(studioCategory) ?? [];
  }, [photosByCat, studioCategory, visibleCategories]);

  const savedItems: SitePhotoItem[] = useMemo(
    () =>
      inspo.photos.map((p, i) => ({
        id: p.id,
        src: p.src,
        alt: p.alt,
        categoryId: p.categoryId ?? "",
        tall: false,
        featured: false,
        order: i,
        orientation: "auto" as const,
      })),
    [inspo.photos],
  );

  const activeItems: SitePhotoItem[] = isSharedView
    ? sharedBoard
      ? boardToSitePhotos(sharedBoard)
      : []
    : tab === "saved"
      ? savedItems
      : studioItems;

  const updateNote = (val: string) => {
    setInspoNote(val);
    try {
      localStorage.setItem(INSPO_NOTE_STORAGE_KEY, val);
    } catch {
      // ignore
    }
  };

  const handleToggleInspo = (photo: { id?: string; src: string; alt: string; categoryId?: string }) => {
    if (!photo.id) return;
    inspo.toggle({
      id: photo.id,
      src: photo.src,
      alt: photo.alt,
      categoryId: photo.categoryId,
    });
  };

  const handlePublishShare = async () => {
    if (!inspo.count) {
      toast.error("Save a few photos to your moodboard first.");
      return;
    }
    setPublishing(true);
    try {
      const url = await inspo.publishShare({
        clientName: clientName.trim() || undefined,
        note: inspoNote.trim() || undefined,
      });
      setShareUrl(url);
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create share link.");
    } finally {
      setPublishing(false);
    }
  };

  const handleWhatsApp = async () => {
    if (!whatsappNumber) {
      toast.error("WhatsApp number is not configured.");
      return;
    }
    let url = shareUrl;
    if (!url) {
      setPublishing(true);
      try {
        url = await inspo.publishShare({
          clientName: clientName.trim() || undefined,
          note: inspoNote.trim() || undefined,
        });
        setShareUrl(url);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not create share link.");
        setPublishing(false);
        return;
      } finally {
        setPublishing(false);
      }
    }
    const msg = buildInspoWhatsAppMessage({
      brandName: brand.name,
      shareUrl: url,
      photoCount: inspo.count,
      clientName: clientName.trim() || undefined,
    });
    window.open(buildWhatsAppUrl(whatsappNumber, msg), "_blank", "noopener,noreferrer");
  };

  return (
    <TechMediaLayout>
      <div className="bg-[#0b0b0d]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to portfolio
          </Link>

          <div className="mt-4 flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
                Editorial Lookbook
              </p>
              <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-white">
                {isSharedView
                  ? sharedBoard?.clientName
                    ? `${sharedBoard.clientName}'s Inspos`
                    : "Shared Inspo Board"
                  : "Studio Inspos & Moodboard"}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm text-zinc-400">
                {isSharedView
                  ? sharedBoard?.note || "Curated reference frames shared with the studio."
                  : "Browse our studio references, bookmark the lighting and poses you love, then carry them straight into your shoot brief."}
              </p>
            </div>

            {!isSharedView ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab("studio")}
                  className={cn(
                    "min-h-[42px] rounded-md px-4 py-2 text-sm font-medium transition",
                    tab === "studio"
                      ? "bg-white text-zinc-950"
                      : "border border-white/15 text-zinc-300 hover:border-white/35 hover:text-white",
                  )}
                >
                  Studio Inspos
                </button>
                <button
                  type="button"
                  onClick={() => setTab("saved")}
                  className={cn(
                    "inline-flex min-h-[42px] items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium transition",
                    tab === "saved"
                      ? "bg-white text-zinc-950"
                      : "border border-white/15 text-zinc-300 hover:border-white/35 hover:text-white",
                  )}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  My Moodboard ({inspo.count})
                </button>
              </div>
            ) : null}
          </div>

          {/* Saved Moodboard Controls */}
          {!isSharedView && tab === "saved" ? (
            <div className="mt-6 rounded-lg border border-white/10 bg-[#111114] p-5 sm:p-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="inspo-note" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                    Note for the photographer
                  </label>
                  <input
                    id="inspo-note"
                    value={inspoNote}
                    onChange={(e) => updateNote(e.target.value)}
                    placeholder="What draws you to these shots? (lighting, mood, wardrobe...)"
                    className="w-full rounded-md border border-white/15 bg-[#0b0b0d] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="inspo-name" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                    Your name (for share link)
                  </label>
                  <input
                    id="inspo-name"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-md border border-white/15 bg-[#0b0b0d] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <Link
                  href="/contact"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
                >
                  Use these inspos in my shoot brief
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  disabled={publishing || inspo.count === 0}
                  onClick={() => void handlePublishShare()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/5 disabled:opacity-40"
                >
                  <Share2 className="h-4 w-4" />
                  Copy share link
                </button>
                {whatsappNumber ? (
                  <button
                    type="button"
                    disabled={publishing || inspo.count === 0}
                    onClick={() => void handleWhatsApp()}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/5 disabled:opacity-40"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Send on WhatsApp
                  </button>
                ) : null}
                {inspo.count > 0 ? (
                  <button
                    type="button"
                    onClick={() => inspo.clear()}
                    className="ml-auto text-xs text-zinc-500 hover:text-zinc-300"
                  >
                    Clear all
                  </button>
                ) : null}
              </div>

              {shareUrl ? (
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-white/10 bg-[#0b0b0d] px-3.5 py-2 text-xs text-zinc-300">
                  <span className="truncate">{shareUrl}</span>
                  <button
                    type="button"
                    className="ml-auto inline-flex items-center gap-1 font-medium text-white hover:underline"
                    onClick={() => void navigator.clipboard.writeText(shareUrl).then(() => toast.success("Copied."))}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Studio Inspos Category Filter */}
          {!isSharedView && tab === "studio" && visibleCategories.length > 0 ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="tm-scroll-row flex items-center gap-1.5 pb-1 sm:flex-wrap sm:pb-0">
                <button
                  type="button"
                  onClick={() => setStudioCategory("all")}
                  className={cn(
                    "min-h-[38px] shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition sm:text-sm",
                    studioCategory === "all"
                      ? "bg-white text-zinc-950"
                      : "border border-white/15 text-zinc-300 hover:border-white/35 hover:text-white",
                  )}
                >
                  All styles
                </button>
                {visibleCategories.map((cat) => {
                  const count = photosByCat.get(cat.id)?.length ?? 0;
                  if (!count) return null;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setStudioCategory(cat.id)}
                      className={cn(
                        "min-h-[38px] shrink-0 rounded-md px-3.5 py-1.5 text-xs font-medium transition sm:text-sm",
                        studioCategory === cat.id
                          ? "bg-white text-zinc-950"
                          : "border border-white/15 text-zinc-300 hover:border-white/35 hover:text-white",
                      )}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
              {inspo.count > 0 ? (
                <Link
                  href="/contact"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 sm:text-sm"
                >
                  Use {inspo.count} saved in shoot brief
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          ) : null}

          {/* Grid */}
          <div className="mt-8">
            {loading ? (
              <p className="py-16 text-center text-sm text-zinc-400">Loading…</p>
            ) : activeItems.length > 0 ? (
              <JustifiedGalleryGrid
                items={activeItems}
                onOpen={(id) => {
                  const idx = activeItems.findIndex((p) => p.id === id);
                  if (idx >= 0) setLightboxIndex(idx);
                }}
                className="tm-gallery-justified"
                targetRowHeight={240}
                boxSpacing={6}
                showInspoBookmarks={!isSharedView}
                isInspoBookmarked={inspo.isSelected}
                onInspoBookmark={handleToggleInspo}
              />
            ) : (
              <div className="rounded-lg border border-white/10 bg-[#111114] p-10 text-center">
                <p className="text-sm text-zinc-300">
                  {isSharedView
                    ? "This shared inspo board was not found."
                    : "You haven't bookmarked any inspos yet."}
                </p>
                {!isSharedView ? (
                  <button
                    type="button"
                    onClick={() => setTab("studio")}
                    className="mt-4 inline-flex min-h-[42px] items-center rounded-md bg-white px-4 py-2 text-sm font-semibold text-zinc-950"
                  >
                    Browse Studio Inspos
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>

      {lightboxIndex !== null ? (
        <PhotoLightbox
          images={activeItems.map((p) => ({ id: p.id, src: p.src, alt: p.alt }))}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
          isInspoBookmarked={!isSharedView ? inspo.isSelected : undefined}
          onToggleInspo={!isSharedView ? handleToggleInspo : undefined}
        />
      ) : null}
    </TechMediaLayout>
  );
}
