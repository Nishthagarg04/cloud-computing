import type { Timestamp } from "firebase/firestore";

export type MatchStatus = "pending" | "verified" | "rejected" | "resolved";

export interface MatchingFactors {
  category: number;
  keywords: number;
  location: number;
}

export type ImageMatchStatus = "same" | "different" | "unavailable";

export interface Match {
  id: string;
  lostItemId: string;
  foundItemId: string;
  score: number;
  matchingFactors: MatchingFactors;
  imageMatch?: ImageMatchStatus;
  status: MatchStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
