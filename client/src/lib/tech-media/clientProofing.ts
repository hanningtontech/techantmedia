import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { tryGetFirestoreDb } from "@/lib/firebase";

export type ProofSelectionStatus = "draft" | "submitted" | "reviewed";

export interface GalleryProofSelectionDoc {
  id: string;
  galleryId: string;
  galleryTitle: string;
  clientUid: string;
  clientName: string;
  clientEmail: string;
  selectedPhotoIds: string[];
  selectedFilenames: string[];
  note: string;
  status: ProofSelectionStatus;
  updatedAt: Timestamp | null;
  submittedAt: Timestamp | null;
}

const COLLECTION = "galleryProofSelections";

export function proofSelectionDocId(galleryId: string, clientUid: string): string {
  return `${galleryId}_${clientUid}`;
}

/**
 * Extracts a clean filename suitable for filtering in Lightroom / Capture One.
 */
export function extractPhotoFilename(photo: { id: string; alt?: string; src: string }): string {
  const alt = (photo.alt ?? "").trim();
  if (alt && /\.(jpe?g|png|webp|gif|dng|cr2|cr3|nef|arw)$/i.test(alt)) {
    return alt;
  }
  try {
    const u = new URL(photo.src, "https://techantmedia.com");
    const seg = decodeURIComponent(u.pathname.split("/").pop() ?? "").trim();
    if (seg && seg.length > 2) return seg;
  } catch {
    /* ignore malformed URL */
  }
  return alt || photo.id;
}

function mapSelection(id: string, d: Record<string, unknown>): GalleryProofSelectionDoc {
  return {
    id,
    galleryId: typeof d.galleryId === "string" ? d.galleryId : "",
    galleryTitle: typeof d.galleryTitle === "string" ? d.galleryTitle : "",
    clientUid: typeof d.clientUid === "string" ? d.clientUid : "",
    clientName: typeof d.clientName === "string" ? d.clientName : "",
    clientEmail: typeof d.clientEmail === "string" ? d.clientEmail : "",
    selectedPhotoIds: Array.isArray(d.selectedPhotoIds)
      ? d.selectedPhotoIds.filter((x): x is string => typeof x === "string")
      : [],
    selectedFilenames: Array.isArray(d.selectedFilenames)
      ? d.selectedFilenames.filter((x): x is string => typeof x === "string")
      : [],
    note: typeof d.note === "string" ? d.note : "",
    status: d.status === "submitted" || d.status === "reviewed" ? d.status : "draft",
    updatedAt: (d.updatedAt as Timestamp) ?? null,
    submittedAt: (d.submittedAt as Timestamp) ?? null,
  };
}

export function subscribeClientProofSelection(
  galleryId: string,
  clientUid: string,
  onData: (selection: GalleryProofSelectionDoc | null) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) return undefined;
  const ref = doc(db, COLLECTION, proofSelectionDocId(galleryId, clientUid));
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSelection(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => console.error("proof selection:", err),
  );
}

export async function saveClientProofSelection(input: {
  galleryId: string;
  galleryTitle: string;
  clientUid: string;
  clientName: string;
  clientEmail: string;
  selectedPhotoIds: string[];
  selectedFilenames: string[];
  note: string;
  status: "draft" | "submitted";
}): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore is not configured.");
  const id = proofSelectionDocId(input.galleryId, input.clientUid);
  const payload: Record<string, unknown> = {
    galleryId: input.galleryId.trim().slice(0, 128),
    galleryTitle: input.galleryTitle.trim().slice(0, 160),
    clientUid: input.clientUid.trim().slice(0, 128),
    clientName: input.clientName.trim().slice(0, 120),
    clientEmail: input.clientEmail.trim().slice(0, 160),
    selectedPhotoIds: input.selectedPhotoIds.slice(0, 500),
    selectedFilenames: input.selectedFilenames.slice(0, 500),
    note: input.note.trim().slice(0, 1000),
    status: input.status,
    updatedAt: serverTimestamp(),
  };
  if (input.status === "submitted") {
    payload.submittedAt = serverTimestamp();
  }
  await setDoc(doc(db, COLLECTION, id), payload, { merge: true });
}

export function subscribeGalleryProofSelections(
  galleryId: string,
  onData: (rows: GalleryProofSelectionDoc[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) return undefined;
  const q = query(
    collection(db, COLLECTION),
    where("galleryId", "==", galleryId),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapSelection(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => console.error("gallery proof selections:", err),
  );
}

export function subscribeAllProofSelections(
  onData: (rows: GalleryProofSelectionDoc[]) => void,
): Unsubscribe | undefined {
  const db = tryGetFirestoreDb();
  if (!db) return undefined;
  const q = query(collection(db, COLLECTION), orderBy("updatedAt", "desc"), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapSelection(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => console.error("all proof selections:", err),
  );
}

export async function updateProofSelectionStatus(
  docId: string,
  status: ProofSelectionStatus,
): Promise<void> {
  const db = tryGetFirestoreDb();
  if (!db) throw new Error("Firestore is not configured.");
  await updateDoc(doc(db, COLLECTION, docId), {
    status,
    updatedAt: serverTimestamp(),
  });
}
