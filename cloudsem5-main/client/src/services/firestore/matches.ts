import type { Auth } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  type Firestore,
} from "firebase/firestore";
import type { Match } from "../../types/match.js";

const COLLECTION_NAME = "matches";

export async function getMatch(
  db: Firestore,
  matchId: string,
): Promise<Match | null> {
  const docRef = doc(db, COLLECTION_NAME, matchId);
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    return null;
  }

  return snap.data() as Match;
}

export async function getMyMatches(
  db: Firestore,
  auth: Auth,
  itemId: string,
  isLostItem: boolean,
): Promise<Match[]> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("User is not authenticated.");
  }

  const colRef = collection(db, COLLECTION_NAME);
  const fieldName = isLostItem ? "lostItemId" : "foundItemId";
  const q = query(colRef, where(fieldName, "==", itemId));
  const snap = await getDocs(q);

  return snap.docs.map((docSnap) => docSnap.data() as Match);
}
