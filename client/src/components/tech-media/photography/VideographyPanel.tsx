import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Play } from "lucide-react";
import type { RateCardGroup, SiteBrand, SiteVideoItem, VideoCategory } from "@/lib/portfolio/portfolioTypes";
import { useShuffledOnce } from "@/hooks/useShuffledOnce";
import { useShuffledGalleryVideos } from "@/hooks/useShuffledGalleryVideos";
import { TechantLogo, TmpFilmsSignature, WhatsAppIcon, MpesaIcon } from "@/components/tech-media/BrandIcons";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";
import { RATE_CARDS_PAGE_HREF, rateCardGroupHref } from "@/lib/tech-media/routes";
import { cn } from "@/lib/utils";

type Props = {
  brand: SiteBrand;
  videos: SiteVideoItem[];
  categories: VideoCategory[];
  /** Listed rate-card categories, used to deep-link "Video packages" and film category labels. */
  rateCardGroups?: RateCardGroup[];
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The Videography rate-card category, if one is listed. */
function findVideographyGroup(groups: RateCardGroup[]): RateCardGroup | undefined {
  return (
    groups.find((g) => g.category === "videography") ??
    groups.find((g) => /video|film/.test(norm(g.label)))
  );
}

/**
 * Best rate-card category for a video category label, e.g. "Wedding films" ->
 * the wedding packages, "Brand & product" -> corporate. Falls back to Videography.
 */
function matchRateGroupForVideoCategory(label: string, groups: RateCardGroup[]): RateCardGroup | undefined {
  const video = findVideographyGroup(groups);
  const l = norm(label);
  if (!l) return video;
  const words = l.split(" ").filter((w) => w.length > 3 && !["films", "film", "video", "videos"].includes(w));
  const direct = groups.find((g) => {
    const gl = norm(g.label);
    return gl === l || words.some((w) => gl.includes(w.replace(/s$/, "")));
  });
  if (direct) return direct;
  if (/wedding|bride|groom/.test(l)) {
    const wedding = groups.find((g) => g.category === "wedding" || /wedding/.test(norm(g.label)));
    if (wedding) return wedding;
  }
  if (/brand|product|commercial|corporate/.test(l)) {
    const corp = groups.find((g) => g.category === "corporate" || /corporate|brand|commercial/.test(norm(g.label)));
    if (corp) return corp;
  }
  if (/event|birthday|party/.test(l)) {
    const ev = groups.find((g) => g.category === "events");
    if (ev) return ev;
  }
  return video;
}

/**
 * Click-to-play YouTube facade: only the poster image loads until the visitor
 * presses play, so no YouTube iframe is created up front.
 */
function FilmFacade({
  embedId,
  title,
  large = false,
}: {
  embedId: string;
  title: string;
  large?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  // maxresdefault is a true 16:9 thumbnail; fall back to hqdefault (4:3 with
  // letterbox bars) which we scale up so the bars are cropped away.
  const [thumb, setThumb] = useState<"maxres" | "hq">("maxres");

  if (playing) {
    return (
      <iframe
        title={title}
        src={"https://www.youtube.com/embed/" + embedId + "?autoplay=1&rel=0"}
        className="absolute inset-0 h-full w-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="group relative block h-full w-full overflow-hidden border-0 p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4A853]"
      aria-label={"Play " + title}
    >
      <img
        src={"https://i.ytimg.com/vi/" + embedId + "/" + (thumb === "maxres" ? "maxresdefault" : "hqdefault") + ".jpg"}
        alt={title}
        loading="lazy"
        decoding="async"
        onLoad={(e) => {
          // YouTube serves a 120x90 placeholder when maxresdefault does not exist.
          if (thumb === "maxres" && e.currentTarget.naturalWidth <= 120) setThumb("hq");
        }}
        onError={() => {
          if (thumb === "maxres") setThumb("hq");
        }}
        className={cn(
          "absolute inset-0 h-full w-full object-cover transition-transform duration-500",
          thumb === "hq"
            ? "scale-[1.34] group-hover:scale-[1.4]"
            : "group-hover:scale-105",
        )}
      />
      <span
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
        aria-hidden
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span
          className={cn(
            "flex items-center justify-center rounded-full border border-[#D4A853]/60 bg-[#0A0D12]/75 text-[#F5F3EE] shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur-sm transition-all group-hover:scale-105 group-hover:border-[#D4A853] group-hover:bg-[#D4A853] group-hover:text-[#0E1117]",
            large ? "h-20 w-20" : "h-14 w-14",
          )}
        >
          <Play className={cn("ml-0.5 fill-current", large ? "h-8 w-8" : "h-6 w-6")} aria-hidden />
        </span>
      </span>
    </button>
  );
}

export function VideographyPanel({ brand, videos, categories, rateCardGroups = [] }: Props) {
  const [activeCategory, setActiveCategory] = useState<string | "all">("all");

  const visibleCategoriesBase = useMemo(() => categories.filter((c) => c.visible), [categories]);
  const listedVideos = useMemo(() => videos.filter((v) => v.visible !== false), [videos]);
  const visibleCategories = useShuffledOnce(visibleCategoriesBase, "videography-categories");
  const shuffledVideos = useShuffledGalleryVideos(listedVideos, "videography-videos");

  const categoryLabel = (id: string) => categories.find((c) => c.id === id)?.label ?? "";
  const videographyGroup = findVideographyGroup(rateCardGroups);
  const videoPackagesHref = videographyGroup ? rateCardGroupHref(videographyGroup.id) : RATE_CARDS_PAGE_HREF;
  const categoryPackagesHref = (categoryId: string) => {
    const match = matchRateGroupForVideoCategory(categoryLabel(categoryId), rateCardGroups);
    return match ? rateCardGroupHref(match.id) : videoPackagesHref;
  };

  const filtered = useMemo(() => {
    if (activeCategory === "all") return shuffledVideos;
    return shuffledVideos.filter((v) => v.categoryId === activeCategory);
  }, [activeCategory, shuffledVideos]);

  // Spotlight: the featured film in the current filter, otherwise the first film.
  const spotlight = filtered.find((v) => v.featured) ?? filtered[0] ?? null;
  const rest = spotlight ? filtered.filter((v) => v.id !== spotlight.id) : [];

  const waNumber = normalizeWhatsAppNumber(brand.phone);
  const waHref = waNumber
    ? buildWhatsAppUrl(waNumber, "Hi " + brand.name + ", I'd like to book video coverage.")
    : null;

  const pill = (active: boolean) =>
    cn(
      "min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
      active
        ? "bg-[#D4A853] text-[#0E1117] shadow-[0_4px_12px_rgba(212,168,83,0.3)]"
        : "border border-white/10 bg-[#161B26] text-zinc-300 shadow-[0_2px_6px_rgba(0,0,0,0.35)] hover:border-[#D4A853]/50 hover:text-white",
    );

  return (
    <div className="bg-[#0A0D12]">
      <div className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="rounded-2xl border border-white/10 bg-[#10131A] px-4 py-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_24px_60px_rgba(0,0,0,0.45)] sm:px-8 sm:py-10 lg:px-12">
          {/* Co-branded cinema header */}
          <header className="pb-6 sm:pb-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="flex flex-col">
                    <TmpFilmsSignature className="h-7 sm:h-9" />
                  </div>
                  <span className="hidden h-10 w-px bg-white/10 sm:block" aria-hidden />
                  <div className="flex items-center gap-2.5">
                    <TechantLogo className="h-10 w-10 sm:h-12 sm:w-12" />
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-300">{brand.name}</span>
                  </div>
                </div>
                <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#F5F3EE] sm:text-4xl">
                  Films, reels & event highlights
                </h1>
                <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                  Cinematic video coverage for weddings, events and brands, filmed and edited by TMP FILMS_KE for{" "}
                  {brand.name}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
                <Link
                  href="/contact?shoot=Videography"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D4A853] px-4 py-2.5 text-sm font-semibold text-[#0E1117] shadow-[0_8px_20px_rgba(212,168,83,0.22)] transition hover:bg-[#E0B866]"
                >
                  Book video coverage
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href={videoPackagesHref}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-[#161B26] px-4 py-2.5 text-sm font-semibold text-[#F5F3EE] transition hover:border-[#D4A853]/50"
                >
                  Video packages
                </Link>
                {waHref ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-white/15 bg-[#161B26] px-4 py-2.5 text-sm font-semibold text-[#F5F3EE] transition hover:border-[#25D366]/60"
                  >
                    <WhatsAppIcon className="text-[18px] text-[#25D366]" />
                    WhatsApp
                  </a>
                ) : null}
              </div>
            </div>
            <div className="mt-6 h-0.5 bg-gradient-to-r from-[#D4A853] via-[#D4A853]/50 to-[#D4A853]/10 sm:mt-8" aria-hidden />
          </header>

          {/* Category filter */}
          {visibleCategories.length > 0 ? (
            <div className="tm-scroll-row flex items-center gap-2 pb-1" role="group" aria-label="Film categories">
              <button type="button" onClick={() => setActiveCategory("all")} className={pill(activeCategory === "all")}>
                All films
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={pill(activeCategory === cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <p className="py-16 text-center text-sm text-zinc-400">Films coming soon.</p>
          ) : (
            <>
              {/* Featured spotlight film */}
              {spotlight ? (
                <article className="mt-6 overflow-hidden rounded-xl border border-[#D4A853]/30 bg-[#161B26] shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:mt-8">
                  <span className="block h-1 w-full bg-[#D4A853]" aria-hidden />
                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                    <FilmFacade embedId={spotlight.embedId} title={spotlight.title} large />
                  </div>
                  <div className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-7 sm:py-6">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4A853]">
                        {spotlight.featured ? "Featured film" : "Spotlight"}
                        {categoryLabel(spotlight.categoryId) ? (
                          <>
                            {" · "}
                            <Link
                              href={categoryPackagesHref(spotlight.categoryId)}
                              className="underline-offset-4 hover:text-[#F5F3EE] hover:underline"
                            >
                              {categoryLabel(spotlight.categoryId)}
                            </Link>
                          </>
                        ) : null}
                      </p>
                      <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[#F5F3EE] sm:text-2xl">
                        {spotlight.title}
                      </h2>
                      {spotlight.description ? (
                        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-zinc-400">{spotlight.description}</p>
                      ) : null}
                    </div>
                    <TmpFilmsSignature className="h-4 shrink-0 sm:h-5" />
                  </div>
                </article>
              ) : null}

              {/* Remaining films */}
              {rest.length ? (
                <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-8 md:grid-cols-2 md:gap-6">
                  {rest.map((v) => (
                    <article
                      key={v.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4A853]/35"
                    >
                      <span className="block h-1 w-full bg-[#3B4A6B]" aria-hidden />
                      <div className="relative aspect-video w-full overflow-hidden bg-black">
                        <FilmFacade embedId={v.embedId} title={v.title} />
                      </div>
                      <div className="flex flex-1 flex-col px-5 py-4">
                        {categoryLabel(v.categoryId) ? (
                          <Link
                            href={categoryPackagesHref(v.categoryId)}
                            className="self-start text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4A853] underline-offset-4 hover:underline"
                          >
                            {categoryLabel(v.categoryId)}
                          </Link>
                        ) : null}
                        <h3 className="mt-1 text-base font-bold tracking-tight text-[#F5F3EE] sm:text-lg">{v.title}</h3>
                        {v.description ? (
                          <p className="mt-1 text-sm leading-relaxed text-zinc-400">{v.description}</p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </>
          )}

          {/* Compact studio strip */}
          <div className="mt-8 flex flex-col gap-4 border-t border-white/10 pt-5 sm:mt-10 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-medium text-zinc-300 transition hover:text-white"
                >
                  <WhatsAppIcon className="text-[17px] text-[#25D366]" />
                  Chat on WhatsApp
                </a>
              ) : null}
              <Link
                href="/?panel=payments"
                className="inline-flex items-center gap-2 font-medium text-zinc-300 transition hover:text-white"
              >
                <MpesaIcon className="text-[18px]" />
                M-Pesa Till <span className="tabular-nums text-[#D4A853]">{MPESA_PAYMENT.tillNumber}</span>
              </Link>
            </div>
            <Link
              href="/contact?shoot=Videography"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#F5F3EE] underline-offset-4 hover:text-[#D4A853] hover:underline"
            >
              Book video coverage
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
