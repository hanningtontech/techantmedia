import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Bookmark, Camera, CreditCard, FileText, Film, Images, MessageCircle, PenLine } from "lucide-react";
import { ClientAccountPromo } from "@/components/tech-media/photography/ClientAccountPromo";
import { TechMediaLayout } from "@/components/tech-media/TechMediaLayout";
import { PhotoHeroSlideshow } from "@/components/tech-media/photography/PhotoHeroSlideshow";
import { CategoryGallery } from "@/components/tech-media/photography/CategoryGallery";
import { InspoSelectionBar } from "@/components/tech-media/photography/InspoSelectionBar";
import { VideographyPanel } from "@/components/tech-media/photography/VideographyPanel";
import { RateCardsPricing } from "@/components/tech-media/photography/RateCardsPricing";
import { RateCardPromo } from "@/components/tech-media/photography/RateCardPromo";
import { ContractsListContent } from "@/components/tech-media/photography/contracts/ContractsListContent";
import { PaymentDetailsPanel } from "@/components/tech-media/photography/PaymentDetailsPanel";
import { TalkToUsDialog } from "@/components/tech-media/photography/TalkToUsDialog";
import { ClientWordsStrip } from "@/components/tech-media/photography/ClientWordsStrip";
import { useFirebaseAuth, isClient } from "@/contexts/FirebaseAuthContext";
import { useInspoOptional } from "@/contexts/InspoContext";
import { useSiteContent } from "@/contexts/SiteContentContext";
import { scrollPageToTop } from "@/lib/scrollToTop";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import { trackWhatsAppClick } from "@/lib/analytics/adTracking";
import { WhatsAppIcon } from "@/components/tech-media/BrandIcons";
import { isRateCardsEnabled } from "@/lib/tech-media/rateCardsEnabled";
import { listedRateCardGroups } from "@/lib/tech-media/rateCardsVisible";
import { cn } from "@/lib/utils";

type Panel = "photography" | "videography" | "rates" | "payments" | "contracts";

function panelFromSearch(search: string, rateCardsEnabled: boolean): Panel {
  const p = new URLSearchParams(search).get("panel");
  if (p === "videography" || p === "video" || p === "contracts" || p === "payments") return p === "video" ? "videography" : p;
  if (p === "rates" && rateCardsEnabled) return "rates";
  return "photography";
}

function openGroupIdFromLocation(search: string, hash: string): string | null {
  const params = new URLSearchParams(search);
  const group = params.get("group")?.trim();
  if (group) return group;
  const open = params.get("open")?.trim();
  if (open) return open;
  if (hash.startsWith("#rate-group-")) return hash.slice("#rate-group-".length);
  if (hash.startsWith("#rate-card-")) return hash.slice("#rate-card-".length);
  return null;
}

export default function PhotographyPage() {
  const { content } = useSiteContent();
  const { user, profile } = useFirebaseAuth();
  const inspo = useInspoOptional();
  const clientSignedIn = !!user && isClient(profile);
  const [talkOpen, setTalkOpen] = useState(false);

  const {
    brand,
    photoGallery,
    photoHeroSlides,
    photoCategories,
    videoGallery,
    videoCategories,
    rateCardGroups,
    photographySettings,
  } = content;

  const rateCardsEnabled = isRateCardsEnabled(photographySettings);
  const listedRateGroups = useMemo(
    () => listedRateCardGroups(rateCardGroups),
    [rateCardGroups],
  );

  const [location] = useLocation();
  const search = useSearch();
  const [panel, setPanel] = useState<Panel>(() =>
    panelFromSearch(window.location.search, rateCardsEnabled),
  );

  useEffect(() => {
    const query = search || window.location.search;
    setPanel(panelFromSearch(query, rateCardsEnabled));
  }, [location, search, rateCardsEnabled]);

  useEffect(() => {
    if (!rateCardsEnabled && panel === "rates") {
      const url = new URL(window.location.href);
      url.searchParams.delete("panel");
      url.searchParams.delete("open");
      url.hash = "";
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      setPanel("photography");
    }
  }, [rateCardsEnabled, panel]);

  useEffect(() => {
    // Deep links to a specific rate-card category scroll themselves.
    if (panel === "rates" && openGroupIdFromLocation(window.location.search, window.location.hash)) return;
    scrollPageToTop("instant");
  }, [panel, location]);

  const selectPanel = useCallback(
    (id: Panel) => {
      if (id === "rates" && !rateCardsEnabled) return;
      setPanel(id);
      const url = new URL(window.location.href);
      url.hash = "";
      if (id === "photography") {
        url.searchParams.delete("panel");
        url.searchParams.delete("open");
        url.searchParams.delete("group");
        url.searchParams.delete("package");
      } else {
        url.searchParams.set("panel", id);
        if (id !== "rates") {
          url.searchParams.delete("open");
          url.searchParams.delete("group");
          url.searchParams.delete("package");
        }
      }
      const next = `${url.pathname}${url.search}`;
      window.history.replaceState({}, "", next);
      scrollPageToTop("instant");
    },
    [rateCardsEnabled],
  );

  const requestedGroup =
    panel === "rates" ? openGroupIdFromLocation(search || window.location.search, window.location.hash) : null;
  const requestedPackage =
    panel === "rates" ? new URLSearchParams(search || window.location.search).get("package")?.trim() || null : null;
  const initialOpenGroupId = (() => {
    if (!requestedGroup && !requestedPackage) return null;
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (requestedGroup) {
      const q = norm(requestedGroup);
      const hit =
        listedRateGroups.find((g) => g.id === requestedGroup) ??
        listedRateGroups.find((g) => norm(g.id) === q || norm(g.label) === q) ??
        listedRateGroups.find((g) => norm(g.id).includes(q) || norm(g.label).includes(q)) ??
        (/^video/.test(q) ? listedRateGroups.find((g) => g.category === "videography" || /video/i.test(g.label)) : undefined);
      if (hit) return hit.id;
    }
    if (requestedPackage) {
      const pq = norm(requestedPackage);
      const owner = listedRateGroups.find((g) =>
        g.packages.some((pk) => pk.id === requestedPackage || norm(pk.name) === pq),
      );
      if (owner) return owner.id;
    }
    return null;
  })();

  const whatsappNumber =
    normalizeWhatsAppNumber(photographySettings.whatsappNumber) ||
    normalizeWhatsAppNumber(brand.phone);
  const heroWhatsAppUrl = whatsappNumber
    ? buildWhatsAppUrl(whatsappNumber, `Hi ${brand.name}, I saw your ad and I'd like to inquire about a shoot.`)
    : "";

  const heroActions = (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href="/contact"
        className="inline-flex min-h-[46px] items-center justify-center rounded-md bg-white px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
      >
        Describe your shoot
      </Link>
      {heroWhatsAppUrl ? (
        <a
          href={heroWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsAppClick("home_hero")}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md border border-white/25 bg-black/45 px-5 py-3 text-sm font-medium text-white backdrop-blur-sm transition hover:border-white/50 hover:bg-black/65"
        >
          <WhatsAppIcon className="text-[18px] text-[#25D366]" aria-hidden />
          Chat on WhatsApp
        </a>
      ) : null}
      <button
        type="button"
        onClick={() => setTalkOpen(true)}
        className="hidden min-h-[46px] items-center justify-center gap-2 rounded-md border border-white/25 bg-black/45 px-5 py-3 text-sm font-medium text-white backdrop-blur-sm transition hover:border-white/50 hover:bg-black/65 sm:inline-flex"
      >
        <MessageCircle className="h-4 w-4" aria-hidden />
        Talk to us
      </button>
      <button
        type="button"
        onClick={() => selectPanel("payments")}
        className="hidden min-h-[46px] items-center justify-center gap-2 rounded-md border border-white/20 bg-black/35 px-4 py-3 text-sm font-medium text-zinc-200 backdrop-blur-sm transition hover:border-white/40 hover:text-white sm:inline-flex"
      >
        <CreditCard className="h-4 w-4" aria-hidden />
        How to pay
      </button>
    </div>
  );

  const tabs: { id: Panel; label: string; icon: typeof Camera }[] = [
    { id: "photography", label: "Photography", icon: Camera },
    { id: "videography", label: "Videography", icon: Film },
    ...(rateCardsEnabled
      ? [{ id: "rates" as const, label: "Packages", icon: CreditCard }]
      : []),
    { id: "payments", label: "M-Pesa Payments", icon: CreditCard },
    { id: "contracts", label: "Contracts", icon: FileText },
  ];

  const inspoCount = inspo?.count ?? 0;

  return (
    <TechMediaLayout fullBleedMain={panel !== "rates"}>
      <div className="bg-[#0b0b0d] pb-16 md:pb-0">
        {panel === "photography" ? (
          <PhotoHeroSlideshow
            slides={photoHeroSlides}
            title={photographySettings.heroTitle}
            subtitle={photographySettings.heroSubtitle}
            defaultAnimation={photographySettings.globalHeroAnimation}
            actions={heroActions}
          />
        ) : null}

        {/* Classic underline sub-navigation */}
        <div className="tm-sticky-below-nav border-b border-white/10 bg-[#0b0b0d]/95 backdrop-blur-md">
          <div className="tm-scroll-row mx-auto flex max-w-7xl items-center justify-start gap-1 px-4 sm:justify-center sm:gap-4 sm:px-6">
            {tabs.map(({ id, label, icon: Icon }) => {
              const active = panel === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectPanel(id)}
                  className={cn(
                    "inline-flex min-h-[46px] shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-medium transition-colors sm:px-4 sm:text-sm",
                    active
                      ? "border-white text-white"
                      : "border-transparent text-zinc-400 hover:text-zinc-200",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {panel === "photography" ? (
          <>
            <CategoryGallery categories={photoCategories} photos={photoGallery} />
            <ClientWordsStrip />
            <section className="border-t border-white/10 bg-[#0b0b0d]">
              <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
                <div className="mb-8 max-w-2xl">
                  <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
                    Payments
                  </p>
                  <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    Simple M-Pesa payments
                  </h2>
                  <p className="mt-1.5 text-sm text-zinc-400">
                    Pay your deposit, shoot balance, gallery unlock, or archive fee directly via Buy Goods Till and confirm right here.
                  </p>
                </div>
                <PaymentDetailsPanel />
              </div>
            </section>
            <ClientAccountPromo />
            <InspoSelectionBar className="bottom-20 md:bottom-4" />
            {rateCardsEnabled ? <RateCardPromo groups={listedRateGroups} /> : null}
          </>
        ) : panel === "videography" ? (
          <>
            <VideographyPanel
              brand={brand}
              videos={videoGallery}
              categories={videoCategories}
              rateCardGroups={rateCardsEnabled ? listedRateGroups : []}
            />
            {rateCardsEnabled ? <RateCardPromo groups={listedRateGroups} /> : null}
          </>
        ) : panel === "payments" ? (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
            <div className="mb-8 max-w-2xl">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
                Studio Billing
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                M-Pesa Payment Details & Confirmation
              </h1>
              <p className="mt-2 text-sm text-zinc-400">
                Use our official Buy Goods Till below for booking deposits, shoot balances, gallery unlocks, and media storage plans.
              </p>
            </div>
            <PaymentDetailsPanel />
          </section>
        ) : panel === "contracts" ? (
          <ContractsListContent embedded />
        ) : rateCardsEnabled ? (
          <>
            <RateCardsPricing
              groups={listedRateGroups}
              photoCategories={photoCategories}
              settings={photographySettings}
              brand={brand}
              variant="page"
              initialOpenGroupId={initialOpenGroupId}
              initialPackage={requestedPackage}
            />
            <section className="border-t border-white/10 bg-[#0b0b0d]">
              <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                <PaymentDetailsPanel defaultPurpose="Booking Deposit" />
              </div>
            </section>
          </>
        ) : null}

      </div>

      {/* Classic mobile bottom quick-action bar */}
      <nav
        aria-label="Quick photography actions"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b0b0d]/95 px-2 py-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => {
              if (panel !== "photography") selectPanel("photography");
              document.getElementById("portfolio-gallery")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium text-zinc-300 active:bg-white/10"
          >
            <Camera className="h-4 w-4 text-zinc-200" />
            Work
          </button>
          <Link
            href="/inspos"
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium text-zinc-300 active:bg-white/10"
          >
            <Bookmark className="h-4 w-4 text-zinc-200" />
            <span>Inspos{inspoCount > 0 ? ` (${inspoCount})` : ""}</span>
          </Link>
          <Link
            href="/contact"
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md bg-white text-[11px] font-semibold text-zinc-950"
          >
            <PenLine className="h-4 w-4" />
            Plan
          </Link>
          <button
            type="button"
            onClick={() => setTalkOpen(true)}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium text-zinc-300 active:bg-white/10"
          >
            <MessageCircle className="h-4 w-4 text-zinc-200" />
            Talk
          </button>
          <Link
            href={clientSignedIn ? "/photography/my-gallery" : "/photography/account"}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium text-zinc-300 active:bg-white/10"
          >
            <Images className="h-4 w-4 text-zinc-200" />
            {clientSignedIn ? "Gallery" : "Client"}
          </Link>
        </div>
      </nav>

      <TalkToUsDialog
        open={talkOpen}
        onOpenChange={setTalkOpen}
        onOpenPayments={() => selectPanel("payments")}
      />
    </TechMediaLayout>
  );
}
