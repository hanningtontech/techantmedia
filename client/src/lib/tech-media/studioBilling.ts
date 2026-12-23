import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  serverTimestamp,
  updateDoc,
  type DocumentData,
  type Timestamp,
  type UpdateData,
} from "firebase/firestore";
import { tryGetFirestoreDb } from "@/lib/firebase";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";

export const CUSTOM_PACKAGE_CATEGORIES = [
  "Wedding",
  "Engagement",
  "Corporate",
  "Events",
  "Videography",
  "Portrait",
  "Graduation",
  "Brand / Commercial",
  "Custom",
] as const;

export type CustomPackageStatus = "draft" | "sent" | "accepted" | "invoiced" | "declined";
export type InvoiceStatus = "draft" | "sent" | "partial" | "paid" | "overdue" | "cancelled";
export type PaymentMethod = "M-Pesa" | "Bank" | "Cash";

export type CustomPackageAddon = {
  label: string;
  price: number;
};

export type CustomPackageDoc = {
  id: string;
  quoteNumber: string;
  title: string;
  category: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  /** Linked registered client account (users/{uid}, role client). */
  clientUid?: string;
  /** Lowercase trimmed clientEmail — lets the matching signed-in client find it. */
  clientEmailNormalized?: string;
  eventDate: string;
  location: string;
  validUntil: string;
  deliverables: string[];
  addons: CustomPackageAddon[];
  basePrice: number;
  discount: number;
  total: number;
  depositPercent: number;
  depositAmount: number;
  notes: string;
  status: CustomPackageStatus;
  linkedInvoiceId?: string;
  sourceBriefId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type CustomPackageInput = Omit<CustomPackageDoc, "id" | "createdAt" | "updatedAt">;

export type InvoiceLineItem = {
  description: string;
  quantity: number;
  unitPrice: number;
};

export type InvoicePayment = {
  amount: number;
  method: PaymentMethod;
  reference: string;
  date: string;
  note?: string;
};

export type InvoiceDoc = {
  id: string;
  invoiceNumber: string;
  documentType: "invoice" | "receipt";
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  /** Linked registered client account (users/{uid}, role client). */
  clientUid?: string;
  /** Lowercase trimmed clientEmail — lets the matching signed-in client find it. */
  clientEmailNormalized?: string;
  projectTitle: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  payments: InvoicePayment[];
  notes: string;
  status: InvoiceStatus;
  sourcePackageId?: string;
  sourceBriefId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type InvoiceInput = Omit<InvoiceDoc, "id" | "createdAt" | "updatedAt">;

/** Shared cross-section handoff payload (Brief -> Custom Package / Invoice, Custom Package -> Invoice). */
export type BillingPrefillDraft = {
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  title?: string;
  category?: string;
  eventDate?: string;
  location?: string;
  notes?: string;
  basePrice?: number;
  deliverables?: string[];
  items?: InvoiceLineItem[];
  discount?: number;
  sourceBriefId?: string;
  sourcePackageId?: string;
  clientUid?: string;
};

export function formatKes(amount: number): string {
  const n = Number.isFinite(amount) ? Math.round(amount) : 0;
  return "KSH " + n.toLocaleString("en-KE");
}

export function todayIsoDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return yyyy + "-" + mm + "-" + dd;
}

export function addDaysIsoDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return yyyy + "-" + mm + "-" + dd;
}

export function generateQuoteNumber(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(3, "0");
  return "TM-Q-" + year + "-" + seq;
}

export function generateInvoiceNumber(existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(3, "0");
  return "TM-INV-" + year + "-" + seq;
}

export function computeCustomPackageTotals(
  basePrice: number,
  addons: CustomPackageAddon[],
  discount: number,
  depositPercent: number,
) {
  const addonsSum = addons.reduce((acc, a) => acc + (Number(a.price) || 0), 0);
  const rawTotal = (Number(basePrice) || 0) + addonsSum - (Number(discount) || 0);
  const total = Math.max(0, Math.round(rawTotal));
  const pct = Math.min(100, Math.max(0, Number(depositPercent) || 0));
  const depositAmount = Math.round((total * pct) / 100);
  return { total, depositAmount, addonsSum };
}

export function computeInvoiceTotals(
  items: InvoiceLineItem[],
  discount: number,
  tax: number,
  payments: InvoicePayment[],
) {
  const subtotal = Math.round(
    items.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0),
  );
  const total = Math.max(0, Math.round(subtotal - (Number(discount) || 0) + (Number(tax) || 0)));
  const amountPaid = Math.round(payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0));
  const balanceDue = Math.max(0, total - amountPaid);
  return { subtotal, total, amountPaid, balanceDue };
}

export function isInvoiceReceipt(inv: Pick<InvoiceDoc, "status" | "balanceDue" | "total" | "amountPaid">): boolean {
  return inv.status === "paid" || (inv.total > 0 && inv.balanceDue <= 0 && inv.amountPaid >= inv.total);
}

export function parsePriceStringToNumber(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Normalize phone for wa.me link (Kenya default 254 if starts with 0). */
function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length === 10) return "254" + digits.slice(1);
  return digits;
}

export function buildCustomPackageWhatsAppUrl(pkg: CustomPackageDoc): string {
  const phone = normalizeWhatsAppPhone(pkg.clientPhone);
  const lines = [
    "Hello " + (pkg.clientName || "there") + ",",
    "",
    "Here is your custom package quote from *TechantMedia*:",
    "*" + pkg.title + "* (" + pkg.quoteNumber + ")",
    pkg.eventDate ? "Date: " + pkg.eventDate : "",
    pkg.location ? "Location: " + pkg.location : "",
    "",
    "Total: *" + formatKes(pkg.total) + "*",
    pkg.depositAmount > 0
      ? "Booking Deposit (" + pkg.depositPercent + "%): *" + formatKes(pkg.depositAmount) + "*"
      : "",
    "",
    "M-Pesa Buy Goods Till: *" + MPESA_PAYMENT.tillNumber + "* (" + MPESA_PAYMENT.businessName + ")",
    pkg.validUntil ? "Valid until: " + pkg.validUntil : "",
  ].filter(Boolean);
  const text = encodeURIComponent(lines.join("\n"));
  return phone ? "https://wa.me/" + phone + "?text=" + text : "https://wa.me/?text=" + text;
}

export function buildInvoiceWhatsAppUrl(inv: InvoiceDoc, origin?: string): string {
  const phone = normalizeWhatsAppPhone(inv.clientPhone);
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const shareUrl = base + "/invoice/" + inv.id;
  const receipt = isInvoiceReceipt(inv);
  const lines = [
    "Hello " + (inv.clientName || "there") + ",",
    "",
    receipt
      ? "Thank you for your payment! Here is your *PAID RECEIPT* from *TechantMedia*:"
      : "Here is your *INVOICE* from *TechantMedia*:",
    "*" + inv.projectTitle + "* (" + inv.invoiceNumber + ")",
    "Total: *" + formatKes(inv.total) + "*",
    inv.amountPaid > 0 ? "Paid: *" + formatKes(inv.amountPaid) + "*" : "",
    receipt ? "Status: *PAID IN FULL*" : "Balance Due: *" + formatKes(inv.balanceDue) + "*",
    !receipt && inv.dueDate ? "Due Date: " + inv.dueDate : "",
    "",
    !receipt
      ? "Pay via M-Pesa Buy Goods Till: *" + MPESA_PAYMENT.tillNumber + "* (" + MPESA_PAYMENT.businessName + ")"
      : "",
    "View / Download: " + shareUrl,
  ].filter(Boolean);
  const text = encodeURIComponent(lines.join("\n"));
  return phone ? "https://wa.me/" + phone + "?text=" + text : "https://wa.me/?text=" + text;
}

// ─── Firestore CRUD ──────────────────────────────────────────────────────────

export function subscribeCustomPackages(
  onData: (items: CustomPackageDoc[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const db = tryGetFirestoreDb();
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, "customPackages"), orderBy("createdAt", "desc"), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomPackageDoc, "id">) })));
    },
    (err) => {
      onError?.(err);
    },
  );
}

export async function saveCustomPackage(data: CustomPackageInput, existingId?: string): Promise<string> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore not configured.");
  const cleanPayload: Record<string, unknown> = {
    ...data,
    clientUid: (data.clientUid ?? "").trim(),
    clientEmailNormalized: normalizeClientEmail(data.clientEmail),
    updatedAt: serverTimestamp(),
  };
  Object.keys(cleanPayload).forEach((k) => {
    if (cleanPayload[k] === undefined) delete cleanPayload[k];
  });
  if (existingId) {
    await updateDoc(doc(db, "customPackages", existingId), cleanPayload as UpdateData<DocumentData>);
    return existingId;
  }
  const ref = await addDoc(collection(db, "customPackages"), {
    ...cleanPayload,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteCustomPackage(id: string): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore not configured.");
  await deleteDoc(doc(db, "customPackages", id));
}

export function subscribeInvoices(
  onData: (items: InvoiceDoc[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const db = tryGetFirestoreDb();
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, "invoices"), orderBy("createdAt", "desc"), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceDoc, "id">) })));
    },
    (err) => {
      onError?.(err);
    },
  );
}

export async function getInvoiceById(id: string): Promise<InvoiceDoc | null> {
  const db = tryGetFirestoreDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, "invoices", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<InvoiceDoc, "id">) };
}

export async function saveInvoice(data: InvoiceInput, existingId?: string): Promise<string> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore not configured.");
  const receipt = isInvoiceReceipt(data);
  const cleanPayload: Record<string, unknown> = {
    ...data,
    clientUid: (data.clientUid ?? "").trim(),
    clientEmailNormalized: normalizeClientEmail(data.clientEmail),
    documentType: receipt ? "receipt" : "invoice",
    updatedAt: serverTimestamp(),
  };
  Object.keys(cleanPayload).forEach((k) => {
    if (cleanPayload[k] === undefined) delete cleanPayload[k];
  });
  if (existingId) {
    await updateDoc(doc(db, "invoices", existingId), cleanPayload as UpdateData<DocumentData>);
    return existingId;
  }
  const ref = await addDoc(collection(db, "invoices"), {
    ...cleanPayload,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function recordInvoicePayment(inv: InvoiceDoc, payment: InvoicePayment): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore not configured.");
  const nextPayments = [...(inv.payments ?? []), payment];
  const { subtotal, total, amountPaid, balanceDue } = computeInvoiceTotals(
    inv.items,
    inv.discount,
    inv.tax,
    nextPayments,
  );
  const nextStatus: InvoiceStatus =
    balanceDue <= 0 && total > 0 ? "paid" : amountPaid > 0 ? "partial" : inv.status;
  await updateDoc(doc(db, "invoices", inv.id), {
    payments: nextPayments,
    subtotal,
    total,
    amountPaid,
    balanceDue,
    status: nextStatus,
    documentType: nextStatus === "paid" ? "receipt" : "invoice",
    updatedAt: serverTimestamp(),
  });
}

export async function deleteInvoice(id: string): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore not configured.");
  await deleteDoc(doc(db, "invoices", id));
}

// ─── Client account ownership ────────────────────────────────────────────────

export function normalizeClientEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export type BillingClientAccount = {
  uid: string;
  name: string;
  username: string;
  email: string;
  phoneNumber: string;
};

/** Registered photography client accounts (users where role == "client") for admin assignment. */
export async function listBillingClientAccounts(): Promise<BillingClientAccount[]> {
  const db = tryGetFirestoreDb();
  if (!db) return [];
  const snap = await getDocs(query(collection(db, "users"), where("role", "==", "client")));
  const rows = snap.docs.map((d) => {
    const x = d.data() as Record<string, unknown>;
    const str = (k: string) => (typeof x[k] === "string" ? (x[k] as string) : "");
    return {
      uid: d.id,
      name: str("name"),
      username: str("username"),
      email: str("email"),
      phoneNumber: str("phoneNumber"),
    };
  });
  rows.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
  return rows;
}

function createdMillis(value: unknown): number {
  const ts = value as { toMillis?: () => number } | undefined;
  return ts && typeof ts.toMillis === "function" ? ts.toMillis() : 0;
}

/** Merge UID-linked and email-linked docs for a signed-in client, newest first. */
function subscribeClientOwned<T extends { id: string; createdAt?: Timestamp }>(
  collectionName: "customPackages" | "invoices",
  uid: string,
  email: string | null | undefined,
  onData: (items: T[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const db = tryGetFirestoreDb();
  if (!db || !uid) {
    onData([]);
    return () => {};
  }
  const byUid = new Map<string, T>();
  const byEmail = new Map<string, T>();
  const emit = () => {
    const merged = new Map<string, T>();
    byUid.forEach((v, k) => merged.set(k, v));
    byEmail.forEach((v, k) => merged.set(k, v));
    const items = Array.from(merged.values());
    items.sort((a, b) => createdMillis(b.createdAt) - createdMillis(a.createdAt));
    onData(items);
  };
  const mapDocs = (docs: { id: string; data: () => unknown }[]) =>
    docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, "id">) }) as T);

  const unsubs: (() => void)[] = [];
  unsubs.push(
    onSnapshot(
      query(collection(db, collectionName), where("clientUid", "==", uid), limit(100)),
      (snap) => {
        byUid.clear();
        mapDocs(snap.docs).forEach((item) => byUid.set(item.id, item));
        emit();
      },
      (err) => onError?.(err),
    ),
  );
  const normalized = normalizeClientEmail(email);
  if (normalized) {
    unsubs.push(
      onSnapshot(
        query(collection(db, collectionName), where("clientEmailNormalized", "==", normalized), limit(100)),
        (snap) => {
          byEmail.clear();
          mapDocs(snap.docs).forEach((item) => byEmail.set(item.id, item));
          emit();
        },
        (err) => onError?.(err),
      ),
    );
  }
  return () => unsubs.forEach((u) => u());
}

export function subscribeClientCustomPackages(
  uid: string,
  email: string | null | undefined,
  onData: (items: CustomPackageDoc[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  return subscribeClientOwned<CustomPackageDoc>("customPackages", uid, email, onData, onError);
}

export function subscribeClientInvoices(
  uid: string,
  email: string | null | undefined,
  onData: (items: InvoiceDoc[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  return subscribeClientOwned<InvoiceDoc>("invoices", uid, email, onData, onError);
}
