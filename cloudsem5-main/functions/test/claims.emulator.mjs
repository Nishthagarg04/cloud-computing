import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp as initializeAdmin } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from "firebase/auth";
import { getFunctions, connectFunctionsEmulator, httpsCallable } from "firebase/functions";

const projectId = process.env.GCLOUD_PROJECT;
if (!projectId?.startsWith("demo-") || !process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error("Use a disposable demo project with Auth, Firestore and Functions emulators.");
}
const adminApp = initializeAdmin({ projectId });
const db = getAdminFirestore(adminApp);
const apps = [];
let checks = 0;
async function user(admin = false) {
  const app = initializeApp({ projectId, apiKey: "demo-key", appId: randomUUID() }, randomUUID());
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const functions = getFunctions(app);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  const { user } = await createUserWithEmailAndPassword(auth, `${randomUUID()}@example.test`, randomUUID());
  if (admin) {
    await getAdminAuth(adminApp).setCustomUserClaims(user.uid, { admin: true });
    await user.getIdToken(true);
  }
  return { uid: user.uid, call: (name, data) => httpsCallable(functions, name)(name === "reviewItemClaim" && data.status === "approved" ? { verification: { identityChecked: true, ownershipChecked: true, note: "Checked college identity and receipt serial against the physical item." }, ...data } : data) };
}
async function pair(owner, foundItemId = randomUUID(), lostItemId = randomUUID()) {
  const matchId = randomUUID();
  await db.doc(`lostItems/${lostItemId}`).set({ id: lostItemId, ownerId: owner.uid, category: "Accessories", itemName: "Rubees watch", brand: "Rubees", color: "black", keywords: ["watch"], status: "active" });
  if (!(await db.doc(`foundItems/${foundItemId}`).get()).exists) {
    await db.doc(`foundItems/${foundItemId}`).set({ id: foundItemId, finderId: "finder", category: "Accessories", itemName: "Rubees watch", brand: "Rubees", color: "black", keywords: ["watch"], status: "active" });
  }
  await db.doc(`matches/${matchId}`).set({ id: matchId, foundItemId, lostItemId, status: "pending" });
  return { foundItemId, lostItemId, matchId, proofText: "Unique identifying details", proofImageUrls: [] };
}
async function rejected(promise, code) {
  await assert.rejects(promise, (error) => error.code === `functions/${code}`);
  checks++;
}
async function state(path, status) {
  assert.equal((await db.doc(path).get()).get("status"), status);
  checks++;
}
try {
  const owner = await user();
  const other = await user();
  const admin = await user(true);
  const anonymousApp = initializeApp({ projectId, apiKey: "demo-key", appId: randomUUID() }, randomUUID());
  apps.push(anonymousApp);
  const anonymousFunctions = getFunctions(anonymousApp);
  connectFunctionsEmulator(anonymousFunctions, "127.0.0.1", 5001);
  await rejected(httpsCallable(anonymousFunctions, "submitClaim")({}), "unauthenticated");
  await rejected(httpsCallable(anonymousFunctions, "reviewItemClaim")({}), "permission-denied");
  await rejected(httpsCallable(anonymousFunctions, "confirmItemReturn")({}), "permission-denied");
  const p = await pair(owner);
  await rejected(other.call("submitClaim", p), "failed-precondition");
  await rejected(owner.call("submitClaim", { ...p, proofText: "  " }), "invalid-argument");
  await rejected(owner.call("submitClaim", { ...p, matchId: "missing" }), "failed-precondition");
  await rejected(owner.call("submitClaim", { ...p, foundItemId: "bad/id" }), "invalid-argument");
  await rejected(owner.call("submitClaim", { ...p, proofImageUrls: [42] }), "invalid-argument");
  const submitted = await Promise.allSettled([owner.call("submitClaim", p), owner.call("submitClaim", p)]);
  assert.equal(submitted.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(submitted.find((r) => r.status === "rejected").reason.code, "functions/already-exists");
  checks += 2;
  const claimId = submitted.find((r) => r.status === "fulfilled").value.data.claimId;
  const review = { claimId, status: "approved" };
  await rejected(admin.call("reviewItemClaim", { ...review, verification: null }), "invalid-argument");
  await rejected(admin.call("reviewItemClaim", { ...review, verification: { identityChecked: true, ownershipChecked: false, note: "Only looked at the public description" } }), "invalid-argument");
  const self = await pair(owner);
  await db.doc(`foundItems/${self.foundItemId}`).update({ finderId: owner.uid });
  await rejected(owner.call("submitClaim", self), "failed-precondition");
  const adminPair = await pair(admin);
  const adminClaim = (await admin.call("submitClaim", adminPair)).data.claimId;
  await rejected(admin.call("reviewItemClaim", { claimId: adminClaim, status: "approved" }), "permission-denied");

  await rejected(owner.call("reviewItemClaim", review), "permission-denied");
  await rejected(owner.call("confirmItemReturn", { claimId }), "permission-denied");
  await rejected(admin.call("confirmItemReturn", { claimId }), "failed-precondition");
  await rejected(admin.call("reviewItemClaim", { claimId, status: "rejected", rejectionReason: " " }), "invalid-argument");
  await admin.call("reviewItemClaim", { claimId, status: "more_proof_required" });
  await state(`claims/${claimId}`, "more_proof_required");
  // Resubmission permissions are exercised independently in the rules suite.
  await db.doc(`claims/${claimId}`).update({ status: "pending", proofText: "New details", reviewedAt: null, reviewedBy: null });
  const competing = await pair(other, p.foundItemId);
  const otherClaim = (await other.call("submitClaim", competing)).data.claimId;
  const approvals = await Promise.allSettled([
    admin.call("reviewItemClaim", review), admin.call("reviewItemClaim", { claimId: otherClaim, status: "approved" }),
  ]);
  assert.equal(approvals.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(approvals.find((r) => r.status === "rejected").reason.code, "functions/failed-precondition");
  checks += 2;
  const verificationLogs = await db.collection("adminLogs").where("action", "==", "CLAIM_APPROVED").get();
  assert.ok(verificationLogs.docs.some(doc => doc.get("details.verification.ownershipChecked") === true)); checks++;
  const firstWon = approvals[0].status === "fulfilled";
  const winner = firstWon ? claimId : otherClaim;
  const winningPair = firstWon ? p : competing;
  const loser = firstWon ? otherClaim : claimId;
  await state(`foundItems/${p.foundItemId}`, "claimed");
  await state(`lostItems/${winningPair.lostItemId}`, "claimed");
  await state(`matches/${winningPair.matchId}`, "verified");
  await state(`claims/${loser}`, "pending");
  await rejected(admin.call("reviewItemClaim", { claimId: winner, status: "approved" }), "failed-precondition");
  await admin.call("reviewItemClaim", { claimId: loser, status: "rejected", rejectionReason: "Another claim was verified" });
  await Promise.all([admin.call("confirmItemReturn", { claimId: winner }), admin.call("confirmItemReturn", { claimId: winner })]);
  await state(`foundItems/${p.foundItemId}`, "returned");
  await state(`lostItems/${winningPair.lostItemId}`, "returned");
  await state(`matches/${winningPair.matchId}`, "resolved");
  const notifications = await db.collection("notifications").where("relatedClaimId", "==", winner).get();
  assert.equal(notifications.docs.filter((doc) => doc.get("type") === "ITEM_RETURNED").length, 1);
  const logs = await db.collection("adminLogs").where("targetId", "==", winner).get();
  assert.equal(logs.docs.filter((doc) => doc.get("action") === "ITEM_RETURNED").length, 1);
  checks += 2;
  // Two different found reports must not reserve the same lost report.
  const x = await pair(owner);
  const y = await pair(owner, randomUUID(), x.lostItemId);
  const cx = (await owner.call("submitClaim", x)).data.claimId;
  const cy = (await owner.call("submitClaim", y)).data.claimId;
  const sameLost = await Promise.allSettled([cx, cy].map((claimId) => admin.call("reviewItemClaim", { claimId, status: "approved" })));
  assert.equal(sameLost.filter((r) => r.status === "fulfilled").length, 1);
  checks++;
  // Legacy random-ID claims block duplicates and can be explicitly linked.
  const old = await pair(owner);
  const oldId = randomUUID();
  await db.doc(`claims/${oldId}`).set({ id: oldId, claimantId: owner.uid, foundItemId: old.foundItemId, status: "pending", proofText: "Old proof" });
  await rejected(owner.call("submitClaim", old), "already-exists");
  await rejected(admin.call("reviewItemClaim", { claimId: oldId, status: "approved" }), "invalid-argument");
  await rejected(admin.call("reviewItemClaim", { claimId: oldId, status: "approved", matchId: p.matchId }), "failed-precondition");
  await admin.call("reviewItemClaim", { claimId: oldId, status: "approved", matchId: old.matchId });
  assert.equal((await db.doc(`claims/${oldId}`).get()).get("matchId"), old.matchId);
  checks++;
  const oldApproved = await pair(owner);
  const oldApprovedId = randomUUID();
  await db.doc(`claims/${oldApprovedId}`).set({ id: oldApprovedId, claimantId: owner.uid, foundItemId: oldApproved.foundItemId, status: "approved" });
  await admin.call("confirmItemReturn", { claimId: oldApprovedId, matchId: oldApproved.matchId });
  await state(`matches/${oldApproved.matchId}`, "resolved");
  const closed = await pair(owner);
  await db.doc(`foundItems/${closed.foundItemId}`).update({ status: "archived" });
  await rejected(owner.call("submitClaim", closed), "failed-precondition");
  const archivedAfterClaim = await pair(owner);
  const archivedClaim = (await owner.call("submitClaim", archivedAfterClaim)).data.claimId;
  await db.doc(`foundItems/${archivedAfterClaim.foundItemId}`).update({ status: "archived" });
  await rejected(admin.call("reviewItemClaim", { claimId: archivedClaim, status: "approved" }), "failed-precondition");
  await state(`claims/${archivedClaim}`, "pending");
  await state(`lostItems/${archivedAfterClaim.lostItemId}`, "active");
  await state(`matches/${archivedAfterClaim.matchId}`, "pending");
  const conflicting = await pair(owner);
  const pendingConflict = (await owner.call("submitClaim", conflicting)).data.claimId;
  const approvedConflict = randomUUID();
  await db.doc(`claims/${approvedConflict}`).set({ id: approvedConflict, claimantId: other.uid, foundItemId: conflicting.foundItemId, status: "approved" });
  await rejected(admin.call("reviewItemClaim", { claimId: pendingConflict, status: "approved" }), "failed-precondition");
  await db.doc(`claims/${pendingConflict}`).update({ status: "approved", matchId: null });
  await rejected(admin.call("confirmItemReturn", { claimId: pendingConflict, matchId: conflicting.matchId }), "failed-precondition");
  const edited = await pair(owner);
  const editedClaim = (await owner.call("submitClaim", edited)).data.claimId;
  await db.doc(`lostItems/${edited.lostItemId}`).update({ category: "changed", locationLost: "elsewhere" });
  // Force stale pending match data: approval must still score current reports.
  await db.doc(`matches/${edited.matchId}`).update({ status: "pending", score: 100 });
  await rejected(admin.call("reviewItemClaim", { claimId: editedClaim, status: "approved" }), "failed-precondition");
  await state(`claims/${editedClaim}`, "pending");
  const editedBeforeSubmission = await pair(owner);
  await db.doc(`foundItems/${editedBeforeSubmission.foundItemId}`).update({ category: "changed", locationFound: "elsewhere" });
  await db.doc(`matches/${editedBeforeSubmission.matchId}`).update({ status: "pending", score: 100 });
  await rejected(owner.call("submitClaim", editedBeforeSubmission), "failed-precondition");
  console.log(`Claim lifecycle: ${checks} assertions passed (including concurrent submission, approval and return).`);
} finally {
  await Promise.all(apps.map(deleteApp));
}
