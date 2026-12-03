import type { Timestamp } from "firebase/firestore";

export type LostItemStatus =
  | "active"
  | "matched"
  | "claimed"
  | "returned"
  | "archived";

export interface LostItem {
  id: string;
  ownerId: string;
  reviewMode?: "admin" | "finder";
  itemName: string;
  category: string;
  description: string;
  color: string;
  brand: string;
  dateLost: string;
  locationLost: string;
  imageUrl: string | null;
  keywords: string[];
  status: LostItemStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type CreateLostItemInput = Omit<
  LostItem,
  "id" | "ownerId" | "status" | "createdAt" | "updatedAt"
>;

export type UpdateLostItemInput = Partial<
  Omit<LostItem, "id" | "ownerId" | "status" | "createdAt" | "updatedAt">
>;
