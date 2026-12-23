import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { tryGetFirestoreDb } from "@/lib/firebase";
import { getLeadAttribution } from "@/lib/analytics/adTracking";

export const MPESA_PAYMENT = {
  method: "Lipa na M-Pesa — Buy Goods & Services",
  tillNumber: "3062432",
  businessName: "Techant Media",
} as const;

export const PAYMENT_PURPOSES = [
  "Booking Deposit",
  "Shoot Balance",
  "Gallery Unlock",
  "Media Storage",
] as const;

export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export const SHOOT_TYPES = [
  "Wedding",
  "Portraits",
  "Event",
  "Brand / Commercial",
  "Graduation",
  "Family",
  "Videography",
  "Other",
] as const;

export const BUDGET_RANGES = [
  "Under KES 10,000",
  "KES 10,000 – 25,000",
  "KES 25,000 – 50,000",
  "KES 50,000 – 100,000",
  "KES 100,000+",
  "Not sure yet",
] as const;

export const INSPO_NOTE_STORAGE_KEY = "techantmedia-inspo-note-v1";

export type StudioSubmissionResult = {
  savedToFirestore: boolean;
  id?: string;
};

export async function submitStudioInquiry(input: {
  name: string;
  contact: string;
  message: string;
  source?: string;
  userId?: string | null;
}): Promise<StudioSubmissionResult> {
  const db = tryGetFirestoreDb();
  if (!db) return { savedToFirestore: false };
  try {
    const ref = await addDoc(collection(db, "studioInquiries"), {
      name: input.name.trim().slice(0, 120),
      contact: input.contact.trim().slice(0, 120),
      message: input.message.trim().slice(0, 3000),
      source: (input.source ?? "talk-dialog").slice(0, 60),
      userId: input.userId ?? null,
      status: "new",
      createdAt: serverTimestamp(),
      ...attributionField(),
    });
    return { savedToFirestore: true, id: ref.id };
  } catch {
    return { savedToFirestore: false };
  }
}

/** Optional ad attribution (UTM / gclid) captured for this session; omitted when the visitor arrived without ad params. */
function attributionField(): { attribution?: Record<string, string> } {
  try {
    const attribution = getLeadAttribution();
    return attribution ? { attribution: { ...attribution } } : {};
  } catch {
    return {};
  }
}

export async function submitShootBrief(input: {
  name: string;
  contact: string;
  shootType: string;
  preferredDate: string;
  location: string;
  budgetRange: string;
  idea: string;
  inspoNote?: string;
  inspoPhotos: { id: string; src: string; alt: string }[];
  inspoShareUrl?: string;
  userId?: string | null;
}): Promise<StudioSubmissionResult> {
  const db = tryGetFirestoreDb();
  if (!db) return { savedToFirestore: false };
  try {
    const ref = await addDoc(collection(db, "shootBriefs"), {
      name: input.name.trim().slice(0, 120),
      contact: input.contact.trim().slice(0, 120),
      shootType: input.shootType.trim().slice(0, 80),
      preferredDate: input.preferredDate.trim().slice(0, 80),
      location: input.location.trim().slice(0, 160),
      budgetRange: input.budgetRange.trim().slice(0, 80),
      idea: input.idea.trim().slice(0, 4000),
      inspoNote: (input.inspoNote ?? "").trim().slice(0, 1000),
      inspoPhotos: input.inspoPhotos.slice(0, 40).map((p) => ({
        id: p.id,
        src: p.src,
        alt: p.alt,
      })),
      inspoShareUrl: (input.inspoShareUrl ?? "").trim().slice(0, 300),
      userId: input.userId ?? null,
      status: "new",
      createdAt: serverTimestamp(),
      ...attributionField(),
    });
    return { savedToFirestore: true, id: ref.id };
  } catch {
    return { savedToFirestore: false };
  }
}

export async function submitPaymentConfirmation(input: {
  name: string;
  phone: string;
  amountKes: number;
  mpesaCode: string;
  purpose: PaymentPurpose;
  notes?: string;
  userId?: string | null;
}): Promise<StudioSubmissionResult> {
  const db = tryGetFirestoreDb();
  if (!db) return { savedToFirestore: false };
  try {
    const ref = await addDoc(collection(db, "paymentConfirmations"), {
      name: input.name.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 40),
      amountKes: Number(input.amountKes),
      mpesaCode: input.mpesaCode.trim().toUpperCase().slice(0, 32),
      purpose: input.purpose,
      notes: (input.notes ?? "").trim().slice(0, 600),
      tillNumber: MPESA_PAYMENT.tillNumber,
      businessName: MPESA_PAYMENT.businessName,
      userId: input.userId ?? null,
      status: "pending",
      createdAt: serverTimestamp(),
    });
    return { savedToFirestore: true, id: ref.id };
  } catch {
    return { savedToFirestore: false };
  }
}
