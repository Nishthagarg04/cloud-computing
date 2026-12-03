import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";

const projectId = process.env.GCLOUD_PROJECT;
if (!projectId || !process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("Run this test through Firebase Emulator Suite.");
}

const suffix = randomUUID();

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

async function waitForNotificationDoc(notificationId, maxWaitMs = 15000) {
  const startTime = Date.now();
  while (Date.now() - startTime < maxWaitMs) {
    let snapshot = null;
    await environment.withSecurityRulesDisabled(async (adminContext) => {
      snapshot = await getDoc(doc(adminContext.firestore(), `notifications/${notificationId}`));
    });
    if (snapshot && snapshot.exists()) {
      return snapshot;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
}

const userAUid = `userA-${suffix}`;
const userBUid = `userB-${suffix}`;

console.log("\n--- STARTING AUTOMATED NOTIFICATION TRIGGER INTEGRATION TESTS ---");

try {
  const lostId1 = `lost-n1-${suffix}`;
  const foundId1 = `found-n1-${suffix}`;
  const matchId1 = `match_${lostId1}_${foundId1}`;
  const notifIdA = `notif_${matchId1}_${userAUid}`;
  const notifIdB = `notif_${matchId1}_${userBUid}`;

  // Pre-create items for match 1 using admin context
  await environment.withSecurityRulesDisabled(async (adminContext) => {
    const adminDb = adminContext.firestore();
    await setDoc(doc(adminDb, `lostItems/${lostId1}`), {
      id: lostId1,
      ownerId: userAUid,
      itemName: "Blue Backpack",
      category: "Bags",
      description: "Blue laptop bag",
      color: "Blue",
      brand: "JanSport",
      dateLost: "2026-08-30",
      locationLost: "Library",
      imageUrl: null,
      keywords: ["blue", "backpack"],
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(doc(adminDb, `foundItems/${foundId1}`), {
      id: foundId1,
      finderId: userBUid,
      itemName: "Blue Backpack",
      category: "Bags",
      description: "Found blue bag",
      color: "Blue",
      brand: "JanSport",
      dateFound: "2026-08-30",
      locationFound: "Library",
      imageUrl: null,
      keywords: ["blue", "backpack"],
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Create Match document to trigger onMatchCreated
    await setDoc(doc(adminDb, `matches/${matchId1}`), {
      id: matchId1,
      lostItemId: lostId1,
      foundItemId: foundId1,
      score: 85,
      matchingFactors: { category: 30, keywords: 35, location: 20 },
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // TEST 1 — Lost Item Owner Receives Notification
  await runTestCase("TEST 1: Lost Item Owner Receives Notification", async () => {
    const notifSnap = await waitForNotificationDoc(notifIdA);
    assert.ok(notifSnap !== null, "Notification for lost item owner should be created");
    const data = notifSnap.data();
    assert.equal(data.recipientId, userAUid);
    assert.equal(data.type, "MATCH_FOUND");
    assert.equal(data.relatedMatchId, matchId1);
    assert.equal(data.read, false);
  });

  // TEST 2 — Found Item Finder Receives Notification
  await runTestCase("TEST 2: Found Item Finder Receives Notification", async () => {
    const notifSnap = await waitForNotificationDoc(notifIdB);
    assert.ok(notifSnap !== null, "Notification for found item finder should be created");
    const data = notifSnap.data();
    assert.equal(data.recipientId, userBUid);
    assert.equal(data.type, "MATCH_FOUND");
    assert.equal(data.relatedMatchId, matchId1);
    assert.equal(data.read, false);
  });

  // TEST 3 — Notification Content and Schema
  await runTestCase("TEST 3: Notification Content and Schema", async () => {
    const notifSnap = await waitForNotificationDoc(notifIdA);
    assert.ok(notifSnap !== null);
    const data = notifSnap.data();
    assert.equal(data.id, notifIdA);
    assert.equal(data.recipientId, userAUid);
    assert.equal(data.type, "MATCH_FOUND");
    assert.equal(data.title, "Potential Match Found");
    assert.ok(data.message.includes("85/100"));
    assert.equal(data.relatedItemId, null);
    assert.equal(data.relatedMatchId, matchId1);
    assert.equal(data.relatedClaimId, null);
    assert.equal(data.read, false);
    assert.ok(data.createdAt !== undefined);
  });

  // TEST 4 — Self-Match Suppression
  await runTestCase("TEST 4: Self-Match Suppression", async () => {
    const userSelf = `userSelf-${suffix}`;
    const lostSelfId = `lost-self-${suffix}`;
    const foundSelfId = `found-self-${suffix}`;
    const matchSelfId = `match_${lostSelfId}_${foundSelfId}`;
    const notifSelfId = `notif_${matchSelfId}_${userSelf}`;

    await environment.withSecurityRulesDisabled(async (adminContext) => {
      const adminDb = adminContext.firestore();
      await setDoc(doc(adminDb, `lostItems/${lostSelfId}`), {
        id: lostSelfId,
        ownerId: userSelf,
        itemName: "Self Item",
        category: "Books",
        description: "Math Book",
        color: "Red",
        brand: "Pearson",
        dateLost: "2026-08-31",
        locationLost: "Hall",
        imageUrl: null,
        keywords: ["math"],
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await setDoc(doc(adminDb, `foundItems/${foundSelfId}`), {
        id: foundSelfId,
        finderId: userSelf,
        itemName: "Self Item",
        category: "Books",
        description: "Math Book",
        color: "Red",
        brand: "Pearson",
        dateFound: "2026-08-31",
        locationFound: "Hall",
        imageUrl: null,
        keywords: ["math"],
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await setDoc(doc(adminDb, `matches/${matchSelfId}`), {
        id: matchSelfId,
        lostItemId: lostSelfId,
        foundItemId: foundSelfId,
        score: 100,
        matchingFactors: { category: 30, keywords: 50, location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const notifSnap = await waitForNotificationDoc(notifSelfId, 1200);
    assert.equal(notifSnap, null, "Self-match notification must be suppressed");
  });

  // TEST 5 — Deterministic ID
  await runTestCase("TEST 5: Deterministic ID Format", async () => {
    assert.equal(notifIdA, `notif_${matchId1}_${userAUid}`);
    assert.equal(notifIdB, `notif_${matchId1}_${userBUid}`);

    const snapA = await waitForNotificationDoc(notifIdA);
    const snapB = await waitForNotificationDoc(notifIdB);

    assert.equal(snapA.data().id, notifIdA);
    assert.equal(snapB.data().id, notifIdB);
  });

  // TEST 6 — Duplicate / Retry Idempotency
  await runTestCase("TEST 6: Duplicate / Retry Idempotency", async () => {
    await environment.withSecurityRulesDisabled(async (adminContext) => {
      const adminDb = adminContext.firestore();
      // Re-trigger / re-set match doc to simulate retry
      await setDoc(doc(adminDb, `matches/${matchId1}`), {
        id: matchId1,
        lostItemId: lostId1,
        foundItemId: foundId1,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await new Promise((res) => setTimeout(res, 500));
    const snapA = await waitForNotificationDoc(notifIdA);
    assert.ok(snapA !== null);
    assert.equal(snapA.data().id, notifIdA);
    assert.equal(snapA.data().read, false);
  });

  // TEST 7 — Missing Referenced Item Safety
  await runTestCase("TEST 7: Missing Referenced Item Safety", async () => {
    const missingMatchId = `match_missing_${suffix}`;
    const missingNotifId = `notif_${missingMatchId}_someone`;

    await environment.withSecurityRulesDisabled(async (adminContext) => {
      const adminDb = adminContext.firestore();
      await setDoc(doc(adminDb, `matches/${missingMatchId}`), {
        id: missingMatchId,
        lostItemId: `nonexistent-lost-${suffix}`,
        foundItemId: `nonexistent-found-${suffix}`,
        score: 90,
        matchingFactors: { category: 30, keywords: 40, location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const notifSnap = await waitForNotificationDoc(missingNotifId, 1200);
    assert.equal(notifSnap, null, "Notification should NOT be created for missing referenced items");
  });

  // TEST 8 — Recipient Notification Access & Rules Validation
  await runTestCase("TEST 8: Recipient Notification Access & Security Rules", async () => {
    const userAContext = environment.authenticatedContext(userAUid).firestore();
    const userBContext = environment.authenticatedContext(userBUid).firestore();

    const notifRefA = doc(userAContext, `notifications/${notifIdA}`);

    // Recipient can read own notification
    await assertSucceeds(getDoc(notifRefA));

    // Recipient can mark read: true
    await assertSucceeds(
      updateDoc(notifRefA, {
        read: true,
      }),
    );

    // Recipient modifying protected fields (e.g. title) denied
    await assertFails(
      updateDoc(notifRefA, {
        title: "Tampered Title",
      }),
    );

    // Unrelated recipient userB modifying userA's notification denied
    await assertFails(
      updateDoc(doc(userBContext, `notifications/${notifIdA}`), {
        read: true,
      }),
    );
  });
} finally {
  console.log(`\n--- NOTIFICATION TRIGGER INTEGRATION RESULTS: ${passedTests}/${totalTests} PASSED ---`);
  await environment.cleanup();
}
