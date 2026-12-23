import { useEffect, useState } from "react";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  type Timestamp,
} from "firebase/firestore";
import { CheckCircle2, Clock, Cloud, Copy, CreditCard, EyeOff, FilePlus2, FileText, Heart, Mail, MessageSquare, Phone, ReceiptText, Star, Trash2 } from "lucide-react";
import {
  deleteStudioReview,
  subscribeAllStudioReviews,
  updateStudioReviewStatus,
  type StudioReviewDoc,
} from "@/lib/tech-media/studioReviews";
import {
  subscribeAllProofSelections,
  updateProofSelectionStatus,
  type GalleryProofSelectionDoc,
} from "@/lib/tech-media/clientProofing";
import {
  computeExtendedExpiryIso,

  getStoragePlan,
  subscribeAllStorageRenewals,
  updateStorageRenewalStatus,
  type StorageRenewalRequestDoc,
} from "@/lib/tech-media/storagePlans";
import { updateClientGalleryMeta } from "@/lib/clientGallery/clientGalleryFirestore";
import { formatKes, type BillingPrefillDraft } from "@/lib/tech-media/studioBilling";
import { AdminPage } from "@/components/admin/shared/AdminPage";
import { tryGetFirestoreDb } from "@/lib/firebase";
import { cn } from "@/lib/utils";
import { describeLeadAttribution, type LeadAttribution } from "@/lib/analytics/adTracking";
import { toast } from "sonner";

type InboxTab = "briefs" | "payments" | "inquiries" | "proofing" | "storage" | "reviews";

const INBOX_TABS: InboxTab[] = ["briefs", "payments", "inquiries", "proofing", "storage", "reviews"];

/** Supports deep links like /admin?section=photo.inbox&inboxTab=reviews (e.g. from Studio Hub pulse). */
function inboxTabFromUrl(): InboxTab {
  try {
    const t = new URLSearchParams(window.location.search).get("inboxTab") as InboxTab | null;
    if (t && INBOX_TABS.includes(t)) return t;
  } catch {
    /* ignore */
  }
  return "briefs";
}

type ShootBriefDoc = {
  id: string;
  name?: string;
  contact?: string;
  shootType?: string;
  preferredDate?: string;
  location?: string;
  budgetRange?: string;
  idea?: string;
  inspoNote?: string;
  inspoPhotos?: { id: string; src: string; alt: string }[];
  status?: string;
  createdAt?: Timestamp;
  attribution?: LeadAttribution;
};

type PaymentConfirmationDoc = {
  id: string;
  name?: string;
  phone?: string;
  amountKes?: number;
  mpesaCode?: string;
  purpose?: string;
  notes?: string;
  status?: string;
  createdAt?: Timestamp;
};

type StudioInquiryDoc = {
  id: string;
  name?: string;
  contact?: string;
  message?: string;
  source?: string;
  status?: string;
  createdAt?: Timestamp;
  attribution?: LeadAttribution;
};

/** Compact badge showing which ad / campaign brought an inquiry (Shoot Brief or Quick Note). */
function AttributionBadge({ attribution }: { attribution?: LeadAttribution }) {
  const label = describeLeadAttribution(attribution);
  if (!label || !attribution) return null;
  const details = [
    attribution.utm_source ? `source: ${attribution.utm_source}` : "",
    attribution.utm_medium ? `medium: ${attribution.utm_medium}` : "",
    attribution.utm_campaign ? `campaign: ${attribution.utm_campaign}` : "",
    attribution.utm_content ? `content: ${attribution.utm_content}` : "",
    attribution.utm_term ? `term: ${attribution.utm_term}` : "",
    attribution.gclid ? "Google Ads click (gclid)" : "",
    attribution.landing_path ? `landing: ${attribution.landing_path}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <span
      title={details}
      className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200"
    >
      {label}
    </span>
  );
}

function formatDate(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== "function") return "Just now";
  try {
    return ts.toDate().toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

type Props = {
  onBuildCustomPackage?: (prefill: BillingPrefillDraft) => void;
  onCreateInvoice?: (prefill: BillingPrefillDraft) => void;
  onOpenInvoices?: () => void;
};

export function StudioInboxAdminSection({ onBuildCustomPackage, onCreateInvoice, onOpenInvoices }: Props) {
  const [tab, setTabState] = useState<InboxTab>(() => inboxTabFromUrl());
  const setTab = (next: InboxTab) => {
    setTabState(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("inboxTab", next);
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch {
      /* ignore */
    }
  };
  const [briefs, setBriefs] = useState<ShootBriefDoc[]>([]);
  const [payments, setPayments] = useState<PaymentConfirmationDoc[]>([]);
  const [inquiries, setInquiries] = useState<StudioInquiryDoc[]>([]);
  const [proofing, setProofing] = useState<GalleryProofSelectionDoc[]>([]);
  const [storageRenewals, setStorageRenewals] = useState<StorageRenewalRequestDoc[]>([]);
  const [reviews, setReviews] = useState<StudioReviewDoc[]>([]);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const db = tryGetFirestoreDb();
    if (!db) {
      setLoading(false);
      return;
    }

    const unsubBriefs = onSnapshot(
      query(collection(db, "shootBriefs"), orderBy("createdAt", "desc"), limit(50)),
      (snap) => {
        setBriefs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShootBriefDoc, "id">) })));
        setLoading(false);
      },
      () => setLoading(false),
    );

    const unsubPayments = onSnapshot(
      query(collection(db, "paymentConfirmations"), orderBy("createdAt", "desc"), limit(50)),
      (snap) => {
        setPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentConfirmationDoc, "id">) })));
      },
      () => {},
    );

    const unsubInquiries = onSnapshot(
      query(collection(db, "studioInquiries"), orderBy("createdAt", "desc"), limit(50)),
      (snap) => {
        setInquiries(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudioInquiryDoc, "id">) })));
      },
      () => {},
    );

    const unsubProofing = subscribeAllProofSelections(setProofing);
    const unsubRenewals = subscribeAllStorageRenewals(setStorageRenewals);
    const unsubReviews = subscribeAllStudioReviews(setReviews);

    return () => {
      unsubBriefs();
      unsubPayments();
      unsubInquiries();
      unsubProofing?.();
      unsubRenewals?.();
      unsubReviews?.();
    };
  }, []);

  const updateStatus = async (collectionName: string, id: string, status: string) => {
    const db = tryGetFirestoreDb();
    if (!db) return;
    try {
      await updateDoc(doc(db, collectionName, id), { status });
      toast.success("Marked as " + status + ".");
    } catch {
      toast.error("Could not update status.");
    }
  };

  const newBriefs = briefs.filter((b) => (b.status ?? "new") === "new").length;
  const pendingPayments = payments.filter((p) => (p.status ?? "pending") === "pending").length;
  const newInquiries = inquiries.filter((i) => (i.status ?? "new") === "new").length;
  const submittedProofing = proofing.filter((p) => p.status === "submitted").length;
  const pendingRenewals = storageRenewals.filter((r) => r.status === "pending").length;
  const pendingReviews = reviews.filter((r) => r.status === "pending").length;

  const moderateReview = async (id: string, status: "approved" | "hidden") => {
    try {
      await updateStudioReviewStatus(id, status);
      toast.success(status === "approved" ? "Review approved — now live in Client Words." : "Review hidden from the website.");
    } catch {
      toast.error("Could not update review.");
    }
  };

  const removeReview = async (id: string) => {
    if (!window.confirm("Delete this client review permanently?")) return;
    try {
      await deleteStudioReview(id);
      toast.success("Review deleted.");
    } catch {
      toast.error("Could not delete review.");
    }
  };

  const copyFilenames = async (filenames: string[]) => {
    try {
      await navigator.clipboard.writeText(filenames.join(", "));
      toast.success(`Copied ${filenames.length} filename${filenames.length === 1 ? "" : "s"} for Lightroom/Capture One.`);
    } catch {
      toast.error("Could not copy filenames.");
    }
  };

  const approveAndExtendStorage = async (req: StorageRenewalRequestDoc) => {
    setApprovingId(req.id);
    try {
      const nextExpiry = computeExtendedExpiryIso(req.requestedPlan, req.currentExpiresAt);
      await updateClientGalleryMeta(req.galleryId, {
        storagePlan: req.requestedPlan,
        archiveExpiresAt: nextExpiry,
      });
      await updateStorageRenewalStatus(req.id, "approved");
      toast.success(`Approved & extended ${req.clientName}'s archive to ${getStoragePlan(req.requestedPlan).name}.`);
    } catch {
      toast.error("Could not approve and extend storage.");
    } finally {
      setApprovingId(null);
    }
  };

  const tabs: { id: InboxTab; label: string; count: number; icon: typeof FileText }[] = [
    { id: "briefs", label: "Shoot Briefs", count: newBriefs, icon: FileText },
    { id: "payments", label: "M-Pesa Confirmations", count: pendingPayments, icon: CreditCard },
    { id: "inquiries", label: "Direct Inquiries", count: newInquiries, icon: MessageSquare },
    { id: "proofing", label: "Proofing Selections", count: submittedProofing, icon: Heart },
    { id: "storage", label: "Storage Renewals", count: pendingRenewals, icon: Cloud },
    { id: "reviews", label: "Reviews", count: pendingReviews, icon: Star },
  ];

  return (
    <AdminPage
      title="Studio Inbox"
      description="Incoming shoot briefs, M-Pesa Till 3062432 payment confirmations, and direct studio messages."
      width="wide"
    >
      {/* Compact tab pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-all",
                active
                  ? "bg-[#D4A853] text-[#0A0D12] font-semibold"
                  : "border border-white/[0.09] bg-[#161B26] text-slate-300 hover:border-white/[0.18] hover:text-white",
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
              {t.count > 0 ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-[#0A0D12]/20 text-[#0A0D12]" : "bg-[#D4A853]/20 text-[#F3D491]",
                  )}
                >
                  {t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
          Loading studio inbox…
        </div>
      ) : null}

      {/* Shoot Briefs */}
      {!loading && tab === "briefs" ? (
        briefs.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
            No shoot briefs received yet. Submissions from /contact appear here automatically.
          </div>
        ) : (
          <div className="space-y-3">
            {briefs.map((b) => {
              const isNew = (b.status ?? "new") === "new";
              return (
                <article
                  key={b.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-semibold text-[#F5F3EE]">
                          {b.name || "Unnamed client"}
                        </h3>
                        {b.shootType ? (
                          <span className="rounded-full bg-[#3B4A6B]/40 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                            {b.shootType}
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                            isNew
                              ? "bg-[#D4A853]/20 text-[#F3D491]"
                              : "bg-emerald-500/15 text-emerald-300",
                          )}
                        >
                          {b.status ?? "new"}
                        </span>
                        <AttributionBadge attribution={b.attribution} />
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {b.contact} · {formatDate(b.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void updateStatus("shootBriefs", b.id, isNew ? "reviewed" : "new")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                    >
                      {isNew ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-[#D4A853]" />
                      )}
                      {isNew ? "Mark reviewed" : "Reopen"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                    {b.preferredDate ? (
                      <div className="rounded-xl bg-[#0B0F17] px-3 py-2">
                        <span className="text-slate-500">Date:</span>{" "}
                        <span className="text-slate-200">{b.preferredDate}</span>
                      </div>
                    ) : null}
                    {b.location ? (
                      <div className="rounded-xl bg-[#0B0F17] px-3 py-2">
                        <span className="text-slate-500">Location:</span>{" "}
                        <span className="text-slate-200">{b.location}</span>
                      </div>
                    ) : null}
                    {b.budgetRange ? (
                      <div className="rounded-xl bg-[#0B0F17] px-3 py-2">
                        <span className="text-slate-500">Budget:</span>{" "}
                        <span className="text-[#F3D491] font-medium">{b.budgetRange}</span>
                      </div>
                    ) : null}
                  </div>

                  {b.idea ? (
                    <p className="whitespace-pre-wrap rounded-xl bg-[#0B0F17] p-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {b.idea}
                    </p>
                  ) : null}

                  {b.inspoPhotos && b.inspoPhotos.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {b.inspoPhotos.slice(0, 6).map((p) => (
                        <img
                          key={p.id}
                          src={p.src}
                          alt={p.alt}
                          className="h-14 w-14 rounded-lg object-cover ring-1 ring-white/10"
                        />
                      ))}
                    </div>
                  ) : null}

                  {(onBuildCustomPackage || onCreateInvoice) ? (
                    <div className="flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
                      {onBuildCustomPackage ? (
                        <button
                          type="button"
                          onClick={() => {
                            const isEmail = (b.contact ?? "").includes("@");
                            onBuildCustomPackage({
                              clientName: b.name ?? "",
                              clientPhone: isEmail ? "" : (b.contact ?? ""),
                              clientEmail: isEmail ? (b.contact ?? "") : "",
                              title: (b.shootType ? b.shootType + " Custom Package" : "Custom Shoot Package"),
                              category: b.shootType || "Custom",
                              eventDate: b.preferredDate ?? "",
                              location: b.location ?? "",
                              notes: [b.budgetRange ? "Client budget: " + b.budgetRange : "", b.idea ?? ""].filter(Boolean).join("\n"),
                              sourceBriefId: b.id,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A853]/15 px-3 py-1.5 text-xs font-semibold text-[#F3D491] ring-1 ring-[#D4A853]/35 hover:bg-[#D4A853]/25"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" /> Build custom package
                        </button>
                      ) : null}
                      {onCreateInvoice ? (
                        <button
                          type="button"
                          onClick={() => {
                            const isEmail = (b.contact ?? "").includes("@");
                            onCreateInvoice({
                              clientName: b.name ?? "",
                              clientPhone: isEmail ? "" : (b.contact ?? ""),
                              clientEmail: isEmail ? (b.contact ?? "") : "",
                              title: b.shootType ? b.shootType + " Coverage" : "Studio Coverage",
                              notes: b.idea ?? "",
                              sourceBriefId: b.id,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                        >
                          <ReceiptText className="h-3.5 w-3.5 text-[#D4A853]" /> Create invoice
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {/* M-Pesa Payment Confirmations */}
      {!loading && tab === "payments" ? (
        payments.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
            No M-Pesa confirmations submitted yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {payments.map((p) => {
              const isPending = (p.status ?? "pending") === "pending";
              return (
                <article
                  key={p.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#F5F3EE]">{p.name || "Client"}</p>
                      <p className="text-xs text-slate-400">
                        {p.phone} · {formatDate(p.createdAt)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        isPending ? "bg-[#D4A853]/20 text-[#F3D491]" : "bg-emerald-500/15 text-emerald-300",
                      )}
                    >
                      {p.status ?? "pending"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0B0F17] px-3 py-2.5">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">M-Pesa Code</p>
                      <p className="font-mono text-sm font-bold text-[#F3D491]">{p.mpesaCode}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">{p.purpose || "Payment"}</p>
                      <p className="text-sm font-bold text-[#F5F3EE]">
                        KES {Number(p.amountKes ?? 0).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {p.notes ? <p className="text-xs text-slate-300">{p.notes}</p> : null}
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {onOpenInvoices ? (
                      <button
                        type="button"
                        onClick={onOpenInvoices}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A853]/35 bg-[#D4A853]/10 px-3 py-1.5 text-xs font-medium text-[#F3D491] hover:bg-[#D4A853]/20"
                      >
                        <ReceiptText className="h-3.5 w-3.5" /> Open invoices
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        void updateStatus("paymentConfirmations", p.id, isPending ? "verified" : "pending")
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      {isPending ? "Mark verified" : "Mark pending"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {/* Direct Inquiries */}
      {!loading && tab === "inquiries" ? (
        inquiries.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
            No direct inquiries yet.
          </div>
        ) : (
          <div className="space-y-3">
            {inquiries.map((inq) => {
              const isNew = (inq.status ?? "new") === "new";
              return (
                <article
                  key={inq.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F5F3EE]">{inq.name || "Visitor"}</h3>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            isNew ? "bg-[#D4A853]/20 text-[#F3D491]" : "bg-emerald-500/15 text-emerald-300",
                          )}
                        >
                          {inq.status ?? "new"}
                        </span>
                        <AttributionBadge attribution={inq.attribution} />
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                        {inq.contact?.includes("@") ? <Mail className="h-3 w-3" /> : <Phone className="h-3 w-3" />}
                        <span>{inq.contact}</span>
                        <span>· {formatDate(inq.createdAt)}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void updateStatus("studioInquiries", inq.id, isNew ? "reviewed" : "new")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      {isNew ? "Mark reviewed" : "Reopen"}
                    </button>
                  </div>
                  <p className="whitespace-pre-wrap rounded-xl bg-[#0B0F17] p-3 text-xs sm:text-sm text-slate-200">
                    {inq.message}
                  </p>
                </article>
              );
            })}
          </div>
        )
      ) : null}
      {!loading && tab === "proofing" ? (
        proofing.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
            No client proofing selections yet.
          </div>
        ) : (
          <div className="space-y-3">
            {proofing.map((sel) => {
              const isSubmitted = sel.status === "submitted";
              return (
                <article
                  key={sel.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F5F3EE]">
                          {sel.clientName || sel.galleryTitle}
                        </h3>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            isSubmitted
                              ? "bg-[#D4A853]/20 text-[#F3D491]"
                              : sel.status === "reviewed"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-white/10 text-slate-400",
                          )}
                        >
                          {sel.status}
                        </span>
                        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-200">
                          {sel.selectedPhotoIds.length} photo{sel.selectedPhotoIds.length === 1 ? "" : "s"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {sel.galleryTitle}
                        {sel.clientEmail ? ` · ${sel.clientEmail}` : ""}
                        {" · "}
                        {formatDate((sel.submittedAt ?? sel.updatedAt) ?? undefined)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void copyFilenames(sel.selectedFilenames)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A853]/35 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-[#F3D491] hover:border-[#D4A853]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy filenames
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateProofSelectionStatus(sel.id, sel.status === "reviewed" ? "submitted" : "reviewed")
                            .then(() => toast.success(sel.status === "reviewed" ? "Reopened." : "Marked reviewed."))
                            .catch(() => toast.error("Could not update selection."))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-400/50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        {sel.status === "reviewed" ? "Reopen" : "Mark reviewed"}
                      </button>
                    </div>
                  </div>
                  {sel.note ? (
                    <p className="rounded-xl bg-[#0B0F17] p-3 text-xs sm:text-sm text-slate-200">
                      <span className="text-slate-400">Client note: </span>
                      {sel.note}
                    </p>
                  ) : null}
                  {sel.selectedFilenames.length > 0 ? (
                    <p className="truncate rounded-lg bg-[#0B0F17]/70 px-3 py-2 font-mono text-[11px] text-slate-400">
                      {sel.selectedFilenames.join(", ")}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {!loading && tab === "storage" ? (
        storageRenewals.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
            No cloud archive renewal requests yet.
          </div>
        ) : (
          <div className="space-y-3">
            {storageRenewals.map((req) => {
              const isPending = req.status === "pending";
              const requestedPlan = getStoragePlan(req.requestedPlan);
              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F5F3EE]">
                          {req.clientName} · {requestedPlan.name}
                        </h3>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            isPending
                              ? "bg-[#D4A853]/20 text-[#F3D491]"
                              : req.status === "approved"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-rose-500/15 text-rose-200",
                          )}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {formatKes(req.amountKes)} · M-Pesa{" "}
                        <strong className="font-mono text-white">{req.mpesaCode}</strong>
                        {req.phone ? ` · ${req.phone}` : ""}
                        {req.clientEmail ? ` · ${req.clientEmail}` : ""}
                        {" · "}
                        {formatDate(req.createdAt ?? undefined)}
                      </p>
                    </div>
                    {isPending ? (
                      <button
                        type="button"
                        disabled={approvingId === req.id}
                        onClick={() => void approveAndExtendStorage(req)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A853] px-3.5 py-1.5 text-xs font-semibold text-[#0A0D12] hover:bg-[#e1b868] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {approvingId === req.id ? "Extending…" : "Approve & Extend"}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : null}
      {!loading && tab === "reviews" ? (
        reviews.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
            No client reviews yet. Reviews submitted by clients with unlocked galleries appear here for approval.
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <article key={rev.id} className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#F5F3EE]">{rev.clientName || "Client"}</h3>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          rev.status === "approved"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : rev.status === "hidden"
                              ? "bg-white/10 text-slate-400"
                              : "bg-[#D4A853]/20 text-[#F3D491]",
                        )}
                      >
                        {rev.status}
                      </span>
                      <span className="inline-flex items-center gap-0.5" aria-label={rev.rating + " out of 5 stars"}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={cn("h-3.5 w-3.5", n <= rev.rating ? "fill-[#D4A853] text-[#D4A853]" : "text-slate-600")}
                          />
                        ))}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {rev.shootType || "Shoot"}
                      {rev.clientEmail ? " · " + rev.clientEmail : ""}
                      {" · "}
                      {formatDate((rev.updatedAt ?? rev.createdAt) ?? undefined)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {rev.status !== "approved" ? (
                      <button
                        type="button"
                        onClick={() => void moderateReview(rev.id, "approved")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4A853] px-3 py-1.5 text-xs font-semibold text-[#0A0D12] hover:bg-[#e1b868]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                    ) : null}
                    {rev.status !== "hidden" ? (
                      <button
                        type="button"
                        onClick={() => void moderateReview(rev.id, "hidden")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-white/25"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void removeReview(rev.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap rounded-xl bg-[#0B0F17] p-3 text-xs sm:text-sm text-slate-200">
                  {rev.text}
                </p>
              </article>
            ))}
          </div>
        )
      ) : null}
    </AdminPage>
  );
}
