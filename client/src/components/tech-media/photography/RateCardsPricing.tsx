import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Download, Loader2, MessageCircle } from "lucide-react";
import type {
  PhotoCategory,
  PhotographySettings,
  RateCardGroup,
  RateCardPackage,
  SiteBrand,
} from "@/lib/portfolio/portfolioTypes";
import {
  getRateCardSamplesHref,
} from "@/lib/tech-media/rateCardAccent";
import { packageFeatures, packageIncludes } from "@/lib/tech-media/rateCardUtils";
import { ContractInfoLink } from "@/components/tech-media/photography/contracts/ContractInfoLink";
import { buildInquiryMessage, buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import { exportRateCardPosterPng } from "@/lib/tech-media/rateCardPosterExport";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";
import { cn } from "@/lib/utils";

const BRAND_LOGO_SRC = "/brand/techantmedia-logo.png";
const VIDEOGRAPHY_SIGNATURE_SRC = "/brand/tmp-films-ke-dark.png";

export type RateCardsVariant = "page" | "section" | "compact";

type Props = {
  groups: RateCardGroup[];
  photoCategories: PhotoCategory[];
  settings: PhotographySettings;
  brand: SiteBrand;
  variant?: RateCardsVariant;
  className?: string;
  initialOpenGroupId?: string | null;
  /** Optional package id or name to scroll to and briefly highlight. */
  initialPackage?: string | null;
};

type Section = { title: string; lines: string[] };

function isAddonGroup(group: RateCardGroup): boolean {
  return /add[-\s]?on|extra|upgrade/i.test(group.label);
}

function bookHref(group: RateCardGroup, pkgName: string, price: string): string {
  const q = new URLSearchParams({ package: pkgName, group: group.label });
  if (price) q.set("price", price);
  return `/contact?${q.toString()}`;
}

/** Turn CMS lines into poster sections. "LIVE STREAMING" or "Videography:" lines become gold-underlined headings. */
function toSections(lines: string[], defaultTitle: string): Section[] {
  const sections: Section[] = [];
  let current: Section = { title: defaultTitle, lines: [] };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const colonHeading = /^([A-Za-z][A-Za-z &/'-]{2,28}):\s*$/.exec(line);
    const capsHeading =
      line.length <= 28 && /^[A-Z][A-Z &/'-]+$/.test(line) && !/\d/.test(line);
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

function PosterSection({ section }: { section: Section }) {
  return (
    <div className="mt-5">
      <p className="border-b border-[#D4A853]/30 pb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F5F3EE]">
        {section.title}
      </p>
      <ul className="mt-2.5 space-y-1.5">
        {section.lines.map((line, i) => (
          <li key={`${section.title}-${i}`} className="flex gap-2.5 text-[13px] leading-relaxed text-zinc-300">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A853]" aria-hidden />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function featuredIndex(packages: RateCardPackage[]): number {
  const flagged = packages.findIndex((p) => p.highlight);
  if (flagged >= 0) return flagged;
  if (packages.length === 3) return 1;
  return -1;
}

function PackageCard({
  row,
  featured,
  highlighted = false,
  group,
  whatsappHref,
}: {
  row: RateCardPackage;
  featured: boolean;
  highlighted?: boolean;
  group: RateCardGroup;
  whatsappHref: string | null;
}) {
  const features = packageFeatures(row);
  const includes = packageIncludes(row);
  const sections = [
    ...toSections(features, "Overview"),
    ...toSections(includes, "What's Included"),
  ];
  const delivery = row.deliveryNote.trim() || group.deliveryNote.trim();
  const cta = row.ctaLabel?.trim() && !/whatsapp/i.test(row.ctaLabel) ? row.ctaLabel.trim() : "Book this package";

  return (
    <article
      id={`rate-package-${row.id}`}
      className={cn(
        "group relative flex scroll-mt-44 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#161B26] transition-all duration-200",
        "shadow-[0_18px_40px_rgba(0,0,0,0.48)] hover:-translate-y-1 hover:border-[#D4A853]/40 hover:shadow-[0_24px_52px_rgba(0,0,0,0.6)]",
        featured && "border-[#D4A853]/35",
        highlighted && "border-[#D4A853] ring-2 ring-[#D4A853]/70 shadow-[0_0_0_6px_rgba(212,168,83,0.15),0_24px_52px_rgba(0,0,0,0.6)]",
      )}
    >
      <span className={cn("block h-1 w-full", featured ? "bg-[#D4A853]" : "bg-[#3B4A6B]")} aria-hidden />
      <div className="flex flex-1 flex-col px-5 pb-6 pt-5 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-4">
          <h3 className="min-w-0 text-xl font-bold tracking-tight text-[#F5F3EE]">{row.name}</h3>
          <p className="shrink-0 text-right text-lg font-bold tracking-tight text-[#F5F3EE] tabular-nums sm:text-xl">
            {row.price}
            {row.priceSuffix.trim() ? (
              <span className="ml-1 text-xs font-medium text-zinc-400">/ {row.priceSuffix.trim()}</span>
            ) : null}
          </p>
        </div>

        {sections.length ? (
          <div>
            {sections.map((s, i) => (
              <PosterSection key={`${row.id}-s-${i}`} section={s} />
            ))}
          </div>
        ) : null}

        {delivery ? (
          <PosterSection section={{ title: "Delivery", lines: delivery.split(/\n|\s·\s/).map((s) => s.trim()).filter(Boolean) }} />
        ) : null}

        <div className="mt-auto pt-6">
          <Link
            href={bookHref(group, row.name, row.price)}
            className={cn(
              "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-all",
              "shadow-[0_6px_14px_rgba(15,23,42,0.18)] hover:shadow-[0_8px_18px_rgba(15,23,42,0.24)] active:translate-y-px",
              featured
                ? "bg-[#D4A853] text-[#0E1117] hover:bg-[#E0B866] shadow-[0_8px_20px_rgba(212,168,83,0.22)]"
                : "bg-[#F5F3EE] text-[#0E1117] hover:bg-white",
            )}
          >
            {cta}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
            <Link
              href="/?panel=payments"
              className="font-medium text-zinc-300 underline-offset-4 transition-colors hover:text-[#D4A853] hover:underline"
            >
              Pay deposit · Till 3062432
            </Link>
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-zinc-300 underline-offset-4 transition-colors hover:text-[#D4A853] hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function AddonPosterCard({ group }: { group: RateCardGroup }) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.48)]">
      <span className="block h-1 w-full bg-[#D4A853]" aria-hidden />
      <div className="px-5 pb-5 pt-5 sm:px-7">
        <p className="border-b border-[#D4A853]/30 pb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F5F3EE]">
          Add-ons & Extras
        </p>
        <dl>
          {group.packages.map((row) => {
            const lines = [...packageFeatures(row), ...packageIncludes(row)];
            const delivery = row.deliveryNote.trim();
            return (
              <div
                key={row.id}
                className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 border-b border-white/10 py-4 last:border-b-0"
              >
                <dt className="min-w-0">
                  <Link
                    href={bookHref(group, row.name, row.price)}
                    className="flex items-start gap-2.5 text-sm font-semibold text-[#F5F3EE] underline-offset-4 hover:underline sm:text-base"
                  >
                    <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4A853]" aria-hidden />
                    {row.name}
                  </Link>
                  {lines.length ? (
                    <p className="mt-1 pl-4 text-sm leading-relaxed text-zinc-300">{lines.join(" · ")}</p>
                  ) : null}
                  {delivery ? <p className="mt-1 pl-4 text-xs text-zinc-400">{delivery}</p> : null}
                </dt>
                <dd className="text-right text-sm font-bold text-[#F5F3EE] tabular-nums sm:text-base">
                  {row.price}
                  {row.priceSuffix.trim() ? (
                    <span className="block text-xs font-medium text-zinc-400">/ {row.priceSuffix.trim()}</span>
                  ) : null}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}

function PosterHeader({
  brandName,
  group,
  samplesHref,
  onDownload,
  downloading,
  downloadError,
}: {
  brandName: string;
  group: RateCardGroup;
  samplesHref: string | null;
  onDownload: () => void;
  downloading: boolean;
  downloadError: boolean;
}) {
  const label = group.label.trim() || "Packages";
  const subtitle = /package/i.test(label) ? label : `${label} Packages`;
  const heading = group.sectionTitle.trim() || "Packages Included";
  return (
    <div className="pb-6 sm:pb-7">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
          <img
            src={BRAND_LOGO_SRC}
            alt={`${brandName} logo`}
            width={512}
            height={512}
            loading="lazy"
            decoding="async"
            className="h-16 w-16 shrink-0 sm:h-20 sm:w-20 lg:h-24 lg:w-24"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#F5F3EE] sm:text-base">
              {brandName}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4A853]">{subtitle}</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-4xl">{heading}</h2>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:items-end">
          <div className="flex shrink-0 flex-wrap items-center gap-3 md:justify-end">
            {samplesHref ? (
              <Link
                href={samplesHref}
                className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F5F3EE] underline-offset-4 hover:text-[#D4A853] hover:underline"
              >
                View samples
              </Link>
            ) : null}
            <button
              type="button"
              onClick={onDownload}
              disabled={downloading}
              aria-label={`Download ${label} packages as a PNG image`}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#D4A853]/45 bg-[#D4A853]/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#F5F3EE] shadow-[0_4px_12px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)] transition-all hover:border-[#D4A853] hover:bg-[#D4A853]/20 active:translate-y-px disabled:cursor-wait disabled:opacity-70"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4A853]" aria-hidden />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#D4A853]" aria-hidden />
              )}
              {downloading ? "Generating PNG…" : "Download PNG"}
            </button>
          </div>
          {downloadError ? (
            <p role="alert" className="text-xs text-red-300">
              Couldn't create the PNG. Please try again.
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-6 h-0.5 bg-gradient-to-r from-[#D4A853] via-[#D4A853]/50 to-[#D4A853]/10" aria-hidden />
    </div>
  );
}

export function RateCardsPricing({
  groups,
  photoCategories,
  settings,
  brand,
  variant = "section",
  className,
  initialOpenGroupId = null,
  initialPackage = null,
}: Props) {
  const sorted = useMemo(
    () =>
      [...groups]
        .sort((a, b) => a.order - b.order)
        .map((g) => ({ ...g, packages: g.packages.filter((pk) => pk.visible !== false) }))
        .filter((g) => g.packages.length > 0),
    [groups],
  );

  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [downloadingGroupId, setDownloadingGroupId] = useState<string | null>(null);
  const [downloadErrorGroupId, setDownloadErrorGroupId] = useState<string | null>(null);
  const [highlightPackageId, setHighlightPackageId] = useState<string | null>(null);

  const primaryWhatsapp =
    normalizeWhatsAppNumber(settings.whatsappNumber) || normalizeWhatsAppNumber(brand.phone);
  const whatsappNumber =
    settings.rateCardWhatsappNumbers.map((n) => normalizeWhatsAppNumber(n)).find(Boolean) ||
    primaryWhatsapp;

  const whatsappFor = (group: RateCardGroup, row: RateCardPackage) => {
    if (!whatsappNumber) return null;
    return buildWhatsAppUrl(
      whatsappNumber,
      buildInquiryMessage({ brandName: brand.name, packageName: row.name, groupLabel: group.label, price: row.price }),
    );
  };

  const scrollToGroup = (id: string | null) => {
    setActiveGroupId(id);
    if (!id) {
      document.getElementById("rate-posters-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    document.getElementById(`rate-group-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    if (!initialOpenGroupId) return;
    const group = sorted.find((g) => g.id === initialOpenGroupId);
    if (!group) return;
    setActiveGroupId(initialOpenGroupId);
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const pkg = initialPackage
      ? group.packages.find((pk) => pk.id === initialPackage || norm(pk.name) === norm(initialPackage))
      : undefined;
    const t = window.setTimeout(() => {
      const target = pkg ? document.getElementById(`rate-package-${pkg.id}`) : null;
      (target ?? document.getElementById(`rate-group-${initialOpenGroupId}`))?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      if (pkg) setHighlightPackageId(pkg.id);
    }, 120);
    const clear = window.setTimeout(() => setHighlightPackageId(null), 3200);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(clear);
    };
  }, [initialOpenGroupId, initialPackage, sorted]);

  const downloadPoster = useCallback(
    async (group: RateCardGroup) => {
      setDownloadingGroupId(group.id);
      setDownloadErrorGroupId(null);
      try {
        await exportRateCardPosterPng(group, {
          brandName: brand.name,
          phone: brand.phone,
          whatsapp: whatsappNumber || undefined,
        });
      } catch (err) {
        console.error("[rate-card-poster] PNG export failed", err);
        setDownloadErrorGroupId(group.id);
      } finally {
        setDownloadingGroupId(null);
      }
    },
    [brand.name, brand.phone, whatsappNumber],
  );

  if (!sorted.length) return null;

  const pageTitle = settings.rateCardPageTitle || "Packages & pricing";
  const pageSubtitle =
    settings.rateCardPageSubtitle ||
    settings.rateCardHeaderTagline ||
    "Choose a category, compare what each package includes, and book the one that fits your shoot.";

  return (
    <section className={cn("bg-[#0b0b0d] pb-14", className)}>
      <div id="rate-posters-top" className="mx-auto max-w-7xl scroll-mt-32 px-4 pt-10 sm:px-6 sm:pt-14 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4A853]">Rate Card</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">{pageTitle}</h1>
          {pageSubtitle ? <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">{pageSubtitle}</p> : null}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <ContractInfoLink slug="photography-videography" />
            <ContractInfoLink slug="vixen-release" label="Vixen release" />
          </div>
        </div>
      </div>

      {sorted.length > 1 ? (
        <nav
          aria-label="Package categories"
          className="sticky top-[calc(var(--tm-nav-h)+3.25rem)] z-30 mt-8 border-y border-white/10 bg-[#0b0b0d]/95 backdrop-blur-md"
        >
          <div className="tm-scroll-row mx-auto flex max-w-7xl items-center gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => scrollToGroup(null)}
              className={cn(
                "min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                activeGroupId === null
                  ? "bg-[#D4A853] text-[#0E1117] shadow-[0_4px_12px_rgba(212,168,83,0.3)]"
                  : "border border-white/10 bg-[#161B26] text-zinc-300 shadow-[0_2px_6px_rgba(0,0,0,0.35)] hover:border-[#D4A853]/50 hover:text-white",
              )}
            >
              All
            </button>
            {sorted.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => scrollToGroup(g.id)}
                className={cn(
                  "min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                  activeGroupId === g.id
                    ? "bg-[#D4A853] text-[#0E1117] shadow-[0_4px_12px_rgba(212,168,83,0.3)]"
                    : "border border-white/10 bg-[#161B26] text-zinc-300 shadow-[0_2px_6px_rgba(0,0,0,0.35)] hover:border-[#D4A853]/50 hover:text-white",
                )}
              >
                {g.label.trim() || "Packages"}
              </button>
            ))}
          </div>
        </nav>
      ) : null}

      <div className="mx-auto mt-8 flex max-w-7xl flex-col gap-8 px-3 sm:mt-10 sm:gap-12 sm:px-6 lg:px-8">
        {sorted.map((group) => {
          const samplesHref = getRateCardSamplesHref(group, photoCategories);
          const featured = featuredIndex(group.packages);
          const addon = isAddonGroup(group);
          const count = group.packages.length;
          const label = group.label.trim() || "Packages";

          return (
            <article
              key={group.id}
              id={`rate-group-${group.id}`}
              className="scroll-mt-44 rounded-2xl border border-white/10 bg-[#10131A] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] px-4 py-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:px-8 sm:py-10 lg:px-12 lg:py-12"
            >
              <PosterHeader
                brandName={brand.name}
                group={group}
                samplesHref={samplesHref}
                onDownload={() => void downloadPoster(group)}
                downloading={downloadingGroupId === group.id}
                downloadError={downloadErrorGroupId === group.id}
              />

              {addon ? (
                <div className="mt-7 sm:mt-9">
                  <AddonPosterCard group={group} />
                </div>
              ) : (
                <div
                  className={cn(
                    "mt-7 grid grid-cols-1 items-stretch gap-5 sm:mt-9 sm:gap-6 md:grid-cols-2",
                    count >= 3 ? "lg:grid-cols-3" : count === 2 ? "lg:grid-cols-2" : "lg:max-w-md",
                    count === 4 && "lg:grid-cols-2 xl:grid-cols-4",
                  )}
                >
                  {group.packages.map((row, i) => (
                    <PackageCard
                      key={row.id}
                      row={row}
                      highlighted={highlightPackageId === row.id}
                      featured={i === featured}
                      group={group}
                      whatsappHref={whatsappFor(group, row)}
                    />
                  ))}
                </div>
              )}

              <div className="mt-8 border-t border-white/10 pt-5 sm:mt-10">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="text-center sm:text-left">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#D4A853]">
                      M-Pesa Buy Goods Till: {MPESA_PAYMENT.tillNumber} · {MPESA_PAYMENT.businessName}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-zinc-400">
                      {label} Packages
                    </p>
                  </div>
                  <div className="flex items-center justify-center sm:justify-end">
                    <img
                      src={VIDEOGRAPHY_SIGNATURE_SRC}
                      alt="TMP FILMS_KE"
                      width={686}
                      height={108}
                      loading="lazy"
                      decoding="async"
                      className="h-5 w-auto opacity-95 sm:h-6"
                    />
                  </div>
                </div>
                {group.footnote.trim() ? (
                  <p className="mx-auto mt-2 max-w-2xl text-xs leading-relaxed text-zinc-500">{group.footnote}</p>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
