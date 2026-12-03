import type { Timestamp } from "firebase/firestore";

export type UserRole = "student" | "admin";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL: string | null;
  role: UserRole;
  department: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}