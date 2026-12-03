import { httpsCallable } from "firebase/functions";
import {
  collection,
  getDocs,
  orderBy,
  query,
  type Firestore,
} from "firebase/firestore";
import type { Functions } from "firebase/functions";

import type { UserProfile } from "../../types/userProfile.js";

const COLLECTION_NAME = "users";

type SetAdministratorResponse = {
  profileUpdated: boolean;
};

export async function getAllUsers(
  db: Firestore,
): Promise<UserProfile[]> {
  const usersRef = collection(db, COLLECTION_NAME);

  const q = query(
    usersRef,
    orderBy("createdAt", "desc"),
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map(
    (docSnap) => docSnap.data() as UserProfile,
  );
}

export async function setUserAdministrator(
  functions: Functions,
  uid: string,
  isAdmin: boolean,
): Promise<SetAdministratorResponse> {
  const setAdministrator = httpsCallable<
    { uid: string; isAdmin: boolean },
    SetAdministratorResponse
  >(functions, "setAdministrator");

  const result = await setAdministrator({
    uid,
    isAdmin,
  });

  return result.data;
}