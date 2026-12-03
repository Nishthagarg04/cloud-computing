import type { Timestamp } from "firebase/firestore";

export type NotificationType =
  | "CLAIM_DISPUTED"
  | "CLAIM_REVIEW_REQUIRED"
  | "MATCH_FOUND"
  | "CLAIM_APPROVED"
  | "CLAIM_REJECTED"
  | "MORE_PROOF_REQUIRED"
  | "ITEM_RETURNED";

export interface Notification {
  id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedItemId: string | null;
  relatedMatchId: string | null;
  relatedClaimId: string | null;
  read: boolean;
  createdAt: Timestamp;
}
