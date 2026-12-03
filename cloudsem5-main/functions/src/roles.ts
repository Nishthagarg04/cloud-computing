import { randomUUID } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { administratorAccess, currentAdministrator } from "./adminAuthorization.js";

/** Serialize Auth/Firestore changes using a durable fail-closed intent.
 * An interrupted provider call needs operator reconciliation, never blind rollback.
 */
export async function setAdministratorRole(uid: string, isAdmin: boolean, actorId: string) {
  if (uid === actorId && !isAdmin) throw new HttpsError("failed-precondition", "You cannot remove your own administrator access.");
  const auth = getAuth(), db = getFirestore();
  const current = await currentAdministrator(actorId, true);
  const target = await auth.getUser(uid);
  if (isAdmin && target.disabled) throw new HttpsError("failed-precondition", "A disabled account cannot become an administrator.");
  const operationId = randomUUID(), lock = db.doc("roleOperations/current"), access = db.doc(`adminAccess/${uid}`);
  let previousAccess: FirebaseFirestore.DocumentData | null = null;
  await db.runTransaction(async tx => {
    const authorized = await administratorAccess(tx, actorId, current);
    const operation = await tx.get(lock);
    const accessSnap = await tx.get(access);
    if (!authorized) throw new HttpsError("permission-denied", "Current administrator access is required.");
    if (operation.get("pending")) throw new HttpsError("aborted", "Another role change is pending. An interrupted operation requires operator reconciliation.");
    previousAccess = accessSnap.exists ? (accessSnap.data() ?? null) : null;
    tx.set(lock, { operationId, pending: true, actorId, uid, isAdmin, createdAt: FieldValue.serverTimestamp() });
    tx.set(access, { active: false, operationId, updatedAt: FieldValue.serverTimestamp() });
  });
  let authMutationStarted = false;
  try {
    if (!isAdmin) {
      let pageToken: string | undefined, others = 0;
      do {
        const page = await auth.listUsers(1000, pageToken);
        for (const user of page.users) {
          if (user.uid !== uid && !user.disabled && user.customClaims?.admin === true) {
            const state = await db.doc(`adminAccess/${user.uid}`).get();
            if (!state.exists || state.get("active") === true) others++;
          }
        }
        pageToken = page.pageToken;
      } while (pageToken);
      if (!others) throw new HttpsError("failed-precondition", "The last active administrator cannot be removed.");
    }
    const latest = await auth.getUser(uid);
    const claims = { ...(latest.customClaims ?? {}) };
    if (isAdmin) claims.admin = true; else delete claims.admin;
    authMutationStarted = true;
    await auth.setCustomUserClaims(uid, claims);
    if (!isAdmin) await auth.revokeRefreshTokens(uid);
    return await db.runTransaction(async tx => {
      const operation = await tx.get(lock);
      const profile = db.doc(`users/${uid}`), snapshot = await tx.get(profile);
      if (operation.get("operationId") !== operationId) throw new HttpsError("aborted", "Role operation changed; reconciliation required.");
      tx.set(access, { active: isAdmin, operationId, updatedAt: FieldValue.serverTimestamp() });
      if (snapshot.exists) tx.update(profile, { role: isAdmin ? "admin" : "student", updatedAt: FieldValue.serverTimestamp() });
      const log = db.collection("adminLogs").doc(operationId);
      tx.create(log, { id: operationId, adminId: actorId, action: "ADMIN_ROLE_CHANGED", targetType: "user", targetId: uid,
        createdAt: FieldValue.serverTimestamp(), details: { isAdmin } });
      tx.update(lock, { pending: false, completedAt: FieldValue.serverTimestamp() });
      return { profileUpdated: snapshot.exists };
    });
  } catch (error) {
    if (!authMutationStarted) {
      await db.runTransaction(async tx => {
        const operation = await tx.get(lock);
        if (operation.get("operationId") !== operationId) return;
        if (previousAccess) tx.set(access, previousAccess);
        else tx.delete(access);
        tx.update(lock, { pending: false, abortedAt: FieldValue.serverTimestamp(), error: "Aborted before Auth update." });
      });
    } else {
      await lock.update({ error: "Interrupted: reconcile Auth and adminAccess before clearing pending.", failedAt: FieldValue.serverTimestamp() });
    }
    throw error;
  }
}
