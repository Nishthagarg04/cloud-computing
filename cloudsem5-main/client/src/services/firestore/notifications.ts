import type { Auth } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import type { Notification } from "../../types/notification.js";

const COLLECTION_NAME = "notifications";

export async function getNotification(
  db: Firestore,
  notificationId: string,
): Promise<Notification | null> {
  const docRef = doc(db, COLLECTION_NAME, notificationId);
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    return null;
  }

  return snap.data() as Notification;
}

export async function getMyNotifications(
  db: Firestore,
  auth: Auth,
): Promise<Notification[]> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("User is not authenticated.");
  }

  const colRef = collection(db, COLLECTION_NAME);
  const q = query(
    colRef,
    where("recipientId", "==", user.uid),
    orderBy("createdAt", "desc"),
  );
  const snap = await getDocs(q);

  return snap.docs.map((docSnap) => docSnap.data() as Notification);
}

export async function markNotificationRead(
  db: Firestore,
  notificationId: string,
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, notificationId);
  await updateDoc(docRef, {
    read: true,
  });
}
