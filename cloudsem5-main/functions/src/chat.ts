import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

function identifier(value: unknown): string {
  if (typeof value !== "string" || !/^[\w-]{1,1500}$/.test(value)) throw new HttpsError("invalid-argument", "Invalid conversation or message ID.");
  return value;
}

/** Backfill conversations for this user's previously approved, linked claims. */
export const syncMyConversations = onCall(async request => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const uid = request.auth.uid, db = getFirestore();
  const own = await db.collection("claims").where("claimantId", "==", uid).get();
  const reports = await db.collection("foundItems").where("finderId", "==", uid).get();
  const ids = new Set(own.docs.filter(doc => doc.get("status") === "approved").map(doc => doc.id));
  for (const report of reports.docs) {
    const claims = await db.collection("claims").where("foundItemId", "==", report.id).get();
    for (const claim of claims.docs) if (claim.get("status") === "approved") ids.add(claim.id);
  }
  for (const claimId of ids) await db.runTransaction(async tx => {
    const ref = db.doc(`conversations/${claimId}`);
    const existing = await tx.get(ref);
    if (existing.exists && existing.get("participantIds")) return;
    const claim = (await tx.get(db.doc(`claims/${claimId}`))).data();
    if (!claim || claim.status !== "approved" || !claim.matchId) return;
    const match = (await tx.get(db.doc(`matches/${claim.matchId}`))).data();
    if (!match || match.foundItemId !== claim.foundItemId) return;
    const found = (await tx.get(db.doc(`foundItems/${claim.foundItemId}`))).data();
    const lost = (await tx.get(db.doc(`lostItems/${match.lostItemId}`))).data();
    if (!found || !lost || lost.ownerId !== claim.claimantId || found.finderId === claim.claimantId ||
        ![claim.claimantId, found.finderId].includes(uid)) return;
    const closed = found.status === "returned" && lost.status === "returned" && match.status === "resolved";
    if (!closed && !(found.status === "claimed" && lost.status === "claimed" && match.status === "verified")) return;
    tx.set(ref, { claimId, ownerId: claim.claimantId, finderId: found.finderId,
      participantIds: [claim.claimantId, found.finderId], lostItemId: match.lostItemId,
      foundItemId: claim.foundItemId, itemName: found.itemName ?? "Item handover", closed,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  });
  return { success: true };
});

export const saveContactPreferences = onCall(async request => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const { phone, sharePhone } = request.data ?? {};
  if (typeof phone !== "string" || typeof sharePhone !== "boolean" ||
      (phone !== "" && !/^\+[1-9]\d{7,14}$/.test(phone)) || (sharePhone && !phone)) {
    throw new HttpsError("invalid-argument", "Enter a phone number with country code, such as +919876543210, or turn sharing off and leave it blank.");
  }
  await getFirestore().doc(`privateContacts/${request.auth.uid}`).set({ phone, sharePhone, updatedAt: FieldValue.serverTimestamp() });
  return { success: true };
});

/** Always check live claim/report state; conversation.closed is only a UI hint. */
async function access(claimId: string, uid: string, tx: FirebaseFirestore.Transaction) {
  const db = getFirestore();
  const conversation = (await tx.get(db.doc(`conversations/${claimId}`))).data();
  if (!conversation || !Array.isArray(conversation.participantIds) || !conversation.participantIds.includes(uid)) throw new HttpsError("permission-denied", "This conversation is private.");
  const claim = (await tx.get(db.doc(`claims/${claimId}`))).data();
  if (!claim || claim.status !== "approved" || claim.claimantId !== conversation.ownerId) throw new HttpsError("failed-precondition", "This claim is not approved.");
  const found = (await tx.get(db.doc(`foundItems/${claim.foundItemId}`))).data();
  const lost = (await tx.get(db.doc(`lostItems/${conversation.lostItemId}`))).data();
  if (!found || !lost || found.finderId !== conversation.finderId || lost.ownerId !== conversation.ownerId ||
      found.status !== "claimed" || lost.status !== "claimed" || conversation.closed) {
    throw new HttpsError("failed-precondition", "This handover is closed. Chat history is read-only.");
  }
  return conversation;
}

export const getChatContact = onCall(async request => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const uid = request.auth.uid, claimId = identifier(request.data?.claimId);
  return getFirestore().runTransaction(async tx => {
    const conversation = await access(claimId, uid, tx);
    const otherId = conversation.participantIds.find((id: string) => id !== uid);
    const preferences = (await tx.get(getFirestore().doc(`privateContacts/${otherId}`))).data();
    return { phone: preferences?.sharePhone === true ? preferences.phone : null };
  });
});

export const sendChatMessage = onCall(async request => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const uid = request.auth.uid, claimId = identifier(request.data?.claimId), messageId = identifier(request.data?.messageId);
  const text = request.data?.text;
  if (typeof text !== "string" || !text.trim() || text.length > 2000) throw new HttpsError("invalid-argument", "Write a message of 1–2000 characters.");
  const db = getFirestore();
  await db.runTransaction(async tx => {
    await access(claimId, uid, tx);
    const ref = db.doc(`conversations/${claimId}/messages/${messageId}`);
    const existing = await tx.get(ref);
    if (existing.exists) {
      if (existing.get("senderId") === uid && existing.get("text") === text.trim()) return;
      throw new HttpsError("already-exists", "Message ID already used.");
    }
    const rateRef = db.doc(`conversations/${claimId}/sendLimits/${uid}`);
    const last = await tx.get(rateRef);
    if (Date.now() - (last.get("sentAt")?.toMillis() ?? 0) < 1000) throw new HttpsError("resource-exhausted", "Please wait a moment before sending another message.");
    const timestamp = FieldValue.serverTimestamp();
    tx.create(ref, { senderId: uid, text: text.trim(), createdAt: timestamp });
    tx.set(rateRef, { sentAt: timestamp });
    tx.update(db.doc(`conversations/${claimId}`), { updatedAt: timestamp });
  });
  return { success: true };
});
