import type { Timestamp } from "firebase/firestore";

export type ClaimStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "more_proof_required";

export interface Claim {
  id: string;
  foundItemId: string;
  matchId?: string;
  claimantId: string;
  reviewMode?: "admin" | "finder";
  finderId?: string;
  dispute?: { reason: string; reportedBy: string };
  proofText: string;
  proofImageUrls: string[];
  status: ClaimStatus;
  reviewedBy: string | null;
  reviewedAt: Timestamp | null;
  returnedAt?: Timestamp;
  rejectionReason: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type CreateClaimInput = Omit<
  Claim,
  | "id"
  | "claimantId"
  | "status"
  | "reviewedBy"
  | "reviewedAt"
  | "rejectionReason"
  | "createdAt"
  | "updatedAt"
>;
