import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Cloud, Copy, Eye, EyeOff, Heart, ImagePlus, Star, Trash2 } from "lucide-react";
import { AdminSection } from "@/components/admin/portfolio/AdminSection";
import { AdminField } from "@/components/admin/shared/AdminField";
import { PortfolioImageUpload } from "@/components/admin/portfolio/PortfolioImageUpload";
import { listClientUsersForAdmin } from "@/lib/firestore/usersAdmin";
import type { UserListRow } from "@/lib/userTypes";
import {
  addClientGalleryPhoto,
  deleteClientGalleryPhoto,
  setClientGalleryPaymentConfirmed,
  subscribeClientGallery,
  updateClientGalleryMeta,
  updateClientGalleryPhoto,
} from "@/lib/clientGallery/clientGalleryFirestore";
import { uploadClientGalleryImage } from "@/lib/clientGallery/clientGalleryImages";
import { MAX_CLIENT_GALLERY_SAMPLES } from "@/lib/clientGallery/clientGalleryTypes";
import type { ClientGalleryMeta, ClientGalleryPhoto } from "@/lib/clientGallery/clientGalleryTypes";
import type { GalleryUploadPayload } from "@/lib/portfolio/photoDimensions";
import {
  STORAGE_PLANS,
  computeExtendedExpiryIso,
  computeStorageStatus,
  formatIsoDate,
  type StoragePlanId,
} from "@/lib/tech-media/storagePlans";
import {
  subscribeGalleryProofSelections,
  updateProofSelectionStatus,
  type GalleryProofSelectionDoc,
} from "@/lib/tech-media/clientProofing";
import { formatAuthOrFirestoreError } from "@/lib/authErrorMessage";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function ClientGalleryAdminSection() {
  const [clients, setClients] = useState<UserListRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [meta, setMeta] = useState<ClientGalleryMeta | null>(null);
  const [photos, setPhotos] = useState<ClientGalleryPhoto[]>([]);
  const [proofSelections, setProofSelections] = useState<GalleryProofSelectionDoc[]>([]);
  const [planDraft, setPlanDraft] = useState<StoragePlanId>("included_30d");
  const [expiryDraft, setExpiryDraft] = useState("");
  const [savingStorage, setSavingStorage] = useState(false);

  useEffect(() => {
    void listClientUsersForAdmin()
      .then((rows) => {
        setClients(rows);
        if (rows.length && !selectedId) setSelectedId(rows[0].uid);
      })
      .catch((e) => toast.error(formatAuthOrFirestoreError(e)));
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const unsub = subscribeClientGallery(selectedId, setMeta, setPhotos);
    const unsubProof = subscribeGalleryProofSelections(selectedId, setProofSelections);
    return () => {
      unsub?.();
      unsubProof?.();
    };
  }, [selectedId]);

  useEffect(() => {
    setPlanDraft(meta?.storagePlan ?? "included_30d");
    setExpiryDraft(meta?.archiveExpiresAt ? meta.archiveExpiresAt.slice(0, 10) : "");
  }, [meta?.storagePlan, meta?.archiveExpiresAt]);

  const selectedClient = useMemo(() => clients.find((c) => c.uid === selectedId), [clients, selectedId]);
  const sampleCount = useMemo(() => photos.filter((p) => p.isSample).length, [photos]);
  const storageStatus = useMemo(
    () => computeStorageStatus(meta?.storagePlan, meta?.archiveExpiresAt),
    [meta?.storagePlan, meta?.archiveExpiresAt],
  );

  const onAppendMany = useCallback(
    async (items: GalleryUploadPayload[]) => {
      if (!selectedId) return;
      const baseOrder = photos.length;
      try {
        for (let i = 0; i < items.length; i++) {
          const item = items[i]!;
          await addClientGalleryPhoto(selectedId, {
            src: item.url,
            ...(item.thumbUrl ? { previewUrl: item.thumbUrl } : {}),
            alt: `Photo ${baseOrder + i + 1}`,
            width: item.width,
            height: item.height,
            visible: true,
            isSample: false,
            order: baseOrder + i,
          });
        }
        toast.success(`${items.length} photo${items.length === 1 ? "" : "s"} added.`);
      } catch (e) {
        toast.error(formatAuthOrFirestoreError(e));
      }
    },
    [selectedId, photos.length],
  );

  const toggleVisible = async (photo: ClientGalleryPhoto) => {
    if (!selectedId) return;
    try {
      await updateClientGalleryPhoto(selectedId, photo.id, { visible: !photo.visible });
    } catch (e) {
      toast.error(formatAuthOrFirestoreError(e));
    }
  };

  const toggleSample = async (photo: ClientGalleryPhoto) => {
    if (!selectedId) return;
    if (!photo.isSample && sampleCount >= MAX_CLIENT_GALLERY_SAMPLES) {
      toast.error(`You can only mark up to ${MAX_CLIENT_GALLERY_SAMPLES} sample photos.`);
      return;
    }
    try {
      await updateClientGalleryPhoto(selectedId, photo.id, { isSample: !photo.isSample });
    } catch (e) {
      toast.error(formatAuthOrFirestoreError(e));
    }
  };

  const onConfirmPayment = async (confirmed: boolean) => {
    if (!selectedId) return;
    try {
      await setClientGalleryPaymentConfirmed(selectedId, confirmed);
      toast.success(confirmed ? "Payment confirmed — client can download all photos." : "Payment marked as pending.");
    } catch (e) {
      toast.error(formatAuthOrFirestoreError(e));
    }
  };

  const onSaveStorage = async (nextPlan: StoragePlanId, nextExpiry: string | null) => {
    if (!selectedId) return;
    setSavingStorage(true);
    try {
      await updateClientGalleryMeta(selectedId, {
        storagePlan: nextPlan,
        archiveExpiresAt: nextPlan === "lifetime" ? null : nextExpiry || null,
      });
      toast.success("Cloud archive settings updated.");
    } catch (e) {
      toast.error(formatAuthOrFirestoreError(e));
    } finally {
      setSavingStorage(false);
    }
  };

  const onQuickExtend = (plan: StoragePlanId) => {
    const extended = computeExtendedExpiryIso(plan, meta?.archiveExpiresAt);
    setPlanDraft(plan);
    setExpiryDraft(extended ?? "");
    void onSaveStorage(plan, extended);
  };

  const onCopyFilenames = async (filenames: string[]) => {
    const text = filenames.join(", ");
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${filenames.length} filename${filenames.length === 1 ? "" : "s"} for Lightroom/Capture One.`);
    } catch {
      toast.error("Could not copy filenames to clipboard.");
    }
  };

  const onToggleProofReviewed = async (sel: GalleryProofSelectionDoc) => {
    try {
      const nextStatus = sel.status === "reviewed" ? "submitted" : "reviewed";
      await updateProofSelectionStatus(sel.id, nextStatus);
      toast.success(nextStatus === "reviewed" ? "Proofing selection marked reviewed." : "Proofing selection reopened.");
    } catch (e) {
      toast.error(formatAuthOrFirestoreError(e));
    }
  };

  const onDelete = async (photoId: string) => {
    if (!selectedId) return;
    if (!window.confirm("Remove this photo from the client gallery?")) return;
    try {
      await deleteClientGalleryPhoto(selectedId, photoId);
      toast.success("Photo removed.");
    } catch (e) {
      toast.error(formatAuthOrFirestoreError(e));
    }
  };

  const uploadForClient = useCallback(
    (file: File, onProgress?: (p: { loaded: number; total: number; percent: number }) => void) =>
      uploadClientGalleryImage(selectedId, file, onProgress),
    [selectedId],
  );

  return (
    <AdminSection
      title="Client galleries"
      description="Upload photos for a client, manage watermarked sample previews, confirm payment to unlock HD & ZIP downloads, and manage cloud archive plans."
      accent="orange"
    >
      <AdminField label="Client" tone="orange">
        <select
          className="admin-input w-full max-w-md"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {clients.length === 0 ? (
            <option value="">No clients yet</option>
          ) : (
            clients.map((c) => (
              <option key={c.uid} value={c.uid}>
                {c.name || c.username || c.email} ({c.email})
              </option>
            ))
          )}
        </select>
      </AdminField>

      {selectedClient ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3">
          <span className="text-sm text-zinc-300">
            <strong className="text-white">{selectedClient.name}</strong>
            {selectedClient.username ? ` · @${selectedClient.username}` : null}
            {selectedClient.phoneNumber ? ` · ${selectedClient.phoneNumber}` : null}
          </span>
          <button
            type="button"
            className={cn(
              "ml-auto inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              meta?.paymentConfirmed
                ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                : "bg-amber-500/15 text-amber-200 hover:bg-amber-500/25",
            )}
            onClick={() => void onConfirmPayment(!meta?.paymentConfirmed)}
          >
            <Check className="h-4 w-4" />
            {meta?.paymentConfirmed ? "Payment confirmed" : "Confirm payment"}
          </button>
        </div>
      ) : null}

      {selectedId ? (
        <>
          {/* Cloud Archive & Storage Plan Controls */}
          <div className="mt-4 rounded-xl border border-white/10 bg-[#10131A] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 text-[#D4A853]" />
                <h3 className="text-sm font-semibold text-white">Cloud Archive & Storage Plan</h3>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    storageStatus.state === "active"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : storageStatus.state === "expiring_soon"
                        ? "bg-amber-500/15 text-amber-200"
                        : "bg-rose-500/15 text-rose-200",
                  )}
                >
                  {storageStatus.badgeLabel}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={savingStorage}
                  onClick={() => onQuickExtend("vault_1y")}
                  className="rounded-md border border-[#D4A853]/35 bg-[#D4A853]/10 px-2.5 py-1 text-xs font-medium text-[#F3D491] hover:bg-[#D4A853]/20 disabled:opacity-50"
                >
                  +1 Year
                </button>
                <button
                  type="button"
                  disabled={savingStorage}
                  onClick={() => onQuickExtend("archive_3y")}
                  className="rounded-md border border-[#D4A853]/35 bg-[#D4A853]/10 px-2.5 py-1 text-xs font-medium text-[#F3D491] hover:bg-[#D4A853]/20 disabled:opacity-50"
                >
                  +3 Years
                </button>
                <button
                  type="button"
                  disabled={savingStorage}
                  onClick={() => onQuickExtend("lifetime")}
                  className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  Lifetime
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">Storage Plan</span>
                <select
                  className="admin-input w-full"
                  value={planDraft}
                  onChange={(e) => setPlanDraft(e.target.value as StoragePlanId)}
                >
                  {STORAGE_PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.priceLabel})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">Archive Expiry Date</span>
                <input
                  type="date"
                  disabled={planDraft === "lifetime"}
                  value={planDraft === "lifetime" ? "" : expiryDraft}
                  onChange={(e) => setExpiryDraft(e.target.value)}
                  className="admin-input w-full disabled:opacity-50"
                />
              </label>

              <button
                type="button"
                disabled={savingStorage}
                onClick={() => void onSaveStorage(planDraft, expiryDraft || null)}
                className="h-10 rounded-lg bg-[#D4A853] px-4 text-xs font-semibold text-[#0A0D12] transition hover:bg-[#e1b868] disabled:opacity-50"
              >
                {savingStorage ? "Saving…" : "Save Plan"}
              </button>
            </div>
            {meta?.archiveExpiresAt && meta.storagePlan !== "lifetime" ? (
              <p className="mt-2 text-xs text-zinc-400">
                Current expiry: {formatIsoDate(meta.archiveExpiresAt)} ({storageStatus.badgeLabel})
              </p>
            ) : null}
          </div>

          {/* Client Proofing Selections */}
          {proofSelections.length > 0 ? (
            <div className="mt-4 rounded-xl border border-white/10 bg-[#10131A] p-4">
              <div className="mb-3 flex items-center gap-2">
                <Heart className="h-4 w-4 fill-[#D4A853] text-[#D4A853]" />
                <h3 className="text-sm font-semibold text-white">Client Proofing Selection</h3>
              </div>
              <div className="space-y-3">
                {proofSelections.map((sel) => (
                  <div
                    key={sel.id}
                    className="rounded-lg border border-white/[0.08] bg-[#0A0D12] p-3 text-xs text-zinc-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-white">
                          {sel.selectedPhotoIds.length} photo{sel.selectedPhotoIds.length === 1 ? "" : "s"} selected
                        </strong>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            sel.status === "submitted"
                              ? "bg-[#D4A853]/20 text-[#F3D491]"
                              : sel.status === "reviewed"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-white/10 text-zinc-400",
                          )}
                        >
                          {sel.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void onCopyFilenames(sel.selectedFilenames)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#161B26] px-2.5 py-1.5 text-xs font-medium text-white hover:border-[#D4A853]/50"
                        >
                          <Copy className="h-3.5 w-3.5 text-[#D4A853]" />
                          Copy filenames
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleProofReviewed(sel)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#161B26] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-400/50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          {sel.status === "reviewed" ? "Reopen" : "Mark reviewed"}
                        </button>
                      </div>
                    </div>
                    {sel.note ? (
                      <p className="mt-2 rounded-md bg-white/[0.03] px-2.5 py-1.5 text-zinc-200">
                        Note: {sel.note}
                      </p>
                    ) : null}
                    {sel.selectedFilenames.length > 0 ? (
                      <p className="mt-2 truncate font-mono text-[11px] text-zinc-400">
                        {sel.selectedFilenames.join(", ")}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            <PortfolioImageUpload
              label="Upload client photos"
              value=""
              onChange={() => {}}
              mode="append"
              multiple
              confirmBeforeUpload
              onAppendMany={(items) => void onAppendMany(items)}
              uploadImage={uploadForClient}
              hint="Photos are visible to the client when “shown” is on. Unpaid galleries show watermarked samples and locked tiles until payment is confirmed."
            />
          </div>

          {photos.length === 0 ? (
            <p className="mt-6 text-sm text-zinc-500">No photos for this client yet.</p>
          ) : (
            <ul className="mt-6 space-y-3">
              {photos.map((photo) => (
                <li
                  key={photo.id}
                  className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-black/20 p-3"
                >
                  <img
                    src={photo.src}
                    alt=""
                    className={cn("h-20 w-20 rounded-lg object-cover", !photo.visible && "opacity-40")}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{photo.alt || photo.id}</p>
                    <p className="text-xs text-zinc-500">
                      {photo.visible ? "Visible to client" : "Hidden"}
                      {photo.isSample ? " · Sample (watermarked preview)" : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      title={photo.visible ? "Hide from client" : "Show to client"}
                      className="rounded-lg border border-white/10 p-2 text-zinc-300 hover:bg-white/5"
                      onClick={() => void toggleVisible(photo)}
                    >
                      {photo.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      title="Toggle sample preview"
                      className={cn(
                        "rounded-lg border p-2",
                        photo.isSample
                          ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                          : "border-white/10 text-zinc-300 hover:bg-white/5",
                      )}
                      onClick={() => void toggleSample(photo)}
                    >
                      <Star className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      className="rounded-lg border border-red-500/30 p-2 text-red-400 hover:bg-red-500/10"
                      onClick={() => void onDelete(photo.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
            <ImagePlus className="h-3.5 w-3.5" />
            {sampleCount}/{MAX_CLIENT_GALLERY_SAMPLES} sample slots used
          </p>
        </>
      ) : null}
    </AdminSection>
  );
}
