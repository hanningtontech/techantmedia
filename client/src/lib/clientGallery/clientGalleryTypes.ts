import type { Timestamp } from "firebase/firestore";
import type { StoragePlanId } from "@/lib/tech-media/storagePlans";

/** Firestore `clientGalleries/{userId}` */
export interface ClientGalleryMeta {
  userId: string;
  paymentConfirmed: boolean;
  storagePlan?: StoragePlanId;
  /** ISO date string (YYYY-MM-DD) when cloud archive expires, or null for lifetime/unset. */
  archiveExpiresAt?: string | null;
  updatedAt: Timestamp | null;
}

/** Firestore `clientGalleries/{userId}/photos/{photoId}` */
export interface ClientGalleryPhoto {
  id: string;
  /** Full-resolution original (paid HD view + downloads). Never replaced by a compressed variant. */
  src: string;
  /** Optional lightweight WebP preview (~1600px) used for grid tiles. Falls back to `src`. */
  previewUrl?: string;
  alt: string;
  width?: number;
  height?: number;
  /** When true the client can see this photo in their gallery (may still be blurred). */
  visible: boolean;
  /** Up to two samples stay unblurred until payment is confirmed. */
  isSample: boolean;
  order: number;
  createdAt: Timestamp | null;
}

export const MAX_CLIENT_GALLERY_SAMPLES = 2;
