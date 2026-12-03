import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

export type ProfileInitializationResult = {
  created: boolean;
};

/**
 * Creates a profile only once. Identity data comes from Firebase Auth, never
 * from callable input, and an existing role is deliberately left untouched.
 */
export async function ensureUserProfile(
  uid: string,
): Promise<ProfileInitializationResult> {
  const [user, db] = await Promise.all([getAuth().getUser(uid), Promise.resolve(getFirestore())]);
  const profile = db.collection("users").doc(uid);

  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(profile);
    if (existing.exists) {
      return { created: false };
    }

    transaction.create(profile, {
      uid: user.uid,
      name: user.displayName ?? "",
      email: user.email ?? "",
      photoURL: user.photoURL ?? null,
      role: "student",
      department: "",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { created: true };
  });
}
