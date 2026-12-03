import type { Timestamp } from "firebase/firestore";

export type FoundItemStatus =
  | "active"
  | "matched"
  | "claimed"
  | "returned"
  | "archived";

export interface FoundItem {
  id: string;
  finderId: string;
  itemName: string;
  category: string;
  description: string;
  color: string;
  brand: string;
  dateFound: string;
  locationFound: string;
  imageUrl: string | null;
  keywords: string[];
  status: FoundItemStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type CreateFoundItemInput = Omit<
  FoundItem,
  "id" | "finderId" | "status" | "createdAt" | "updatedAt"
>;

export type UpdateFoundItemInput = Partial<
  Omit<FoundItem, "id" | "finderId" | "status" | "createdAt" | "updatedAt">
>;
