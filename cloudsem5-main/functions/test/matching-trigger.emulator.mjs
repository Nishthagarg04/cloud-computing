import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { initializeApp as initializeAdmin } from "firebase-admin/app";
import { reconcileMatch } from "../lib/matchingTriggers.js";

const projectId = process.env.GCLOUD_PROJECT;
if (!projectId || !process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("Run this test through Firebase Emulator Suite.");
}

const suffix = randomUUID();
initializeAdmin({ projectId });

const environment = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: "127.0.0.1",
    port: Number(process.env.FIRESTORE_EMULATOR_HOST.split(":")[1]),
    rules: await readFile(new URL("../../firestore.rules", import.meta.url), "utf8"),
  },
});

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

async function runTestCase(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failedTests++;
    console.error(`  ✕ ${name}: ${error.message}`);
    throw error;
  }
}

async function waitForMatchDoc(matchId, maxWaitMs = 15000) {
  const startTime = Date.now();
  while (Date.now() - startTime < maxWaitMs) {
    let snapshot = null;
    await environment.withSecurityRulesDisabled(async (adminContext) => {
      snapshot = await getDoc(doc(adminContext.firestore(), `matches/${matchId}`));
    });
    if (snapshot && snapshot.exists()) {
      return snapshot;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
}

const studentUid = `student-${suffix}`;
const finderUid = `finder-${suffix}`;
const finderDb = environment.authenticatedContext(finderUid).firestore();
const studentDb = environment.authenticatedContext(studentUid).firestore();

console.log("\n--- STARTING AUTOMATED MATCHING TRIGGER INTEGRATION TESTS ---");

try {
  // TEST 1 — Lost Item Creation Generates Match
  await runTestCase("TEST 1: Lost Item Creation Generates Match", async () => {
    const foundId = `found-1-${suffix}`;
    const lostId = `lost-1-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Blue Hydro Flask",
      category: "Accessories",
      description: "Blue water bottle",
      color: "Blue",
      brand: "Hydro Flask",
      dateFound: "2026-08-20",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["blue", "bottle"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Blue Hydro Flask",
      category: "Accessories",
      description: "Lost blue bottle",
      color: "Blue",
      brand: "Hydro Flask",
      dateLost: "2026-08-19",
      locationLost: "Library",
      imageUrl: null,
      keywords: ["blue", "bottle"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null, "Match document should be created");
    const data = matchSnap.data();
    assert.equal(data.id, matchId);
    assert.equal(data.lostItemId, lostId);
    assert.equal(data.foundItemId, foundId);
    assert.equal(data.status, "pending");
    assert.ok(data.score >= 50);
    assert.ok(data.matchingFactors !== undefined);
    assert.ok(data.createdAt !== undefined);
    assert.ok(data.updatedAt !== undefined);
  });

  // TEST 2 — Found Item Creation Generates Match
  await runTestCase("TEST 2: Found Item Creation Generates Match", async () => {
    const lostId = `lost-2-${suffix}`;
    const foundId = `found-2-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "MacBook Charger",
      category: "Electronics",
      description: "White USB-C charger",
      color: "White",
      brand: "Apple",
      dateLost: "2026-08-21",
      locationLost: "Cafeteria",
      imageUrl: null,
      keywords: ["charger", "macbook"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "MacBook Charger",
      category: "Electronics",
      description: "Found white charger",
      color: "White",
      brand: "Apple",
      dateFound: "2026-08-22",
      locationFound: "Cafeteria",
      imageUrl: null,
      keywords: ["charger", "macbook"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null, "Match document should be created");
    const data = matchSnap.data();
    assert.equal(data.id, matchId);
    assert.equal(data.lostItemId, lostId);
    assert.equal(data.foundItemId, foundId);
    assert.equal(data.status, "pending");
    assert.equal(data.score, 100);
  });

  // TEST 3 — Score Below Threshold Creates No Match
  await runTestCase("TEST 3: Score Below Threshold Creates No Match (< 50)", async () => {
    const foundId = `found-3-${suffix}`;
    const lostId = `lost-3-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Red Jacket",
      category: "Clothing",
      description: "Red denim jacket",
      color: "Red",
      brand: "Levi's",
      dateFound: "2026-08-23",
      locationFound: "Gym",
      imageUrl: null,
      keywords: ["red", "jacket"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Black Headphones",
      category: "Electronics",
      description: "Sony headphones",
      color: "Black",
      brand: "Sony",
      dateLost: "2026-08-23",
      locationLost: "Library",
      imageUrl: null,
      keywords: ["headphones", "black"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const matchSnap = await waitForMatchDoc(matchId, 1500);
    assert.equal(matchSnap, null, "Match document should NOT be created when score < 50");
  });

  // TEST 4 — Score Exactly Equal to 50 Creates Match
  await runTestCase("TEST 4: Conflicting categories do not match", async () => {
    const lostId = `lost-4-${suffix}`;
    const foundId = `found-4-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Item 4",
      category: "Clothing", // Category: 0
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateLost: "2026-08-24",
      locationLost: "Cafeteria", // Location: 0
      imageUrl: null,
      keywords: ["keychain", "metal"], // Keywords: 50
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Item 4",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateFound: "2026-08-24",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["keychain", "metal"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    assert.equal(await waitForMatchDoc(matchId, 1200), null);

  });

  // TEST 5 — Score Above 50 Creates Match
  await runTestCase("TEST 5: Score Above 50 Creates Match", async () => {
    const lostId = `lost-5-${suffix}`;
    const foundId = `found-5-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Item 5",
      category: "Electronics", // Category: 30
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateLost: "2026-08-25",
      locationLost: "Library", // Location: 20
      imageUrl: null,
      keywords: ["blue", "bottle"], // Keywords: 1 of 2 common = 25
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Item 5",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateFound: "2026-08-25",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["blue", "phone"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null, "Match document should be created for score 75");
    const data = matchSnap.data();
    assert.equal(data.score, 88);
    assert.equal(data.status, "pending");
  });

  // TEST 6 — Matching Factors Are Stored Correctly
  await runTestCase("TEST 6: Matching Factors Are Stored Correctly", async () => {
    const lostId = `lost-6-${suffix}`;
    const foundId = `found-6-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Item 6",
      category: "Electronics", // Category: 30
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateLost: "2026-08-26",
      locationLost: "Cafeteria", // Location: 0
      imageUrl: null,
      keywords: ["blue", "bottle"], // Keywords: 25
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Item 6",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateFound: "2026-08-26",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["blue", "keychain"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null, "Match document should be created");
    const data = matchSnap.data();
    assert.deepEqual(data.matchingFactors, {
      category: 30,
      keywords: 38,
      location: 0,
    });
  });

  // TEST 7 — Inactive Created Item Is Ignored
  await runTestCase("TEST 7: Inactive Created Item Is Ignored", async () => {
    const foundId = `found-7-${suffix}`;
    const lostId = `lost-7-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Item 7",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateFound: "2026-08-27",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["wallet"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await environment.withSecurityRulesDisabled(async (adminContext) => {
      await setDoc(doc(adminContext.firestore(), `lostItems/${lostId}`), {
        id: lostId,
        ownerId: studentUid,
        itemName: "Item 7",
        category: "Electronics",
        description: "Desc",
        color: "Blue",
        brand: "Brand",
        dateLost: "2026-08-27",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["wallet"],
        status: "archived", // Inactive status
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    const matchSnap = await waitForMatchDoc(matchId, 1500);
    assert.equal(matchSnap, null, "Match document should NOT be created for inactive items");
  });

  // TEST 8 — Duplicate Prevention
  await runTestCase("TEST 8: Duplicate Prevention", async () => {
    const lostId = `lost-8-${suffix}`;
    const foundId = `found-8-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Item 8",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateLost: "2026-08-28",
      locationLost: "Library",
      imageUrl: null,
      keywords: ["notebook"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Item 8",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateFound: "2026-08-28",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["notebook"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null, "Match document should exist");
    const initialData = matchSnap.data();
    assert.equal(initialData.status, "pending");

    // Attempting update on existing lostItem
    await updateDoc(doc(studentDb, `lostItems/${lostId}`), {
      itemName: "Item 8 Updated",
      updatedAt: serverTimestamp(),
    });

    await new Promise((res) => setTimeout(res, 500));
    const recheckedSnap = await waitForMatchDoc(matchId);
    assert.ok(recheckedSnap !== null);
    assert.equal(recheckedSnap.data().id, matchId);
    assert.equal(recheckedSnap.data().status, "pending");
  });

  // TEST 9 — Existing Terminal Match Is Protected
  await runTestCase("TEST 9: Existing Terminal Match Is Protected", async () => {
    const lostId = `lost-9-${suffix}`;
    const foundId = `found-9-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;

    // Pre-create resolved match doc directly
    await environment.withSecurityRulesDisabled(async (adminContext) => {
      await setDoc(doc(adminContext.firestore(), `matches/${matchId}`), {
        id: matchId,
        lostItemId: lostId,
        foundItemId: foundId,
        score: 100,
        matchingFactors: { category: 30, keywords: 50, location: 20 },
        status: "resolved",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    // Create active Lost Item
    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Item 9",
      category: "Electronics",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateLost: "2026-08-29",
      locationLost: "Library",
      imageUrl: null,
      keywords: ["pen"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await new Promise((res) => setTimeout(res, 800));
    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null);
    assert.equal(matchSnap.data().status, "resolved", "Existing resolved match status must be preserved");
  });
  await runTestCase("TEST 10: Edits rescore, invalidate and restore the same match; archive invalidates it", async () => {
    const lostId = `edit-lost-${suffix}`;
    const foundId = `edit-found-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;
    const common = { itemName: "Edit test", category: suffix, description: "Details", color: "Blue", brand: "Test",
      imageUrl: null, keywords: [suffix], status: "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await setDoc(doc(studentDb, `lostItems/${lostId}`), { ...common, id: lostId, ownerId: studentUid, dateLost: "2026-12-01", locationLost: "Library" });
    await setDoc(doc(finderDb, `foundItems/${foundId}`), { ...common, id: foundId, finderId: finderUid, dateFound: "2026-12-01", locationFound: "Library" });
    async function expectMatch(status, score) {
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline) {
        let data;
        await environment.withSecurityRulesDisabled(async (context) => {
          data = (await context.firestore().doc(`matches/${matchId}`).get()).data();
        });
        if (data?.status === status && data?.score === score) return data;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      assert.fail(`Expected ${status} match with score ${score}`);
    }
    const original = await expectMatch("pending", 100);
    await updateDoc(doc(studentDb, `lostItems/${lostId}`), { locationLost: "Canteen", updatedAt: serverTimestamp() });
    await expectMatch("pending", 80);
    await updateDoc(doc(finderDb, `foundItems/${foundId}`), { itemName: "Unrelated", keywords: ["different"], updatedAt: serverTimestamp() });
    await expectMatch("rejected", 0);
    await updateDoc(doc(finderDb, `foundItems/${foundId}`), { itemName: "Edit test", keywords: [suffix], updatedAt: serverTimestamp() });
    const restored = await expectMatch("pending", 80);
    assert.equal(restored.createdAt.toMillis(), original.createdAt.toMillis());
    await updateDoc(doc(studentDb, `lostItems/${lostId}`), { status: "archived", updatedAt: serverTimestamp() });
    await expectMatch("rejected", 80);
  });

  await runTestCase("TEST 11: Editing creates a new qualifying pair and archiving the found report closes it", async () => {
    const lostId = `new-edit-lost-${suffix}`;
    const foundId = `new-edit-found-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;
    const common = { itemName: "New match test", category: suffix, description: "Details", color: "Blue", brand: "Test",
      imageUrl: null, keywords: [], status: "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await setDoc(doc(studentDb, `lostItems/${lostId}`), { ...common, id: lostId, ownerId: studentUid, dateLost: "2026-12-01", locationLost: "Library" });
    await setDoc(doc(finderDb, `foundItems/${foundId}`), { ...common, itemName: "Unrelated object", id: foundId, finderId: finderUid, dateFound: "2026-12-01", locationFound: "Canteen" });
    assert.equal(await waitForMatchDoc(matchId, 1000), null);
    await updateDoc(doc(finderDb, `foundItems/${foundId}`), { itemName: "New match test", locationFound: "Library", updatedAt: serverTimestamp() });
    const created = await waitForMatchDoc(matchId);
    assert.equal(created?.data().score, 100);
    await updateDoc(doc(finderDb, `foundItems/${foundId}`), { status: "archived", updatedAt: serverTimestamp() });
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      const snap = await getDoc(doc(studentDb, `matches/${matchId}`));
      if (snap.data().status === "rejected") return;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    assert.fail("Found archive did not reject pending match");
  });
  await runTestCase("TEST 12: Replayed work uses current reports and preserves verified/resolved history", async () => {
    const lostId = `replay-lost-${suffix}`;
    const foundId = `replay-found-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;
    await environment.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await db.doc(`lostItems/${lostId}`).set({ ownerId: studentUid, category: suffix, locationLost: "Library", keywords: [], status: "archived" });
      await db.doc(`foundItems/${foundId}`).set({ finderId: finderUid, category: suffix, locationFound: "Library", keywords: [], status: "active" });
    });
    await reconcileMatch(lostId, foundId);
    await environment.withSecurityRulesDisabled(async (context) => {
      assert.equal((await context.firestore().doc(`matches/${matchId}`).get()).exists, false);
    });
    for (const status of ["verified", "resolved"]) {
      const timestamp = new Date(1000);
      await environment.withSecurityRulesDisabled(async (context) => {
        await context.firestore().doc(`matches/${matchId}`).set({ id: matchId, lostItemId: lostId, foundItemId: foundId,
          status, score: 100, createdAt: timestamp, updatedAt: timestamp, matchingFactors: { category: 30, keywords: 50, location: 20 } });
      });
      await reconcileMatch(lostId, foundId);
      const match = (await getDoc(doc(studentDb, `matches/${matchId}`))).data();
      assert.equal(match.status, status);
      assert.equal(match.score, 100);
      assert.equal(match.updatedAt.toMillis(), 1000);
    }
  });
  await runTestCase("TEST 13: Self matches are not created and stale pending self matches are rejected", async () => {
    const lostId = `self-lost-${suffix}`, foundId = `self-found-${suffix}`, matchId = `match_${lostId}_${foundId}`;
    await environment.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const common = { category: "Accessories", itemName: "Rubees watch", brand: "Rubees", color: "black", keywords: ["watch"], status: "active" };
      await db.doc(`lostItems/${lostId}`).set({ ...common, ownerId: studentUid, locationLost: "Library" });
      await db.doc(`foundItems/${foundId}`).set({ ...common, finderId: studentUid, locationFound: "Library" });
    });
    await reconcileMatch(lostId, foundId);
    assert.equal(await waitForMatchDoc(matchId, 1200), null);
    await environment.withSecurityRulesDisabled(async context => {
      await context.firestore().doc(`matches/${matchId}`).set({ lostItemId: lostId, foundItemId: foundId, status: "pending", score: 100 });
    });
    await reconcileMatch(lostId, foundId);
    const snap = await getDoc(doc(studentDb, `matches/${matchId}`));
    assert.equal(snap.data().status, "rejected"); assert.equal(snap.data().score, 0);
  });
  await runTestCase("TEST 14: Same image sha256 across distinct imageUrls sets imageMatch='same' and adds +20 score", async () => {
    const lostId = `img-lost-${suffix}`;
    const foundId = `img-found-${suffix}`;
    const matchId = `match_${lostId}_${foundId}`;
    const assetA = randomUUID();
    const assetB = randomUUID();
    const sharedHash = "deadbeef".repeat(8);
    await environment.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await db.doc(`imageAssets/${assetA}`).set({ sha256: sharedHash });
      await db.doc(`imageAssets/${assetB}`).set({ sha256: sharedHash });
    });
    await setDoc(doc(finderDb, `foundItems/${foundId}`), {
      id: foundId,
      finderId: finderUid,
      itemName: "Unlabeled Item",
      category: "Electronics",
      description: "Found in hall",
      color: "Black",
      brand: "",
      dateFound: "2026-08-26",
      locationFound: "North Hall",
      imageUrl: `https://res.cloudinary.com/demo/image/upload/v1/college-reports/${assetB}.jpg`,
      keywords: ["gamma", "delta"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(studentDb, `lostItems/${lostId}`), {
      id: lostId,
      ownerId: studentUid,
      itemName: "Lost Device",
      category: "Electronics",
      description: "Lost on campus",
      color: "Silver",
      brand: "",
      dateLost: "2026-08-26",
      locationLost: "South Wing",
      imageUrl: `https://res.cloudinary.com/demo/image/upload/v1/college-reports/${assetA}.jpg`,
      keywords: ["alpha", "beta"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const matchSnap = await waitForMatchDoc(matchId);
    assert.ok(matchSnap !== null, "Match document should be created when same image sha256 + category reaches 50");
    const data = matchSnap.data();
    assert.equal(data.imageMatch, "same");
    assert.equal(data.score, 50);
  });
} finally {
  console.log(`\n--- TRIGGER INTEGRATION RESULTS: ${passedTests}/${totalTests} PASSED ---`);
  await environment.cleanup();
}
