import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { tryGetFirestoreDb } from "@/lib/firebase";

export type StudioReviewStatus = "pending" | "approved" | "hidden";

export interface StudioReviewDoc {
  id: string;
  clientUid: string;
  clientName: string;
  clientEmail: string;
  rating: number;
  shootType: string;
  text: string;
  status: StudioReviewStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const REVIEW_SHOOT_TYPES = [
  "Wedding",
  "Traditional / Ruracio",
  "Engagement",
  "Portraits",
  "Event",
  "Corporate",
  "Graduation",
  "Family",
  "Videography (TMP FILMS_KE)",
  "Other",
] as const;

const COLLECTION = "studioReviews";

function mapReview(id: string, d: Record<string, unknown>): StudioReviewDoc {
  const rating = typeof d.rating === "number" ? Math.round(d.rating) : 5;
  return {
    id,
    clientUid: typeof d.clientUid === "string" ? d.clientUid : "",
    clientName: typeof d.clientName === "string" ? d.clientName : "",
    clientEmail: typeof d.clientEmail === "string" ? d.clientEmail : "",
    rating: Math.min(5, Math.max(1, rating)),
    shootType: typeof d.shootType === "string" ? d.shootType : "",
    text: typeof d.text === "string" ? d.text : "",
    status: d.status === "approved" || d.status === "hidden" ? d.status : "pending",
    createdAt: (d.createdAt as Timestamp | undefined) ?? null,
    updatedAt: (d.updatedAt as Timestamp | undefined) ?? null,
  };
}

function tsMillis(ts: Timestamp | null): number {
  return ts && typeof ts.toMillis === "function" ? ts.toMillis() : 0;
}

/**
 * One review per client account, keyed by their UID, so a client can update
 * their review later. Every client write resets the review to "pending"
 * so the studio moderates it before it appears publicly.
 */
export async function submitStudioReview(input: {
  clientUid: string;
  clientName: string;
  clientEmail: string;
  rating: number;
  shootType: string;
  text: string;
}): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore is not configured.");
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const text = input.text.trim().slice(0, 600);
  if (text.length < 10) throw new Error("Please write at least 10 characters.");
  await setDoc(
    doc(db, COLLECTION, input.clientUid),
    {
      clientUid: input.clientUid,
      clientName: input.clientName.trim().slice(0, 80) || "TechantMedia client",
      clientEmail: input.clientEmail.trim().slice(0, 160),
      rating,
      shootType: input.shootType.trim().slice(0, 60),
      text,
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export function subscribeClientOwnReview(
  clientUid: string,
  onData: (review: StudioReviewDoc | null) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) return undefined;
  return onSnapshot(
    doc(db, COLLECTION, clientUid),
    (snap) => onData(snap.exists() ? mapReview(snap.id, snap.data() as Record<string, unknown>) : null),
    () => onData(null),
  );
}

/** Public: only approved reviews (Firestore rules allow public reads of approved docs only). */
export function subscribeApprovedStudioReviews(
  onData: (reviews: StudioReviewDoc[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) {
    onData([]);
    return undefined;
  }
  const q = query(collection(db, COLLECTION), where("status", "==", "approved"), limit(24));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => mapReview(d.id, d.data() as Record<string, unknown>));
      rows.sort((a, b) => tsMillis(b.updatedAt ?? b.createdAt) - tsMillis(a.updatedAt ?? a.createdAt));
      onData(rows);
    },
    () => onData([]),
  );
}

/** Admin: every review regardless of status. */
export function subscribeAllStudioReviews(
  onData: (reviews: StudioReviewDoc[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) {
    onData([]);
    return undefined;
  }
  const q = query(collection(db, COLLECTION), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => mapReview(d.id, d.data() as Record<string, unknown>));
      rows.sort((a, b) => tsMillis(b.updatedAt ?? b.createdAt) - tsMillis(a.updatedAt ?? a.createdAt));
      onData(rows);
    },
    () => onData([]),
  );
}

export async function updateStudioReviewStatus(id: string, status: StudioReviewStatus): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore is not configured.");
  await updateDoc(doc(db, COLLECTION, id), { status, moderatedAt: serverTimestamp() });
}

export async function deleteStudioReview(id: string): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore is not configured.");
  await deleteDoc(doc(db, COLLECTION, id));
}
