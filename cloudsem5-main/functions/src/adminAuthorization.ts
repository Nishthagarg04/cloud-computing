import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Transaction } from "firebase-admin/firestore";

/** Check current Auth instead of trusting an hour-lived ID token alone. */
export async function currentAdministrator(uid: string, tokenAdmin: unknown): Promise<boolean> {
  if (tokenAdmin !== true) return false;
  const user = await getAuth().getUser(uid);
  return !user.disabled && user.customClaims?.admin === true;
}

/** Transactional access reads conflict safely with managed role revocation. */
export async function administratorAccess(tx: Transaction, uid: string, current: boolean): Promise<boolean> {
  if (!current) return false;
  const access = await tx.get(getFirestore().doc(`adminAccess/${uid}`));
  return !access.exists || access.get("active") === true;
}
