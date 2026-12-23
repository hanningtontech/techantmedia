import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { tryGetFirestoreDb } from "@/lib/firebase";
import { MPESA_PAYMENT, submitPaymentConfirmation } from "@/lib/tech-media/studioSubmissions";

export type StoragePlanId = "included_30d" | "vault_1y" | "archive_3y" | "lifetime";

export interface StoragePlanOption {
  id: StoragePlanId;
  name: string;
  shortName: string;
  priceKes: number;
  priceLabel: string;
  durationDays: number | null;
  tagline: string;
  features: string[];
  popular?: boolean;
}

export const STORAGE_PLANS: StoragePlanOption[] = [
  {
    id: "included_30d",
    name: "Included Delivery (30 Days)",
    shortName: "Included (30d)",
    priceKes: 0,
    priceLabel: "Free with package",
    durationDays: 30,
    tagline: "Standard 30-day delivery window included with every shoot.",
    features: ["30 days of cloud gallery access", "Full-resolution HD downloads"],
  },
  {
    id: "vault_1y",
    name: "1-Year Cloud Vault",
    shortName: "1-Year Vault",
    priceKes: 3500,
    priceLabel: "KSH 3,500 / year",
    durationDays: 365,
    tagline: "12 months of full-resolution Backblaze B2 cloud backup & re-downloads.",
    features: [
      "12 months of active B2 cloud backup",
      "Unlimited full-resolution re-downloads",
      "Shareable gallery link anytime",
    ],
    popular: true,
  },
  {
    id: "archive_3y",
    name: "3-Year Studio Archive",
    shortName: "3-Year Archive",
    priceKes: 8500,
    priceLabel: "KSH 8,500",
    durationDays: 1095,
    tagline: "36 months of Backblaze B2 cloud backup + priority link recovery.",
    features: [
      "36 months of redundant B2 cloud backup",
      "Priority link recovery & studio support",
      "Unlimited full-resolution re-downloads",
    ],
  },
  {
    id: "lifetime",
    name: "Lifetime Keepsake Archive",
    shortName: "Lifetime Archive",
    priceKes: 18000,
    priceLabel: "KSH 18,000",
    durationDays: null,
    tagline: "Permanent Backblaze B2 cloud vault — never lose a single frame.",
    features: [
      "Permanent B2 cloud archive (no renewal)",
      "Priority link recovery & format re-exports",
      "Unlimited full-resolution family sharing",
    ],
  },
];

export const PAID_STORAGE_PLANS = STORAGE_PLANS.filter((p) => p.priceKes > 0);

export function isStoragePlanId(value: unknown): value is StoragePlanId {
  return value === "included_30d" || value === "vault_1y" || value === "archive_3y" || value === "lifetime";
}

export function getStoragePlan(id?: StoragePlanId | null): StoragePlanOption {
  return STORAGE_PLANS.find((p) => p.id === id) ?? STORAGE_PLANS[0]!;
}

export type StorageArchiveState = "active" | "expiring_soon" | "archived";

export interface StorageStatusSummary {
  plan: StoragePlanOption;
  state: StorageArchiveState;
  daysRemaining: number | null;
  expiresAtIso: string | null;
  formattedExpiry: string;
  badgeLabel: string;
}

export function formatIsoDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function computeStorageStatus(
  planId?: StoragePlanId | null,
  archiveExpiresAt?: string | null,
): StorageStatusSummary {
  const plan = getStoragePlan(planId);
  if (plan.id === "lifetime") {
    return {
      plan,
      state: "active",
      daysRemaining: null,
      expiresAtIso: null,
      formattedExpiry: "Permanent (Never expires)",
      badgeLabel: "Active · Permanent",
    };
  }

  if (!archiveExpiresAt) {
    return {
      plan,
      state: "active",
      daysRemaining: plan.durationDays,
      expiresAtIso: null,
      formattedExpiry: plan.durationDays ? `${plan.durationDays}-day window` : "Active",
      badgeLabel: "Active",
    };
  }

  const expiryDate = new Date(archiveExpiresAt);
  if (Number.isNaN(expiryDate.getTime())) {
    return {
      plan,
      state: "active",
      daysRemaining: null,
      expiresAtIso: archiveExpiresAt,
      formattedExpiry: archiveExpiresAt,
      badgeLabel: "Active",
    };
  }

  const now = new Date();
  const diffMs = expiryDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const formattedExpiry = formatIsoDate(archiveExpiresAt);

  if (daysRemaining < 0) {
    return {
      plan,
      state: "archived",
      daysRemaining,
      expiresAtIso: archiveExpiresAt,
      formattedExpiry,
      badgeLabel: "Archived",
    };
  }
  if (daysRemaining <= 14) {
    return {
      plan,
      state: "expiring_soon",
      daysRemaining,
      expiresAtIso: archiveExpiresAt,
      formattedExpiry,
      badgeLabel: daysRemaining === 0 ? "Expires today" : `Expiring in ${daysRemaining}d`,
    };
  }
  return {
    plan,
    state: "active",
    daysRemaining,
    expiresAtIso: archiveExpiresAt,
    formattedExpiry,
    badgeLabel: `Active · ${daysRemaining}d left`,
  };
}

/**
 * Computes the new ISO expiry date (YYYY-MM-DD) when upgrading or extending a plan.
 * Returns null for lifetime plans.
 */
export function computeExtendedExpiryIso(
  planId: StoragePlanId,
  currentExpiresAtIso?: string | null,
): string | null {
  const plan = getStoragePlan(planId);
  if (plan.durationDays === null) return null;

  const now = new Date();
  let base = now;
  if (currentExpiresAtIso) {
    const parsed = new Date(currentExpiresAtIso);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > now.getTime()) {
      base = parsed;
    }
  }
  const next = new Date(base.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

export type StorageRenewalStatus = "pending" | "approved" | "rejected";

export interface StorageRenewalRequestDoc {
  id: string;
  galleryId: string;
  clientUid: string;
  clientName: string;
  clientEmail: string;
  phone: string;
  currentPlan: StoragePlanId;
  currentExpiresAt: string | null;
  requestedPlan: StoragePlanId;
  amountKes: number;
  mpesaCode: string;
  notes: string;
  status: StorageRenewalStatus;
  createdAt: Timestamp | null;
}

const COLLECTION = "storageRenewalRequests";

function mapRenewalDoc(id: string, d: Record<string, unknown>): StorageRenewalRequestDoc {
  return {
    id,
    galleryId: typeof d.galleryId === "string" ? d.galleryId : "",
    clientUid: typeof d.clientUid === "string" ? d.clientUid : "",
    clientName: typeof d.clientName === "string" ? d.clientName : "",
    clientEmail: typeof d.clientEmail === "string" ? d.clientEmail : "",
    phone: typeof d.phone === "string" ? d.phone : "",
    currentPlan: isStoragePlanId(d.currentPlan) ? d.currentPlan : "included_30d",
    currentExpiresAt: typeof d.currentExpiresAt === "string" ? d.currentExpiresAt : null,
    requestedPlan: isStoragePlanId(d.requestedPlan) ? d.requestedPlan : "vault_1y",
    amountKes: typeof d.amountKes === "number" ? d.amountKes : 0,
    mpesaCode: typeof d.mpesaCode === "string" ? d.mpesaCode : "",
    notes: typeof d.notes === "string" ? d.notes : "",
    status: d.status === "approved" || d.status === "rejected" ? d.status : "pending",
    createdAt: (d.createdAt as Timestamp) ?? null,
  };
}

export async function submitStorageRenewalRequest(input: {
  galleryId: string;
  clientUid: string;
  clientName: string;
  clientEmail: string;
  phone: string;
  currentPlan: StoragePlanId;
  currentExpiresAt: string | null;
  requestedPlan: StoragePlanId;
  mpesaCode: string;
  notes?: string;
}): Promise<{ savedToFirestore: boolean; id?: string }> {
  const db = tryGetFirestoreDb();
  if (!db) return { savedToFirestore: false };
  const plan = getStoragePlan(input.requestedPlan);
  const cleanCode = input.mpesaCode.trim().toUpperCase().slice(0, 32);
  const cleanNotes = (input.notes ?? "").trim().slice(0, 600);

  const ref = await addDoc(collection(db, COLLECTION), {
    galleryId: input.galleryId.trim().slice(0, 128),
    clientUid: input.clientUid.trim().slice(0, 128),
    clientName: input.clientName.trim().slice(0, 120),
    clientEmail: input.clientEmail.trim().slice(0, 160),
    phone: input.phone.trim().slice(0, 40),
    currentPlan: input.currentPlan,
    currentExpiresAt: input.currentExpiresAt ?? null,
    requestedPlan: plan.id,
    amountKes: plan.priceKes,
    mpesaCode: cleanCode,
    notes: cleanNotes,
    tillNumber: MPESA_PAYMENT.tillNumber,
    businessName: MPESA_PAYMENT.businessName,
    status: "pending",
    createdAt: serverTimestamp(),
  });

  // Also log to paymentConfirmations so studio billing records stay unified.
  await submitPaymentConfirmation({
    name: input.clientName || input.clientEmail || "Client",
    phone: input.phone,
    amountKes: Math.max(1, plan.priceKes),
    mpesaCode: cleanCode,
    purpose: "Media Storage",
    notes: `Cloud Archive Upgrade: ${plan.name}${cleanNotes ? " — " + cleanNotes : ""}`,
    userId: input.clientUid,
  });

  return { savedToFirestore: true, id: ref.id };
}

export function subscribeClientStorageRenewals(
  clientUid: string,
  onData: (rows: StorageRenewalRequestDoc[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) return undefined;
  const q = query(
    collection(db, COLLECTION),
    where("clientUid", "==", clientUid),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => mapRenewalDoc(d.id, d.data() as Record<string, unknown>));
      rows.sort((a, b) => {
        const at = a.createdAt?.toMillis?.() ?? 0;
        const bt = b.createdAt?.toMillis?.() ?? 0;
        return bt - at;
      });
      onData(rows);
    },
    (err) => console.error("client storage renewals:", err),
  );
}

export function subscribeAllStorageRenewals(
  onData: (rows: StorageRenewalRequestDoc[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) return undefined;
  const q = query(collection(db, COLLECTION), orderBy("createdAt", "desc"), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapRenewalDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => console.error("admin storage renewals:", err),
  );
}

export async function updateStorageRenewalStatus(
  id: string,
  status: StorageRenewalStatus,
): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore is not configured.");
  await updateDoc(doc(db, COLLECTION, id), {
    status,
    reviewedAt: serverTimestamp(),
  });
}
