import { createHash } from "node:crypto";
import { FieldValue, getFirestore, type Transaction } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { currentAdministrator, administratorAccess } from "./adminAuthorization.js";
import { assetIdFromImageUrl } from "./images.js";
import { scoreReports } from "./reportMatching.js";

async function readImageSha256(tx: Transaction, imageUrl: unknown): Promise<string | null> {
  const assetId = assetIdFromImageUrl(imageUrl);
  if (!assetId) return null;
  const snap = await tx.get(getFirestore().collection("imageAssets").doc(assetId));
  const sha256 = snap.get("sha256");
  return typeof sha256 === "string" && sha256.length > 0 ? sha256 : null;
}

function text(value: unknown, name: string, max = 10000): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new HttpsError("invalid-argument", `${name} is required (maximum ${max} characters).`);
  }
  return value.trim();
}

function id(value: unknown, name: string): string {
  const result = text(value, name, 1500);
  if (result.includes("/") || result === "." || result === "..") {
    throw new HttpsError("invalid-argument", `Invalid ${name}.`);
  }
  return result;
}

function eligible(status: unknown): boolean {
  return status === "active" || status === "matched";
}

/** Deterministic IDs serialize simultaneous submissions; the query covers legacy IDs. */
export const submitClaim = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to submit a claim.");
  const uid = request.auth.uid;
  const data = request.data ?? {};
  const foundItemId = id(data.foundItemId, "Found item");
  const matchId = id(data.matchId, "Match");
  const proofText = text(data.proofText, "Ownership proof");
  const proofImageUrls = data.proofImageUrls ?? [];
  if (!Array.isArray(proofImageUrls) || proofImageUrls.length > 10 ||
      proofImageUrls.some((url: unknown) => typeof url !== "string" || url.length > 2048)) {
    throw new HttpsError("invalid-argument", "Invalid proof images.");
  }
  const db = getFirestore();
  const claimId = `claim_${createHash("sha256").update(JSON.stringify([uid, foundItemId])).digest("hex")}`;
  return db.runTransaction(async (tx) => {
    if ((await tx.get(db.doc("mediaMaintenance/current"))).get("locked") === true) {
      throw new HttpsError("unavailable", "Photo maintenance is in progress. Please retry shortly.");
    }
    const ref = db.collection("claims").doc(claimId);
    const existing = await tx.get(ref);
    const legacy = await tx.get(db.collection("claims").where("claimantId", "==", uid));
    const duplicate = legacy.docs.find((snap) => snap.get("foundItemId") === foundItemId);
    if (existing.exists || duplicate) {
      throw new HttpsError("already-exists", "You already have a claim for this item. Open My Claims to view or update it.");
    }
    const match = await tx.get(db.collection("matches").doc(matchId));
    if (!match.exists || match.get("foundItemId") !== foundItemId || match.get("status") !== "pending") {
      throw new HttpsError("failed-precondition", "This match is no longer available.");
    }
    const lost = await tx.get(db.collection("lostItems").doc(match.get("lostItemId")));
    const found = await tx.get(db.collection("foundItems").doc(foundItemId));
    const [lostImageSha256, foundImageSha256] =
      lost.get("imageUrl") && found.get("imageUrl")
        ? await Promise.all([readImageSha256(tx, lost.get("imageUrl")), readImageSha256(tx, found.get("imageUrl"))])
        : [null, null];
    if (!lost.exists || lost.get("ownerId") !== uid || !found.exists ||
        !eligible(lost.get("status")) || !eligible(found.get("status")) ||
        scoreReports(lost.data()!, found.data()!, { lostImageSha256, foundImageSha256 }).score < 50) {
      throw new HttpsError("failed-precondition", "Both reports must be available and the lost report must belong to you.");
    }
    const timestamp = FieldValue.serverTimestamp();
    tx.create(ref, { id: claimId, foundItemId, matchId, claimantId: uid, proofText,
      proofImageUrls, reviewMode: lost.get("reviewMode") === "finder" ? "finder" : "admin",
      finderId: found.get("finderId"), status: "pending", reviewedBy: null, reviewedAt: null,
      rejectionReason: null, createdAt: timestamp, updatedAt: timestamp });
    return { claimId };
  });
});

function recordEvent(tx: Transaction, claimId: string, claimantId: string, foundItemId: string,
  matchId: string | null, adminId: string, type: string, title: string, message: string, verification: unknown = null) {
  const db = getFirestore();
  const timestamp = FieldValue.serverTimestamp();
  const notification = db.collection("notifications").doc();
  const log = db.collection("adminLogs").doc();
  tx.create(notification, { id: notification.id, recipientId: claimantId, type, title, message,
    read: false, createdAt: timestamp, relatedItemId: foundItemId, relatedMatchId: matchId,
    relatedClaimId: claimId });
  tx.create(log, { id: log.id, adminId, action: type, targetType: "claim", targetId: claimId,
    createdAt: timestamp, details: { claimantId, foundItemId, matchId, message, ...(verification ? { verification } : {}) } });
}

function authorizeReviewer(claim: FirebaseFirestore.DocumentData, uid: string, admin: boolean) {
  if (claim.claimantId === uid) throw new HttpsError("permission-denied", "You cannot review or confirm your own claim.");
  const finderReview = claim.reviewMode === "finder" && !claim.dispute;
  if (finderReview ? claim.finderId !== uid : !admin) {
    throw new HttpsError("permission-denied", finderReview ? "Only the finder can review this claim. An administrator can help after a participant reports a dispute." : "Administrator access is required.");
  }
}

export const reviewItemClaim = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("permission-denied", "Sign in to review claims.");
  const data = request.data ?? {};
  const claimId = id(data.claimId, "Claim");
  const status = data.status;
  if (!["approved", "rejected", "more_proof_required"].includes(status)) {
    throw new HttpsError("invalid-argument", "Invalid review status.");
  }
  let verification: { identityChecked: boolean; ownershipChecked: boolean; note: string } | null = null;
  if (status === "approved") {
    if (data.verification?.identityChecked !== true || data.verification?.ownershipChecked !== true) {
      throw new HttpsError("invalid-argument", "Verify the claimant's identity and independent ownership evidence before approval.");
    }
    const note = text(data.verification.note, "Verification note", 2000);
    if (note.length < 20) throw new HttpsError("invalid-argument", "Describe how ownership was checked (at least 20 characters).");
    verification = { identityChecked: true, ownershipChecked: true, note };
  }
  const reason = status === "rejected" ? text(data.rejectionReason, "Rejection reason") : null;
  const adminId = request.auth.uid;
  const currentAdmin = await currentAdministrator(adminId, request.auth.token.admin);
  const db = getFirestore();
  await db.runTransaction(async (tx) => {
    const ref = db.collection("claims").doc(claimId);
    const snap = await tx.get(ref);
    const claim = snap.data();
    if (claim) authorizeReviewer(claim, adminId, await administratorAccess(tx, adminId, currentAdmin));
    if (!claim || claim.status !== "pending") throw new HttpsError("failed-precondition", "This claim is no longer pending review.");
    if (status === "approved" && claim.claimantId === adminId) {
      throw new HttpsError("permission-denied", "Another administrator must review your own claim.");
    }
    let matchId = claim.matchId ?? null;
    if (status === "approved") {
      const relatedClaims = await tx.get(db.collection("claims").where("foundItemId", "==", claim.foundItemId));
      if (relatedClaims.docs.some((other) => other.id !== claimId && other.get("status") === "approved")) {
        throw new HttpsError("failed-precondition", "This item already has an approved claim.");
      }
      // Old claims remain readable/reviewable; admins explicitly select their matching pair.
      matchId = id(matchId ?? data.matchId, "Match for this claim");
      const matchRef = db.collection("matches").doc(matchId);
      const match = await tx.get(matchRef);
      if (!match.exists || match.get("foundItemId") !== claim.foundItemId || match.get("status") !== "pending") {
        throw new HttpsError("failed-precondition", "Select an available match for this found item.");
      }
      const lostRef = db.collection("lostItems").doc(match.get("lostItemId"));
      const foundRef = db.collection("foundItems").doc(claim.foundItemId);
      const lost = await tx.get(lostRef);
      const found = await tx.get(foundRef);
      const [lostImageSha256, foundImageSha256] =
        lost.get("imageUrl") && found.get("imageUrl")
          ? await Promise.all([readImageSha256(tx, lost.get("imageUrl")), readImageSha256(tx, found.get("imageUrl"))])
          : [null, null];
      if (!lost.exists || lost.get("ownerId") !== claim.claimantId || !found.exists ||
          !eligible(lost.get("status")) || !eligible(found.get("status")) ||
          scoreReports(lost.data()!, found.data()!, { lostImageSha256, foundImageSha256 }).score < 50) {
        throw new HttpsError("failed-precondition", "An item is already reserved or unavailable, or the lost report belongs to another student.");
      }
      tx.set(db.doc(`conversations/${claimId}`), {
        claimId, ownerId: claim.claimantId, finderId: found.get("finderId"),
        participantIds: [claim.claimantId, found.get("finderId")],
        lostItemId: lost.id, foundItemId: found.id, itemName: found.get("itemName") ?? "Item handover",
        closed: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      });
      // Both report documents act as locks for competing approvals.
      tx.update(lostRef, { status: "claimed", updatedAt: FieldValue.serverTimestamp() });
      tx.update(foundRef, { status: "claimed", updatedAt: FieldValue.serverTimestamp() });
      tx.update(matchRef, { status: "verified", updatedAt: FieldValue.serverTimestamp() });
    }
    tx.update(ref, { ...(matchId ? { matchId } : {}), status, reviewedBy: adminId,
      reviewedAt: FieldValue.serverTimestamp(), rejectionReason: reason, updatedAt: FieldValue.serverTimestamp() });
    const type = status === "approved" ? "CLAIM_APPROVED" : status === "rejected" ? "CLAIM_REJECTED" : "MORE_PROOF_REQUIRED";
    const title = status === "approved" ? "Claim approved" : status === "rejected" ? "Claim rejected" : "More proof required";
    const message = status === "approved" ? `Your ownership has been verified. Arrange collection; ${claim.reviewMode === "finder" && !claim.dispute ? "the finder" : "an administrator"} will confirm the return.`
      : status === "rejected" ? `Your claim was rejected. Reason: ${reason}` : "Please update your ownership proof in My Claims and submit it for review.";
    recordEvent(tx, claimId, claim.claimantId, claim.foundItemId, matchId, adminId, type, title, message, verification);
  });
  return { success: true };
});

export const confirmItemReturn = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("permission-denied", "Sign in to confirm returns.");
  const data = request.data ?? {};
  const claimId = id(data.claimId, "Claim");
  const adminId = request.auth.uid;
  const currentAdmin = await currentAdministrator(adminId, request.auth.token.admin);
  const db = getFirestore();
  await db.runTransaction(async (tx) => {
    const ref = db.collection("claims").doc(claimId);
    const snap = await tx.get(ref);
    const claim = snap.data();
    if (claim) authorizeReviewer(claim, adminId, await administratorAccess(tx, adminId, currentAdmin));
    if (!claim || claim.status !== "approved") throw new HttpsError("failed-precondition", "Only approved claims can be returned.");
    if (claim.claimantId === adminId) throw new HttpsError("permission-denied", "Another administrator must confirm your return.");
    const legacy = !claim.matchId;
    if (legacy) {
      const relatedClaims = await tx.get(db.collection("claims").where("foundItemId", "==", claim.foundItemId));
      if (relatedClaims.docs.some((other) => other.id !== claimId && other.get("status") === "approved")) {
        throw new HttpsError("failed-precondition", "This older item has conflicting approved claims. Resolve its records before confirming return.");
      }
    }
    const matchId = id(claim.matchId ?? data.matchId, "Match for this claim");
    const matchRef = db.collection("matches").doc(matchId);
    const match = await tx.get(matchRef);
    if (!match.exists || match.get("foundItemId") !== claim.foundItemId) throw new HttpsError("failed-precondition", "The match does not belong to this claim.");
    const lostRef = db.collection("lostItems").doc(match.get("lostItemId"));
    const foundRef = db.collection("foundItems").doc(claim.foundItemId);
    const lost = await tx.get(lostRef);
    const found = await tx.get(foundRef);
    if (!lost.exists || !found.exists || lost.get("ownerId") !== claim.claimantId || found.get("finderId") === claim.claimantId) throw new HttpsError("failed-precondition", "The reports do not belong to this claim.");
    if (!legacy && match.get("status") === "resolved" && lost.get("status") === "returned" && found.get("status") === "returned") return;
    const valid = legacy
      ? eligible(lost.get("status")) && eligible(found.get("status")) && match.get("status") === "pending"
      : lost.get("status") === "claimed" && found.get("status") === "claimed" && match.get("status") === "verified";
    if (!valid) throw new HttpsError("failed-precondition", "The items are not available for this return.");
    // Merge also closes older approvals without a conversation; no private content is added.
    tx.set(db.doc(`conversations/${claimId}`), { closed: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.update(lostRef, { status: "returned", updatedAt: FieldValue.serverTimestamp() });
    tx.update(foundRef, { status: "returned", updatedAt: FieldValue.serverTimestamp() });
    tx.update(matchRef, { status: "resolved", updatedAt: FieldValue.serverTimestamp() });
    tx.update(ref, { matchId, returnedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    recordEvent(tx, claimId, claim.claimantId, claim.foundItemId, matchId, adminId,
      "ITEM_RETURNED", "Item returned", `${claim.reviewMode === "finder" && !claim.dispute ? "The finder" : "An administrator"} confirmed that your item was returned.`);
  });
  return { success: true };
});

/** Either participant can explicitly transfer a direct claim to admin review. */
export const reportClaimDispute = onCall(async request => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const claimId = id(request.data?.claimId, "Claim");
  const reason = text(request.data?.reason, "Dispute reason", 2000);
  if (reason.length < 20) throw new HttpsError("invalid-argument", "Explain the dispute in at least 20 characters.");
  const uid = request.auth.uid, db = getFirestore();
  await db.runTransaction(async tx => {
    const ref = db.doc(`claims/${claimId}`), claim = (await tx.get(ref)).data();
    if (!claim || ![claim.claimantId, claim.finderId].includes(uid)) throw new HttpsError("permission-denied", "Only the claim participants can report a dispute.");
    if (claim.reviewMode !== "finder") throw new HttpsError("failed-precondition", "This claim already uses administrator review.");
    if (claim.dispute) return;
    const found = await tx.get(db.doc(`foundItems/${claim.foundItemId}`));
    if (!found.exists || found.get("status") === "returned" || found.get("status") === "archived") throw new HttpsError("failed-precondition", "This handover is closed.");
    // Escalation revokes an uncompleted approval atomically. Never leave an
    // approved claim holding the reports while the administrator cannot review it.
    if (claim.status === "approved") {
      const matchRef = db.doc(`matches/${id(claim.matchId, "Approved claim match")}`);
      const match = await tx.get(matchRef);
      if (!match.exists || match.get("foundItemId") !== claim.foundItemId) {
        throw new HttpsError("failed-precondition", "The approved claim has an invalid matching pair.");
      }
      const lostRef = db.doc(`lostItems/${id(match.get("lostItemId"), "Lost item")}`);
      const lost = await tx.get(lostRef);
      const competing = await tx.get(db.collection("claims").where("foundItemId", "==", claim.foundItemId));
      if (!lost.exists || lost.get("ownerId") !== claim.claimantId ||
          lost.get("status") !== "claimed" || found.get("status") !== "claimed" ||
          match.get("status") !== "verified" ||
          competing.docs.some(other => other.id !== claimId && other.get("status") === "approved")) {
        throw new HttpsError("failed-precondition", "The reservation is inconsistent; it cannot be released automatically.");
      }
      tx.update(lostRef, { status: "active", updatedAt: FieldValue.serverTimestamp() });
      tx.update(found.ref, { status: "active", updatedAt: FieldValue.serverTimestamp() });
      tx.update(matchRef, { status: "pending", updatedAt: FieldValue.serverTimestamp() });
      tx.set(db.doc(`conversations/${claimId}`), { closed: true, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    tx.update(ref, { dispute: { reason, reportedBy: uid, reportedAt: FieldValue.serverTimestamp() },
      status: "pending", reviewedBy: null, reviewedAt: null, rejectionReason: null,
      updatedAt: FieldValue.serverTimestamp() });
    recordEvent(tx, claimId, claim.claimantId, claim.foundItemId, claim.matchId, uid,
      "CLAIM_DISPUTED", "Administrator help requested", "A participant reported a dispute. Any uncompleted approval was reopened and its reservation released. An administrator will now review the evidence before a return can be confirmed.");
  });
  return { success: true };
});
