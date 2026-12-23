import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { TechMediaLayout } from "@/components/tech-media/TechMediaLayout";
import { PhotoLightbox, WatermarkOverlay } from "@/components/tech-media/photography/PhotoLightbox";
import { PaymentDetailsPanel } from "@/components/tech-media/photography/PaymentDetailsPanel";
import { MpesaIcon } from "@/components/tech-media/BrandIcons";
import { MPESA_PAYMENT, type PaymentPurpose } from "@/lib/tech-media/studioSubmissions";
import { useFirebaseAuth, isClient } from "@/contexts/FirebaseAuthContext";
import { subscribeClientGallery } from "@/lib/clientGallery/clientGalleryFirestore";
import { toMediaCdnUrl } from "@/lib/mediaCdn";
import { usePreloadImages } from "@/lib/media/preloadImages";
import type { ClientGalleryMeta, ClientGalleryPhoto } from "@/lib/clientGallery/clientGalleryTypes";
import {
  extractPhotoFilename,
  saveClientProofSelection,
  subscribeClientProofSelection,
  type GalleryProofSelectionDoc,
} from "@/lib/tech-media/clientProofing";
import {
  downloadGalleryPhotosAsZip,
  slugifyArchiveName,
  type ZipDownloadProgress,
} from "@/lib/tech-media/galleryZipDownload";
import {
  PAID_STORAGE_PLANS,
  computeStorageStatus,
  formatIsoDate,
  getStoragePlan,
  submitStorageRenewalRequest,
  subscribeClientStorageRenewals,
  type StoragePlanId,
  type StorageRenewalRequestDoc,
} from "@/lib/tech-media/storagePlans";
import { ClientBillingSection } from "@/components/tech-media/photography/ClientBillingSection";
import { StudioReviewCard } from "@/components/tech-media/photography/StudioReviewCard";
import { formatKes, type InvoiceDoc } from "@/lib/tech-media/studioBilling";
import { cn } from "@/lib/utils";
import {
  Archive,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  CreditCard,
  Download,
  Expand,
  FolderArchive,
  Heart,
  Images,
  Loader2,
  Lock,
  LogOut,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

function photoIsClear(meta: ClientGalleryMeta | null, photo: ClientGalleryPhoto): boolean {
  if (!meta) return false;
  if (meta.paymentConfirmed) return true;
  return photo.isSample;
}

/** Download original full-resolution photo. */
async function downloadOriginalPhoto(rawUrl: string, filename: string) {
  const url = toMediaCdnUrl(rawUrl);
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  } catch {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

function UnlockedGalleryTile({
  photo,
  canDownload,
  watermarked,
  favorited,
  onToggleFavorite,
  onOpenLightbox,
}: {
  photo: ClientGalleryPhoto;
  canDownload: boolean;
  watermarked: boolean;
  favorited: boolean;
  onToggleFavorite: () => void;
  onOpenLightbox: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  // Grid tiles use the lightweight WebP preview when available; lightbox + HD downloads keep photo.src (original).
  const [previewFailed, setPreviewFailed] = useState(false);
  const tileSrc = photo.previewUrl && !previewFailed ? toMediaCdnUrl(photo.previewUrl) : toMediaCdnUrl(photo.src);

  const handleSave = async () => {
    setDownloading(true);
    try {
      const safeName = extractPhotoFilename(photo);
      await downloadOriginalPhoto(photo.src, safeName);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <figure
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-[#10131A] transition",
        favorited ? "border-[#D4A853]/70 ring-1 ring-[#D4A853]/30" : "border-white/10",
      )}
      onContextMenu={watermarked ? (e) => e.preventDefault() : undefined}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-zinc-950">
        <button
          type="button"
          onClick={onOpenLightbox}
          className="relative block h-full w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          aria-label={`View ${photo.alt || "photo"} full screen`}
        >
          <img
            src={tileSrc}
            alt={photo.alt || "Your photo"}
            loading="eager"
            decoding="async"
            onError={() => setPreviewFailed(true)}
            draggable={!watermarked}
            className="h-full w-full select-none object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          {watermarked ? <WatermarkOverlay label="TechantMedia" /> : null}
          <span className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
            <Expand className="h-3.5 w-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={favorited}
          className={cn(
            "absolute right-2.5 top-2.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition",
            favorited
              ? "border-[#D4A853] bg-[#D4A853] text-[#0A0D12] shadow-md"
              : "border-white/20 bg-black/60 text-white hover:bg-black/80",
          )}
        >
          <Heart className={cn("h-4 w-4", favorited && "fill-current")} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3 py-2.5">
        <button
          type="button"
          onClick={onOpenLightbox}
          className="text-xs font-medium text-zinc-300 transition hover:text-white"
        >
          {photo.isSample && !canDownload ? "Watermarked sample" : "View"}
        </button>
        {canDownload ? (
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleSave()}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
          >
            {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Save HD
          </button>
        ) : (
          <span className="text-[11px] text-zinc-500">Proof preview</span>
        )}
      </div>
    </figure>
  );
}

/**
 * Hardened locked tile: does NOT mount raw full-resolution photo.src in the DOM
 * while paymentConfirmed is false, preventing inspection or saving of unpaid photos.
 */
function LockedGalleryTile({
  index,
  showUnlockCta,
  onOpenPay,
}: {
  index: number;
  showUnlockCta: boolean;
  onOpenPay: () => void;
}) {
  return (
    <figure
      className="relative overflow-hidden rounded-xl border border-white/10 bg-[#10131A] select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 overflow-hidden bg-gradient-to-br from-zinc-900 via-[#12151e] to-zinc-950 px-4 text-center">
        <WatermarkOverlay label="TechantMedia" />
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 30% 25%, rgba(212,168,83,0.18), transparent 55%), radial-gradient(circle at 75% 80%, rgba(255,255,255,0.08), transparent 50%)",
          }}
        />
        <span className="relative z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/60 text-zinc-200">
          <Lock className="h-4 w-4" />
        </span>
        <span className="relative z-20 text-xs font-medium text-zinc-300">
          Photo #{index + 1} · HD Locked
        </span>
        {showUnlockCta ? (
          <button
            type="button"
            onClick={onOpenPay}
            className="relative z-20 mt-1 inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Pay & unlock
          </button>
        ) : null}
      </div>
    </figure>
  );
}

export default function MyGalleryPage() {
  const [, setLocation] = useLocation();
  const { firebaseReady, loading, user, profile, signOut } = useFirebaseAuth();
  const [meta, setMeta] = useState<ClientGalleryMeta | null>(null);
  const [photos, setPhotos] = useState<ClientGalleryPhoto[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<"galleries" | "billing">("galleries");
  const [payInvoice, setPayInvoice] = useState<InvoiceDoc | null>(null);

  // Phase 3: Client proofing & favorites state
  const [proofDoc, setProofDoc] = useState<GalleryProofSelectionDoc | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [proofNote, setProofNote] = useState("");
  const [photoFilter, setPhotoFilter] = useState<"all" | "favorites">("all");
  const [savingProof, setSavingProof] = useState(false);
  const [submittingProof, setSubmittingProof] = useState(false);
  const proofHydratedRef = useRef(false);

  // Phase 3: Bulk ZIP download state
  const [zipProgress, setZipProgress] = useState<ZipDownloadProgress | null>(null);
  const [zipMode, setZipMode] = useState<"all" | "favorites" | null>(null);

  // Phase 3: Cloud Archive / Storage renewal modal state
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Exclude<StoragePlanId, "included_30d">>("vault_1y");
  const [renewalPhone, setRenewalPhone] = useState("");
  const [renewalMpesaCode, setRenewalMpesaCode] = useState("");
  const [submittingRenewal, setSubmittingRenewal] = useState(false);
  const [copiedTill, setCopiedTill] = useState(false);
  const [renewals, setRenewals] = useState<StorageRenewalRequestDoc[]>([]);

  const openInvoicePayment = (inv: InvoiceDoc) => {
    setPayInvoice(inv);
    setPayDialogOpen(true);
  };

  useEffect(() => {
    if (!loading && !user) {
      setLocation("/photography/account");
    }
  }, [loading, user, setLocation]);

  useEffect(() => {
    if (!user?.uid) return;
    setGalleryLoading(true);
    const unsub = subscribeClientGallery(
      user.uid,
      (m) => setMeta(m),
      (p) => {
        setPhotos(p);
        setGalleryLoading(false);
      },
    );
    return () => unsub?.();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    proofHydratedRef.current = false;
    const unsub = subscribeClientProofSelection(user.uid, user.uid, (docData) => {
      setProofDoc(docData);
      if (docData) {
        setFavoriteIds(docData.selectedPhotoIds);
        if (!proofHydratedRef.current) {
          setProofNote(docData.note);
          proofHydratedRef.current = true;
        }
      }
    });
    return () => unsub?.();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeClientStorageRenewals(user.uid, setRenewals);
    return () => unsub?.();
  }, [user?.uid]);

  const visiblePhotos = useMemo(() => photos.filter((p) => p.visible), [photos]);
  const paymentConfirmed = meta?.paymentConfirmed === true;

  const clearPhotos = useMemo(
    () => visiblePhotos.filter((p) => photoIsClear(meta, p)),
    [visiblePhotos, meta],
  );

  const lockedPhotos = useMemo(
    () => visiblePhotos.filter((p) => !photoIsClear(meta, p)),
    [visiblePhotos, meta],
  );

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const displayedClearPhotos = useMemo(
    () => (photoFilter === "favorites" ? clearPhotos.filter((p) => favoriteSet.has(p.id)) : clearPhotos),
    [clearPhotos, photoFilter, favoriteSet],
  );

  const favoriteClearPhotos = useMemo(
    () => clearPhotos.filter((p) => favoriteSet.has(p.id)),
    [clearPhotos, favoriteSet],
  );

  const lightboxImages = useMemo(
    () => displayedClearPhotos.map((p) => ({ id: p.id, src: p.src, alt: p.alt || "Your photo" })),
    [displayedClearPhotos],
  );

  // Warm every visible client photo in the background as soon as the gallery loads,
  // so scrolling never reveals unloaded tiles.
  const preloadUrls = useMemo(
    () => displayedClearPhotos.map((p) => toMediaCdnUrl(p.previewUrl || p.src)),
    [displayedClearPhotos],
  );
  usePreloadImages(preloadUrls);

  const galleryTitle = profile?.name || profile?.username || "Client Gallery";
  const storagePlan = getStoragePlan(meta?.storagePlan);
  const storageStatus = computeStorageStatus(meta?.storagePlan, meta?.archiveExpiresAt);
  const pendingRenewal = renewals.find((r) => r.status === "pending") ?? null;

  const persistSelection = async (nextIds: string[], nextNote: string, nextStatus: "draft" | "submitted") => {
    if (!user?.uid) return;
    const photoById = new Map(photos.map((p) => [p.id, p]));
    const selectedFilenames = nextIds
      .map((id) => {
        const p = photoById.get(id);
        return p ? extractPhotoFilename(p) : id;
      })
      .filter(Boolean);

    await saveClientProofSelection({
      galleryId: user.uid,
      galleryTitle,
      clientUid: user.uid,
      clientName: profile?.name || profile?.username || user.displayName || "Client",
      clientEmail: user.email || profile?.email || "",
      selectedPhotoIds: nextIds,
      selectedFilenames,
      note: nextNote,
      status: nextStatus,
    });
  };

  const handleToggleFavorite = (photoId: string) => {
    const nextIds = favoriteSet.has(photoId)
      ? favoriteIds.filter((id) => id !== photoId)
      : [...favoriteIds, photoId];
    setFavoriteIds(nextIds);
    setSavingProof(true);
    void persistSelection(nextIds, proofNote, "draft")
      .catch(() => {
        toast.error("Could not save favorite selection right now.");
      })
      .finally(() => setSavingProof(false));
  };

  const handleSubmitSelection = async () => {
    if (favoriteIds.length === 0) {
      toast.error("Tap the heart on at least one photo before submitting.");
      return;
    }
    setSubmittingProof(true);
    try {
      await persistSelection(favoriteIds, proofNote, "submitted");
      toast.success(`Selection of ${favoriteIds.length} photo${favoriteIds.length === 1 ? "" : "s"} sent to Techant Media.`);
    } catch {
      toast.error("Could not submit your selection. Please try again.");
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleBulkZip = async (mode: "all" | "favorites") => {
    const target = mode === "favorites" ? favoriteClearPhotos : clearPhotos;
    if (target.length === 0 || zipMode) return;
    setZipMode(mode);
    setZipProgress({ done: 0, total: target.length, currentName: "" });
    try {
      const slug = slugifyArchiveName(galleryTitle);
      const archiveFilename = mode === "favorites" ? `${slug}-favorites-HD.zip` : `${slug}-HD.zip`;
      const result = await downloadGalleryPhotosAsZip(
        target.map((p) => ({
          id: p.id,
          src: p.src,
          alt: extractPhotoFilename(p),
        })),
        archiveFilename,
        (prog) => setZipProgress(prog),
      );
      if (result.skipped > 0) {
        toast.warning(
          `Downloaded ${result.packed} photo${result.packed === 1 ? "" : "s"}. ${result.skipped} file${result.skipped === 1 ? "" : "s"} could not be fetched directly.`,
        );
      } else {
        toast.success(`Downloaded ${archiveFilename} (${result.packed} HD photos).`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not build ZIP download.");
    } finally {
      setZipMode(null);
      setZipProgress(null);
    }
  };

  const handleCopyTill = async () => {
    try {
      await navigator.clipboard.writeText(MPESA_PAYMENT.tillNumber);
      setCopiedTill(true);
      setTimeout(() => setCopiedTill(false), 1800);
    } catch {
      toast.error("Copy Till number: " + MPESA_PAYMENT.tillNumber);
    }
  };

  const handleSubmitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    const cleanedCode = renewalMpesaCode.trim().toUpperCase();
    if (cleanedCode.length < 4) {
      toast.error("Enter your M-Pesa confirmation code (e.g. QK74H2M9P1).");
      return;
    }
    const plan = getStoragePlan(selectedPlan);
    setSubmittingRenewal(true);
    try {
      await submitStorageRenewalRequest({
        galleryId: user.uid,
        clientUid: user.uid,
        clientName: profile?.name || profile?.username || user.displayName || "Client",
        clientEmail: user.email || profile?.email || "",
        phone: renewalPhone.trim(),
        currentPlan: meta?.storagePlan ?? "included_30d",
        currentExpiresAt: meta?.archiveExpiresAt ?? null,
        requestedPlan: selectedPlan,
        mpesaCode: cleanedCode,
      });
      toast.success(`Cloud archive upgrade (${plan.name}) submitted. We'll verify and extend your vault shortly.`);
      setRenewalMpesaCode("");
      setStorageModalOpen(false);
    } catch {
      toast.error("Could not submit renewal request. Please try again.");
    } finally {
      setSubmittingRenewal(false);
    }
  };

  if (!firebaseReady) {
    return (
      <TechMediaLayout>
        <div className="mx-auto max-w-3xl px-4 py-20 text-center text-zinc-400">My Gallery is unavailable.</div>
      </TechMediaLayout>
    );
  }

  if (loading || !user) {
    return (
      <TechMediaLayout>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-zinc-400" />
        </div>
      </TechMediaLayout>
    );
  }

  if (profile && !isClient(profile)) {
    return (
      <TechMediaLayout>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <p className="text-zinc-300">This page is for photography client accounts.</p>
          <Link href="/photography/account" className="mt-4 inline-block text-white underline underline-offset-4">
            Create or sign in to a client account
          </Link>
        </div>
      </TechMediaLayout>
    );
  }

  const sampleCount = visiblePhotos.filter((p) => p.isSample).length;
  const activePlanObj = getStoragePlan(selectedPlan);

  return (
    <TechMediaLayout>
      <div className="bg-[#0A0D12]">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-14">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6 sm:mb-8">
            <div>
              <div className="mb-1.5 flex items-center gap-2 text-zinc-400">
                <Images className="h-4 w-4 text-[#D4A853]" />
                <span className="text-[11px] font-medium uppercase tracking-[0.2em]">Client Gallery</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#F5F3EE] sm:text-3xl">
                {profile?.name || profile?.username || "Your photos"}
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                {paymentConfirmed
                  ? `Payment confirmed — ${visiblePhotos.length} HD photo${visiblePhotos.length === 1 ? "" : "s"} ready to view, proof, and download.`
                  : sampleCount > 0
                    ? `${sampleCount} watermarked sample photo${sampleCount === 1 ? "" : "s"} available to proof. ${lockedPhotos.length} additional photo${lockedPhotos.length === 1 ? "" : "s"} unlock in HD after payment confirmation.`
                    : "Your photos appear here once your photographer shares them."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!paymentConfirmed ? (
                <button
                  type="button"
                  onClick={() => setPayDialogOpen(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
                >
                  <MpesaIcon className="text-[18px]" />
                  M-Pesa Till {MPESA_PAYMENT.tillNumber}
                </button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                className="min-h-[42px] border-white/15 bg-transparent text-zinc-300 hover:bg-white/5 hover:text-white"
                onClick={() => void signOut().then(() => setLocation("/photography"))}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </Button>
            </div>
          </div>

          <div className="mb-6 flex w-full gap-1.5 rounded-xl border border-white/[0.08] bg-[#10131A] p-1 sm:inline-flex sm:w-auto">
            {(
              [
                { id: "galleries", label: "Galleries" },
                { id: "billing", label: "Invoices & Quotes" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAccountTab(t.id)}
                className={cn(
                  "min-h-[40px] flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none sm:text-sm",
                  accountTab === t.id
                    ? "bg-[#D4A853] text-[#0A0D12]"
                    : "text-slate-300 hover:bg-white/[0.05] hover:text-white",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {accountTab === "billing" ? (
            <ClientBillingSection uid={user.uid} email={user.email ?? profile?.email} onPayInvoice={openInvoicePayment} />
          ) : (
            <>
              {/* Payment status + Bulk ZIP download bar */}
              {paymentConfirmed ? (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-[#10131A] px-4 py-3.5 text-sm text-zinc-200">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      {zipProgress
                        ? `Packing ${zipProgress.done} of ${zipProgress.total} photos…`
                        : "All photos unlocked in Full HD. View full-screen, pick favorites, or download as ZIP."}
                    </span>
                  </div>
                  {clearPhotos.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={zipMode !== null}
                        onClick={() => void handleBulkZip("all")}
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0A0D12] transition hover:bg-[#e1b868] disabled:opacity-60"
                      >
                        {zipMode === "all" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FolderArchive className="h-3.5 w-3.5" />
                        )}
                        Download All HD (ZIP)
                      </button>
                      {favoriteClearPhotos.length > 0 ? (
                        <button
                          type="button"
                          disabled={zipMode !== null}
                          onClick={() => void handleBulkZip("favorites")}
                          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/15 bg-[#161B26] px-3.5 py-2 text-xs font-semibold text-[#F5F3EE] transition hover:bg-white/10 disabled:opacity-60"
                        >
                          {zipMode === "favorites" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Heart className="h-3.5 w-3.5 fill-[#D4A853] text-[#D4A853]" />
                          )}
                          Download Favorites ({favoriteClearPhotos.length})
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : visiblePhotos.length > 0 ? (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/15 bg-[#10131A] px-4 py-4 text-sm">
                  <span className="flex items-center gap-2.5 text-zinc-200">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-[#D4A853]" />
                    <span>
                      {lockedPhotos.length > 0
                        ? `${lockedPhotos.length} full-resolution photo${lockedPhotos.length === 1 ? "" : "s"} ready to unlock via M-Pesa Buy Goods Till ${MPESA_PAYMENT.tillNumber} (${MPESA_PAYMENT.businessName}).`
                        : "Preview your watermarked sample photos below."}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPayDialogOpen(true)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-md bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 sm:text-sm"
                  >
                    <MpesaIcon className="text-[18px]" />
                    Pay & submit M-Pesa code
                  </button>
                </div>
              ) : null}

              {/* Cloud Archive Status Card */}
              <div className="mb-6 rounded-xl border border-white/[0.08] bg-[#10131A] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4A853]/30 bg-[#161B26] text-[#D4A853]">
                      <Cloud className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-[#F5F3EE]">Cloud Archive Status</h2>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            storageStatus.state === "active"
                              ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                              : storageStatus.state === "expiring_soon"
                                ? "border border-amber-400/40 bg-amber-500/15 text-amber-200"
                                : "border border-rose-500/35 bg-rose-500/15 text-rose-200",
                          )}
                        >
                          {storageStatus.badgeLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                        <span className="font-medium text-white">{storagePlan.name}</span>
                        {" · "}
                        {storagePlan.id === "lifetime"
                          ? "Permanent Backblaze B2 vault"
                          : meta?.archiveExpiresAt
                            ? `Expires ${formatIsoDate(meta.archiveExpiresAt)}`
                            : "30-day delivery window included with your shoot"}
                      </p>
                      {pendingRenewal ? (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#D4A853]">
                          <Archive className="h-3.5 w-3.5" />
                          Upgrade request for {getStoragePlan(pendingRenewal.requestedPlan).name} (M-Pesa{" "}
                          {pendingRenewal.mpesaCode}) awaiting studio confirmation.
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {storagePlan.id !== "lifetime" ? (
                    <button
                      type="button"
                      onClick={() => setStorageModalOpen(true)}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border border-[#D4A853]/40 bg-[#161B26] px-4 py-2 text-xs font-semibold text-[#F5F3EE] transition hover:border-[#D4A853] hover:bg-[#1c2230] sm:text-sm"
                    >
                      <Archive className="h-4 w-4 text-[#D4A853]" />
                      Extend / Upgrade Cloud Storage
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Proofing & Favorites Toolbar */}
              {clearPhotos.length > 0 ? (
                <div className="mb-6 rounded-xl border border-white/[0.08] bg-[#10131A] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-lg border border-white/10 bg-[#0A0D12] p-0.5">
                        <button
                          type="button"
                          onClick={() => setPhotoFilter("all")}
                          className={cn(
                            "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                            photoFilter === "all"
                              ? "bg-[#161B26] text-white"
                              : "text-zinc-400 hover:text-zinc-200",
                          )}
                        >
                          All photos ({visiblePhotos.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoFilter("favorites")}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
                            photoFilter === "favorites"
                              ? "bg-[#D4A853] text-[#0A0D12]"
                              : "text-zinc-400 hover:text-zinc-200",
                          )}
                        >
                          <Heart className={cn("h-3.5 w-3.5", photoFilter === "favorites" && "fill-current")} />
                          Favorites ({favoriteIds.length})
                        </button>
                      </div>
                      <span className="text-xs text-zinc-400">
                        {favoriteIds.length} selected
                        {savingProof ? " · saving…" : ""}
                      </span>
                      {proofDoc?.status === "submitted" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A853]/35 bg-[#D4A853]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#D4A853]">
                          <CheckCircle2 className="h-3 w-3" />
                          Submitted to studio
                        </span>
                      ) : proofDoc?.status === "reviewed" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Reviewed by studio
                        </span>
                      ) : null}
                    </div>

                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={proofNote}
                        onChange={(e) => setProofNote(e.target.value)}
                        placeholder='Proofing note (e.g. "For album print" / "Retouch these")'
                        className="h-10 w-full rounded-lg border border-white/10 bg-[#0A0D12] px-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#D4A853]/60 focus:outline-none sm:w-72"
                      />
                      <button
                        type="button"
                        disabled={submittingProof || favoriteIds.length === 0}
                        onClick={() => void handleSubmitSelection()}
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#D4A853] px-4 text-xs font-semibold text-[#0A0D12] transition hover:bg-[#e1b868] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submittingProof ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Submit selection to studio
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {galleryLoading ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="h-7 w-7 animate-spin text-zinc-400" />
                </div>
              ) : visiblePhotos.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#10131A] p-10 text-center">
                  <p className="text-zinc-300">No photos shared to your gallery yet.</p>
                  <p className="mt-2 text-sm text-zinc-500">
                    Once Techant Media uploads your session, your photos will appear right here.
                  </p>
                </div>
              ) : photoFilter === "favorites" && displayedClearPhotos.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#10131A] p-10 text-center">
                  <Heart className="mx-auto mb-3 h-7 w-7 text-zinc-500" />
                  <p className="text-sm text-zinc-300">No favorite photos selected yet.</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Tap the heart icon on any photo (or in full-screen view) to build your proofing shortlist.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPhotoFilter("all")}
                    className="mt-4 inline-flex items-center rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/5"
                  >
                    Show all photos
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {displayedClearPhotos.map((photo, idx) => (
                    <UnlockedGalleryTile
                      key={photo.id}
                      photo={photo}
                      canDownload={paymentConfirmed}
                      watermarked={!paymentConfirmed}
                      favorited={favoriteSet.has(photo.id)}
                      onToggleFavorite={() => handleToggleFavorite(photo.id)}
                      onOpenLightbox={() => setLightboxIndex(idx)}
                    />
                  ))}
                  {photoFilter === "all"
                    ? lockedPhotos.map((photo, idx) => (
                        <LockedGalleryTile
                          key={photo.id}
                          index={clearPhotos.length + idx}
                          showUnlockCta={idx === 0}
                          onOpenPay={() => setPayDialogOpen(true)}
                        />
                      ))
                    : null}
                </div>
              )}

              {paymentConfirmed && visiblePhotos.length > 0 ? (
                <StudioReviewCard
                  clientUid={user.uid}
                  defaultName={profile?.name || profile?.username || user.displayName || ""}
                  email={user.email ?? profile?.email ?? ""}
                />
              ) : null}
            </>
          )}
        </div>
      </div>

      {lightboxIndex !== null && lightboxImages.length > 0 ? (
        <PhotoLightbox
          images={lightboxImages}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
          isFavorite={(id) => favoriteSet.has(id)}
          onToggleFavorite={(img) => {
            if (img.id) handleToggleFavorite(img.id);
          }}
          watermarked={!paymentConfirmed}
          watermarkLabel="TechantMedia"
        />
      ) : null}

      {/* Cloud Storage Upgrade / Renewal Modal */}
      <Dialog open={storageModalOpen} onOpenChange={setStorageModalOpen}>
        <DialogContent className="max-h-[min(90vh,760px)] overflow-y-auto border-white/15 bg-[#10131A] text-[#F5F3EE] sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-white">
              <Cloud className="h-5 w-5 text-[#D4A853]" />
              Extend / Upgrade Cloud Storage
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-400">
              Keep your full-resolution Backblaze B2 studio archive online for instant re-downloads anytime.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void handleSubmitRenewal(e)} className="space-y-4">
            <div className="grid gap-2.5">
              {PAID_STORAGE_PLANS.map((plan) => {
                const active = selectedPlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.id as Exclude<StoragePlanId, "included_30d">)}
                    className={cn(
                      "flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition",
                      active
                        ? "border-[#D4A853] bg-[#161B26] ring-1 ring-[#D4A853]/30"
                        : "border-white/10 bg-[#0A0D12] hover:border-white/25",
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{plan.name}</span>
                        {plan.id === "archive_3y" ? (
                          <span className="rounded-full bg-[#D4A853]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D4A853]">
                            Popular
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{plan.tagline}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-[#D4A853]">{plan.priceLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0A0D12] p-3.5 text-xs text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-white">
                  <MpesaIcon className="text-[18px]" />
                  Lipa na M-Pesa · Buy Goods Till {MPESA_PAYMENT.tillNumber}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyTill()}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/5"
                >
                  {copiedTill ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedTill ? "Copied" : "Copy Till"}
                </button>
              </div>
              <p className="mt-1.5 text-slate-400">
                Business Name: <strong className="text-white">{MPESA_PAYMENT.businessName}</strong> · Amount:{" "}
                <strong className="text-[#D4A853]">{formatKes(activePlanObj.priceKes)}</strong>
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">M-Pesa Confirmation Code *</span>
                <input
                  type="text"
                  required
                  value={renewalMpesaCode}
                  onChange={(e) => setRenewalMpesaCode(e.target.value.toUpperCase())}
                  placeholder="e.g. QK74H2M9P1"
                  className="h-10 w-full rounded-lg border border-white/15 bg-[#0A0D12] px-3 text-sm uppercase tracking-wider text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Phone Number (optional)</span>
                <input
                  type="tel"
                  value={renewalPhone}
                  onChange={(e) => setRenewalPhone(e.target.value)}
                  placeholder="07XX XXX XXX"
                  className="h-10 w-full rounded-lg border border-white/15 bg-[#0A0D12] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStorageModalOpen(false)}
                className="border-white/15 bg-transparent text-zinc-300 hover:bg-white/5"
              >
                Cancel
              </Button>
              <button
                type="submit"
                disabled={submittingRenewal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#D4A853] px-4 text-sm font-semibold text-[#0A0D12] transition hover:bg-[#e1b868] disabled:opacity-50"
              >
                {submittingRenewal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Submit Renewal ({formatKes(activePlanObj.priceKes)})
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Gallery Unlock / Invoice Payment Dialog */}
      <Dialog
        open={payDialogOpen}
        onOpenChange={(open) => {
          setPayDialogOpen(open);
          if (!open) setPayInvoice(null);
        }}
      >
        <DialogContent className="max-h-[min(90vh,760px)] overflow-y-auto border-white/15 bg-[#0b0b0d] text-zinc-100 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-white">
              {payInvoice ? "Pay Invoice " + payInvoice.invoiceNumber : "Unlock Full HD Gallery"}
            </DialogTitle>
            <DialogDescription className="text-sm text-zinc-400">
              {payInvoice
                ? payInvoice.projectTitle + " — balance due " + formatKes(payInvoice.balanceDue) + ". "
                : ""}
              Pay via Lipa na M-Pesa Buy Goods Till {MPESA_PAYMENT.tillNumber} ({MPESA_PAYMENT.businessName}) and submit your receipt code below.
            </DialogDescription>
          </DialogHeader>
          <PaymentDetailsPanel
            key={payInvoice ? payInvoice.id : "gallery"}
            compact
            defaultPurpose={
              payInvoice
                ? ((payInvoice.amountPaid > 0 ? "Shoot Balance" : "Booking Deposit") as PaymentPurpose)
                : "Gallery Unlock"
            }
            defaultAmount={payInvoice ? String(payInvoice.balanceDue) : ""}
            defaultName={profile?.name || profile?.username || ""}
          />
        </DialogContent>
      </Dialog>
    </TechMediaLayout>
  );
}
