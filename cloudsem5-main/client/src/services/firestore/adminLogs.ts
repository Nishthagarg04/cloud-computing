import {
  collection,
  getDocs,
  orderBy,
  query,
  type Firestore,
} from "firebase/firestore";
import type { AdminLog } from "../../types/adminLog.js";

const COLLECTION_NAME = "adminLogs";

export async function getAdminLogs(db: Firestore): Promise<AdminLog[]> {
  const colRef = collection(db, COLLECTION_NAME);
  const q = query(colRef, orderBy("createdAt", "desc"));
  const snap = await getDocs(q);

  return snap.docs.map((docSnap) => docSnap.data() as AdminLog);
}
