import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  collection,
  limit,
  onSnapshot,
  query,
  type Unsubscribe,
} from "firebase/firestore";
import { tryGetFirestoreDb } from "@/lib/firebase";
import { subscribeInvoices, formatKes, type InvoiceDoc } from "@/lib/tech-media/studioBilling";
import { subscribeAllProofSelections, type GalleryProofSelectionDoc } from "@/lib/tech-media/clientProofing";
import { subscribeAllStorageRenewals, type StorageRenewalRequestDoc } from "@/lib/tech-media/storagePlans";
import { subscribeAllStudioReviews, type StudioReviewDoc } from "@/lib/tech-media/studioReviews";
import {
  ArrowRight,
  ExternalLink,
  FilePlus2,
  Film,
  ImageDown,
  Images,
  Inbox,
  Receipt,
  ReceiptText,
  Sparkles,
  Activity,
  CreditCard,
  Heart,
  Cloud,
  Star,
} from "lucide-react";
import { AdminPage } from "@/components/admin/shared/AdminPage";
import { ADMIN_NAV_ICONS } from "@/components/admin/portfolio/AdminShell";
import { canAccessNavId, filterAdminNavGroups } from "@/lib/admin/adminPermissions";
import type { AdminNavId } from "@/lib/admin/constants";
import type { SiteContent } from "@/lib/portfolio/portfolioTypes";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";

type InboxTabId = "briefs" | "payments" | "proofing" | "storage" | "reviews";

function subscribeStatusCounts(
  collectionName: string,
  onData: (rows: { status?: string }[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) {
    onData([]);
    return undefined;
  }
  return onSnapshot(
    query(collection(db, collectionName), limit(200)),
    (snap) => onData(snap.docs.map((d) => d.data() as { status?: string })),
    () => onData([]),
  );
}

type Props = {
  draft: SiteContent;
  onNavigate: (id: AdminNavId) => void;
  inboxCount?: number;
};

export function StudioOverviewSection({ draft, onNavigate, inboxCount = 0 }: Props) {
  const { profile, user } = useFirebaseAuth();
  const navGroups = filterAdminNavGroups(profile, user?.email).filter((g) => g.id !== "hub");

  // Live Studio Pulse — 100% real Firestore data (0 when empty).
  const [briefs, setBriefs] = useState<{ status?: string }[]>([]);
  const [payments, setPayments] = useState<{ status?: string }[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [proofing, setProofing] = useState<GalleryProofSelectionDoc[]>([]);
  const [renewals, setRenewals] = useState<StorageRenewalRequestDoc[]>([]);
  const [reviews, setReviews] = useState<StudioReviewDoc[]>([]);

  useEffect(() => {
    const unsubs = [
      subscribeStatusCounts("shootBriefs", setBriefs),
      subscribeStatusCounts("paymentConfirmations", setPayments),
      subscribeInvoices(setInvoices),
      subscribeAllProofSelections(setProofing),
      subscribeAllStorageRenewals(setRenewals),
      subscribeAllStudioReviews(setReviews),
    ];
    return () => {
      for (const u of unsubs) u?.();
    };
  }, []);

  const newBriefs = briefs.filter((b) => (b.status ?? "new") === "new").length;
  const pendingPayments = payments.filter((p) => (p.status ?? "pending") === "pending").length;
  const outstandingBalance = invoices
    .filter((inv) => inv.status !== "cancelled" && inv.status !== "draft")
    .reduce((sum, inv) => sum + Math.max(0, Number(inv.balanceDue) || 0), 0);
  const submittedProofing = proofing.filter((p) => p.status === "submitted").length;
  const pendingRenewals = renewals.filter((r) => r.status === "pending").length;
  const pendingReviews = reviews.filter((r) => r.status === "pending").length;

  const openInboxTab = (tab: InboxTabId) => {
    onNavigate("photo.inbox");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("section", "photo.inbox");
      url.searchParams.set("inboxTab", tab);
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch {
      /* ignore */
    }
  };

  const pulse: {
    label: string;
    value: string;
    hint: string;
    icon: typeof Inbox;
    onClick: () => void;
    highlight: boolean;
  }[] = [
    {
      label: "New Shoot Briefs",
      value: String(newBriefs),
      hint: "Open Shoot Briefs",
      icon: Inbox,
      onClick: () => openInboxTab("briefs"),
      highlight: newBriefs > 0,
    },
    {
      label: "Pending M-Pesa",
      value: String(pendingPayments),
      hint: "Open M-Pesa Confirmations",
      icon: CreditCard,
      onClick: () => openInboxTab("payments"),
      highlight: pendingPayments > 0,
    },
    {
      label: "Outstanding Invoices",
      value: formatKes(outstandingBalance),
      hint: "Open Invoices",
      icon: ReceiptText,
      onClick: () => onNavigate("photo.invoices"),
      highlight: outstandingBalance > 0,
    },
    {
      label: "Proofing Selections",
      value: String(submittedProofing),
      hint: "Open Proofing Selections",
      icon: Heart,
      onClick: () => openInboxTab("proofing"),
      highlight: submittedProofing > 0,
    },
    {
      label: "Storage Renewals",
      value: String(pendingRenewals),
      hint: "Open Storage Renewals",
      icon: Cloud,
      onClick: () => openInboxTab("storage"),
      highlight: pendingRenewals > 0,
    },
    {
      label: "Pending Reviews",
      value: String(pendingReviews),
      hint: "Open Reviews",
      icon: Star,
      onClick: () => openInboxTab("reviews"),
      highlight: pendingReviews > 0,
    },
  ];

  const stats = [
    {
      label: "Gallery Photos",
      value: draft.photoGallery.length,
      target: "photo.photos" as AdminNavId,
      icon: Images,
    },
    {
      label: "Categories",
      value: draft.photoCategories.length,
      target: "photo.categories" as AdminNavId,
      icon: Sparkles,
    },
    {
      label: "Video Reels",
      value: draft.videoGallery.length,
      target: "photo.video" as AdminNavId,
      icon: Film,
    },
    {
      label: "Package Groups",
      value: draft.rateCardGroups.length,
      target: "photo.rates" as AdminNavId,
      icon: Receipt,
    },
  ].filter((s) => canAccessNavId(s.target, profile, user?.email));

  const allQuickActions: {
    id: AdminNavId;
    title: string;
    subtitle: string;
    icon: typeof Images;
    badge?: number;
  }[] = [
    {
      id: "photo.photos",
      title: "Upload Gallery Photos",
      subtitle: "Add & organize shoots by category",
      icon: Images,
    },
    {
      id: "photo.inbox",
      title: "Studio Inbox",
      subtitle: "Shoot briefs, M-Pesa confirmations & inquiries",
      icon: Inbox,
      badge: inboxCount,
    },
    {
      id: "photo.clientGallery",
      title: "Client Galleries",
      subtitle: "Deliver galleries & manage download unlocks",
      icon: ImageDown,
    },
    {
      id: "photo.rates",
      title: "Packages & Pricing",
      subtitle: "Edit rate cards, prices & PNG posters",
      icon: Receipt,
    },
    {
      id: "photo.customPackages",
      title: "New Custom Package",
      subtitle: "Build bespoke client quotes & PNG cards",
      icon: FilePlus2,
    },
    {
      id: "photo.invoices",
      title: "Create Invoice",
      subtitle: "Bill clients, log M-Pesa & send receipts",
      icon: ReceiptText,
    },
    {
      id: "photo.video",
      title: "Videography Reels",
      subtitle: "Manage TMP FILMS_KE featured films",
      icon: Film,
    },
  ];
  const quickActions = allQuickActions.filter((a) => canAccessNavId(a.id, profile, user?.email));

  return (
    <AdminPage
      title="Studio Hub"
      description="Quick access to your daily photography, videography, client delivery, and pricing tools."
      width="wide"
      actions={
        <Link
          href="/photography"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/10 px-3 py-2 text-xs font-semibold text-[#F3D491] hover:bg-[#D4A853]/20"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open Photography Page
        </Link>
      }
    >
      {/* Live Studio Pulse */}
      {canAccessNavId("photo.inbox", profile, user?.email) ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[#10131A] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#D4A853]">
              <Activity className="h-3.5 w-3.5" />
              Live Studio Pulse
            </h3>
            <span className="text-[11px] text-slate-500">Live from Firestore · tap to jump</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
            {pulse.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  title={item.hint}
                  className={
                    "group flex flex-col justify-between rounded-xl border p-3 text-left transition-all " +
                    (item.highlight
                      ? "border-[#D4A853]/40 bg-[#161B26] hover:border-[#D4A853]"
                      : "border-white/[0.07] bg-[#0B0F17] hover:border-[#D4A853]/35")
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-400">{item.label}</span>
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#D4A853]" />
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-1">
                    <span className="truncate text-lg font-bold tabular-nums text-[#F5F3EE] sm:text-xl">{item.value}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#D4A853]" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Live Studio Stats */}
      {stats.length > 0 ? (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <button
                key={stat.label}
                type="button"
                onClick={() => onNavigate(stat.target)}
                className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 text-left transition-all hover:border-[#D4A853]/40 hover:bg-[#1B2130]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">{stat.label}</span>
                  <Icon className="h-4 w-4 text-[#D4A853]" />
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F3EE] tabular-nums">
                    {stat.value}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#D4A853]" />
                </div>
              </button>
            );
          })}
        </section>
      ) : null}

      {/* Fast Daily Actions */}
      {quickActions.length > 0 ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#D4A853]">Quick Actions</h3>
            <span className="text-[11px] text-slate-500">Most used studio tasks</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => onNavigate(action.id)}
                  className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-[#0B0F17] p-3.5 text-left transition-all hover:border-[#D4A853]/45 hover:bg-[#111723]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D4A853]/12 text-[#D4A853] ring-1 ring-[#D4A853]/25">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[#F5F3EE]">{action.title}</p>
                      {typeof action.badge === "number" && action.badge > 0 ? (
                        <span className="rounded-full bg-[#D4A853] px-1.5 py-0.5 text-[10px] font-bold text-[#0A0D12]">
                          {action.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-slate-400">{action.subtitle}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#D4A853]" />
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Grouped Workspace Directory */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {navGroups.map((group) => (
          <div
            key={group.id}
            className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 sm:p-5"
          >
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
              {group.label}
            </h3>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {group.items.map((item) => {
                const Icon = ADMIN_NAV_ICONS[item.icon];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-[#0B0F17]/80 px-3 py-2.5 text-left text-xs font-medium text-slate-200 transition-colors hover:border-[#D4A853]/35 hover:bg-[#101622] hover:text-[#F5F3EE]"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#D4A853]/85" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </AdminPage>
  );
}
