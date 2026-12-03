import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";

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
    console.log(`  âœ“ ${name}`);
  } catch (error) {
    failedTests++;
    console.error(`  âœ• ${name}: ${error.message}`);
  }
}

try {
  const studentAUid = `studentA-${suffix}`;
  const studentBUid = `studentB-${suffix}`;
  const studentCUid = `studentC-${suffix}`;
  const adminUid = `admin-${suffix}`;

  const unauthenticated = environment.unauthenticatedContext().firestore();
  const studentA = environment.authenticatedContext(studentAUid).firestore();
  const studentB = environment.authenticatedContext(studentBUid).firestore();
  const studentC = environment.authenticatedContext(studentCUid).firestore();
  const admin = environment.authenticatedContext(adminUid, { admin: true }).firestore();

  // ==========================================
  // 1. LOST ITEMS TESTS
  // ==========================================
  const lostItemId = `lost-${suffix}`;
  const lostItemRef = doc(studentA, `lostItems/${lostItemId}`);

  await runTestCase("LostItem: Unauthenticated creation denied", async () => {
    await assertFails(
      setDoc(doc(unauthenticated, `lostItems/${lostItemId}`), {
        id: lostItemId,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys", "blue"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Student A creates valid lost item with serverTimestamp", async () => {
    await assertSucceeds(
      setDoc(lostItemRef, {
        id: lostItemId,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys", "blue"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: One string keyword accepted", async () => {
    await assertSucceeds(
      setDoc(doc(studentA, `lostItems/one-keyword-${suffix}`), {
        id: `one-keyword-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Four string keywords accepted", async () => {
    await assertSucceeds(
      setDoc(doc(studentA, `lostItems/four-keywords-${suffix}`), {
        id: `four-keywords-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys", "blue", "metal", "ring"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Five string keywords accepted", async () => {
    await assertSucceeds(
      setDoc(doc(studentA, `lostItems/five-keywords-${suffix}`), {
        id: `five-keywords-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys", "blue", "metal", "ring", "small"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Non-string keyword after index three denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/late-bad-keyword-${suffix}`), {
        id: `late-bad-keyword-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        keywords: ["keys", "blue", "metal", "ring", 123],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Non-list keywords denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/string-keywords-${suffix}`), {
        id: `string-keywords-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        keywords: "keys",
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Creation with fake client timestamp denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/fake-time-${suffix}`), {
        id: `fake-time-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys"],
        status: "active",
        createdAt: new Date("2020-01-01T00:00:00Z"),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Creation with non-string keyword element denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/bad-keyword-${suffix}`), {
        id: `bad-keyword-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["wallet", 123], // number inside list
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Arbitrary field injection denied on create", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/injection-${suffix}`), {
        id: `injection-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        hackedField: "injection",
      }),
    );
  });

  await runTestCase("LostItem: Creation with invalid status denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/invalid-status-${suffix}`), {
        id: `invalid-status-${suffix}`,
        ownerId: studentAUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys"],
        status: "matched",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Creation with malformed fields denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/malformed-${suffix}`), {
        id: `malformed-${suffix}`,
        ownerId: studentAUid,
        itemName: "",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: "not-a-list",
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Creation with ownerId mismatch denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `lostItems/invalid-owner-${suffix}`), {
        id: `invalid-owner-${suffix}`,
        ownerId: studentBUid,
        itemName: "Keys",
        category: "Personal",
        description: "Keychain",
        color: "Blue",
        brand: "Yeti",
        dateLost: "2026-08-18",
        locationLost: "Library",
        imageUrl: null,
        keywords: ["keys"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Authenticated students can read lost item", async () => {
    await assertSucceeds(getDoc(doc(studentA, `lostItems/${lostItemId}`)));
    await assertSucceeds(getDoc(doc(studentB, `lostItems/${lostItemId}`)));
  });

  await runTestCase("LostItem: Owner updates allowed fields with serverTimestamp", async () => {
    await assertSucceeds(
      updateDoc(lostItemRef, {
        itemName: "Updated Keys",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Owner updating status denied", async () => {
    await assertFails(
      updateDoc(lostItemRef, {
        status: "claimed",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Arbitrary field injection denied on update", async () => {
    await assertFails(
      updateDoc(lostItemRef, {
        hackedField: "injection",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Non-owner update denied", async () => {
    await assertFails(
      updateDoc(doc(studentB, `lostItems/${lostItemId}`), {
        itemName: "Hacked Keys",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  // LostItem Archiving Tests
  const lostItemArchiveOwnerId = `lost-arc-owner-${suffix}`;
  const lostItemArchiveOwnerRef = doc(studentA, `lostItems/${lostItemArchiveOwnerId}`);
  await setDoc(lostItemArchiveOwnerRef, {
    id: lostItemArchiveOwnerId,
    ownerId: studentAUid,
    itemName: "Archiving Wallet",
    category: "Personal",
    description: "Leather wallet",
    color: "Black",
    brand: "Fossil",
    dateLost: "2026-08-18",
    locationLost: "Gym",
    imageUrl: null,
    keywords: ["wallet"],
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await runTestCase("LostItem: Owner active -> archived succeeds", async () => {
    await assertSucceeds(
      updateDoc(lostItemArchiveOwnerRef, {
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  const lostItemArchiveAdminId = `lost-arc-admin-${suffix}`;
  const lostItemArchiveAdminRef = doc(admin, `lostItems/${lostItemArchiveAdminId}`);
  await setDoc(doc(studentA, `lostItems/${lostItemArchiveAdminId}`), {
    id: lostItemArchiveAdminId,
    ownerId: studentAUid,
    itemName: "Archiving Umbrella",
    category: "Personal",
    description: "Black umbrella",
    color: "Black",
    brand: "None",
    dateLost: "2026-08-18",
    locationLost: "Hallway",
    imageUrl: null,
    keywords: ["umbrella"],
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await runTestCase("LostItem: Administrator active -> archived succeeds", async () => {
    await assertSucceeds(
      updateDoc(lostItemArchiveAdminRef, {
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Unrelated authenticated user active -> archived denied", async () => {
    const lostItemUnrelatedId = `lost-arc-unrel-${suffix}`;
    await setDoc(doc(studentA, `lostItems/${lostItemUnrelatedId}`), {
      id: lostItemUnrelatedId,
      ownerId: studentAUid,
      itemName: "Unrelated Item",
      category: "Personal",
      description: "Item",
      color: "Red",
      brand: "None",
      dateLost: "2026-08-18",
      locationLost: "Lab",
      imageUrl: null,
      keywords: ["item"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertFails(
      updateDoc(doc(studentB, `lostItems/${lostItemUnrelatedId}`), {
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: archived -> active denied", async () => {
    await assertFails(
      updateDoc(lostItemArchiveOwnerRef, {
        status: "active",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: active -> matched denied", async () => {
    await assertFails(
      updateDoc(lostItemRef, {
        status: "matched",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Changing immutable or metadata field while archiving denied", async () => {
    const lostItemImmutableArchiveId = `lost-arc-immut-${suffix}`;
    const lostItemImmutableArchiveRef = doc(studentA, `lostItems/${lostItemImmutableArchiveId}`);
    await setDoc(lostItemImmutableArchiveRef, {
      id: lostItemImmutableArchiveId,
      ownerId: studentAUid,
      itemName: "Immutable Test Item",
      category: "Personal",
      description: "Desc",
      color: "Blue",
      brand: "Brand",
      dateLost: "2026-08-18",
      locationLost: "Room",
      imageUrl: null,
      keywords: ["test"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await assertFails(
      updateDoc(lostItemImmutableArchiveRef, {
        itemName: "Changed Name",
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(lostItemImmutableArchiveRef, {
        ownerId: studentBUid,
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("LostItem: Physical delete denied for student and admin", async () => {
    await assertFails(deleteDoc(lostItemRef));
    await assertFails(deleteDoc(doc(admin, `lostItems/${lostItemId}`)));
  });

  // ==========================================
  // 2. FOUND ITEMS TESTS
  // ==========================================
  const foundItemId = `found-${suffix}`;
  const foundItemRef = doc(studentB, `foundItems/${foundItemId}`);

  await runTestCase("FoundItem: Student B creates valid found item with serverTimestamp", async () => {
    await assertSucceeds(
      setDoc(foundItemRef, {
        id: foundItemId,
        finderId: studentBUid,
        itemName: "Water Bottle",
        category: "Accessories",
        description: "Metal bottle",
        color: "Silver",
        brand: "Hydro",
        dateFound: "2026-08-18",
        locationFound: "Cafeteria",
        imageUrl: null,
        keywords: ["bottle", "silver"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Creation with non-string keyword element denied", async () => {
    await assertFails(
      setDoc(doc(studentB, `foundItems/bad-found-kw-${suffix}`), {
        id: `bad-found-kw-${suffix}`,
        finderId: studentBUid,
        itemName: "Bottle",
        category: "Accessories",
        description: "Metal",
        color: "Silver",
        brand: "Hydro",
        dateFound: "2026-08-18",
        locationFound: "Cafeteria",
        imageUrl: null,
        keywords: ["bottle", 999],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Five string keywords accepted", async () => {
    await assertSucceeds(
      setDoc(doc(studentB, `foundItems/five-keywords-${suffix}`), {
        id: `five-keywords-${suffix}`,
        finderId: studentBUid,
        itemName: "Bottle",
        category: "Accessories",
        description: "Metal",
        color: "Silver",
        brand: "Hydro",
        dateFound: "2026-08-18",
        locationFound: "Cafeteria",
        imageUrl: null,
        keywords: ["bottle", "silver", "metal", "water", "large"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Non-string keyword after index three denied", async () => {
    await assertFails(
      setDoc(doc(studentB, `foundItems/late-bad-keyword-${suffix}`), {
        id: `late-bad-keyword-${suffix}`,
        finderId: studentBUid,
        itemName: "Bottle",
        category: "Accessories",
        description: "Metal",
        color: "Silver",
        brand: "Hydro",
        dateFound: "2026-08-18",
        locationFound: "Cafeteria",
        imageUrl: null,
        keywords: ["bottle", "silver", "metal", "water", 999],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Arbitrary field injection denied on create", async () => {
    await assertFails(
      setDoc(doc(studentB, `foundItems/injection-${suffix}`), {
        id: `injection-${suffix}`,
        finderId: studentBUid,
        itemName: "Bottle",
        category: "Accessories",
        description: "Metal",
        color: "Silver",
        brand: "Hydro",
        dateFound: "2026-08-18",
        locationFound: "Cafeteria",
        imageUrl: null,
        keywords: ["bottle"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        extraUnapprovedField: "bad",
      }),
    );
  });

  await runTestCase("FoundItem: Creation with invalid status denied", async () => {
    await assertFails(
      setDoc(doc(studentB, `foundItems/invalid-status-${suffix}`), {
        id: `invalid-status-${suffix}`,
        finderId: studentBUid,
        itemName: "Bottle",
        category: "Accessories",
        description: "Metal",
        color: "Silver",
        brand: "Hydro",
        dateFound: "2026-08-18",
        locationFound: "Cafeteria",
        imageUrl: null,
        keywords: ["bottle"],
        status: "returned",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Finder updates allowed fields with serverTimestamp", async () => {
    await assertSucceeds(
      updateDoc(foundItemRef, {
        description: "Updated bottle description",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Finder updating status to claimed denied", async () => {
    await assertFails(
      updateDoc(foundItemRef, {
        status: "claimed",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  // FoundItem Archiving Tests
  const foundItemArchiveFinderId = `found-arc-finder-${suffix}`;
  const foundItemArchiveFinderRef = doc(studentB, `foundItems/${foundItemArchiveFinderId}`);
  await setDoc(foundItemArchiveFinderRef, {
    id: foundItemArchiveFinderId,
    finderId: studentBUid,
    itemName: "Archiving Watch",
    category: "Electronics",
    description: "Smartwatch",
    color: "Black",
    brand: "Apple",
    dateFound: "2026-08-18",
    locationFound: "Gym",
    imageUrl: null,
    keywords: ["watch"],
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await runTestCase("FoundItem: Finder active -> archived succeeds", async () => {
    await assertSucceeds(
      updateDoc(foundItemArchiveFinderRef, {
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  const foundItemArchiveAdminId = `found-arc-admin-${suffix}`;
  const foundItemArchiveAdminRef = doc(admin, `foundItems/${foundItemArchiveAdminId}`);
  await setDoc(doc(studentB, `foundItems/${foundItemArchiveAdminId}`), {
    id: foundItemArchiveAdminId,
    finderId: studentBUid,
    itemName: "Archiving Jacket",
    category: "Clothing",
    description: "Denim jacket",
    color: "Blue",
    brand: "Levis",
    dateFound: "2026-08-18",
    locationFound: "Cafeteria",
    imageUrl: null,
    keywords: ["jacket"],
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await runTestCase("FoundItem: Administrator active -> archived succeeds", async () => {
    await assertSucceeds(
      updateDoc(foundItemArchiveAdminRef, {
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Unrelated authenticated user active -> archived denied", async () => {
    const foundItemUnrelatedId = `found-arc-unrel-${suffix}`;
    await setDoc(doc(studentB, `foundItems/${foundItemUnrelatedId}`), {
      id: foundItemUnrelatedId,
      finderId: studentBUid,
      itemName: "Unrelated Found Item",
      category: "Personal",
      description: "Item",
      color: "Green",
      brand: "None",
      dateFound: "2026-08-18",
      locationFound: "Auditorium",
      imageUrl: null,
      keywords: ["item"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertFails(
      updateDoc(doc(studentA, `foundItems/${foundItemUnrelatedId}`), {
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: archived -> active denied", async () => {
    await assertFails(
      updateDoc(foundItemArchiveFinderRef, {
        status: "active",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: active -> matched denied", async () => {
    await assertFails(
      updateDoc(foundItemRef, {
        status: "matched",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Changing immutable or metadata field while archiving denied", async () => {
    const foundItemImmutableArchiveId = `found-arc-immut-${suffix}`;
    const foundItemImmutableArchiveRef = doc(studentB, `foundItems/${foundItemImmutableArchiveId}`);
    await setDoc(foundItemImmutableArchiveRef, {
      id: foundItemImmutableArchiveId,
      finderId: studentBUid,
      itemName: "Immutable Test Found Item",
      category: "Personal",
      description: "Desc",
      color: "White",
      brand: "Brand",
      dateFound: "2026-08-18",
      locationFound: "Classroom",
      imageUrl: null,
      keywords: ["test"],
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await assertFails(
      updateDoc(foundItemImmutableArchiveRef, {
        description: "Changed Description",
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(foundItemImmutableArchiveRef, {
        finderId: studentAUid,
        status: "archived",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Non-finder update denied", async () => {
    await assertFails(
      updateDoc(doc(studentA, `foundItems/${foundItemId}`), {
        description: "Hacked bottle",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("FoundItem: Physical delete denied", async () => {
    await assertFails(deleteDoc(foundItemRef));
    await assertFails(deleteDoc(doc(admin, `foundItems/${foundItemId}`)));
  });

  // ==========================================
  // 3. MATCHES TESTS & VALIDATIONS
  // ==========================================
  const matchId = `match-${suffix}`;
  const matchRef = doc(admin, `matches/${matchId}`);

  await runTestCase("Match: Admin creates valid match document with serverTimestamp", async () => {
    await assertSucceeds(
      setDoc(matchRef, {
        id: matchId,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Invalid score type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/invalid-score-${suffix}`), {
        id: `invalid-score-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: "85",
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Invalid matchingFactors type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/invalid-factors-${suffix}`), {
        id: `invalid-factors-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: "not-a-map",
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Invalid matchingFactors.category type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/invalid-factor-cat-${suffix}`), {
        id: `invalid-factor-cat-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: "30", keywords: 35, location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Invalid matchingFactors.keywords type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/invalid-factor-kw-${suffix}`), {
        id: `invalid-factor-kw-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: "35", location: 20 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Invalid matchingFactors.location type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/invalid-factor-loc-${suffix}`), {
        id: `invalid-factor-loc-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: "20" },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Extra matchingFactors key denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/extra-factor-${suffix}`), {
        id: `extra-factor-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20, extraFactor: 99 },
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Invalid match status denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/invalid-status-${suffix}`), {
        id: `invalid-status-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "invalid_status",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Administrator creation with verified status denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/verified-${suffix}`), {
        id: `verified-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "verified",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Administrator creation with rejected status denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/rejected-${suffix}`), {
        id: `rejected-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "rejected",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Administrator creation with resolved status denied", async () => {
    await assertFails(
      setDoc(doc(admin, `matches/resolved-${suffix}`), {
        id: `resolved-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 85,
        matchingFactors: { category: 30, keywords: 35, location: 20 },
        status: "resolved",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Lost item owner (Student A) can read match", async () => {
    await assertSucceeds(getDoc(doc(studentA, `matches/${matchId}`)));
  });

  await runTestCase("Match: Found item finder (Student B) can read match", async () => {
    await assertSucceeds(getDoc(doc(studentB, `matches/${matchId}`)));
  });

  await runTestCase("Match: Uninvolved student (Student C) reading match denied", async () => {
    await assertFails(getDoc(doc(studentC, `matches/${matchId}`)));
  });

  await runTestCase("Match: Unauthenticated user reading match denied", async () => {
    await assertFails(getDoc(doc(unauthenticated, `matches/${matchId}`)));
  });

  await runTestCase("Match: Student creation & modification denied", async () => {
    await assertFails(
      setDoc(doc(studentA, `matches/student-match-${suffix}`), {
        id: `student-match-${suffix}`,
        lostItemId: lostItemId,
        foundItemId: foundItemId,
        score: 99,
        matchingFactors: { category: 50, keywords: 49, location: 0 },
        status: "verified",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(studentA, `matches/${matchId}`), {
        status: "verified",
      }),
    );
    await assertFails(deleteDoc(doc(studentA, `matches/${matchId}`)));
  });

  // Phase 4.2C.2.2 Match Transition Tests
  const matchToVerifyId = `match-verify-${suffix}`;
  const matchToVerifyRef = doc(admin, `matches/${matchToVerifyId}`);
  await setDoc(matchToVerifyRef, {
    id: matchToVerifyId,
    lostItemId: lostItemId,
    foundItemId: foundItemId,
    score: 85,
    matchingFactors: { category: 30, keywords: 35, location: 20 },
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await runTestCase("Match: Administrator direct pending -> verified denied", async () => {
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  const matchToRejectId = `match-reject-${suffix}`;
  const matchToRejectRef = doc(admin, `matches/${matchToRejectId}`);
  await setDoc(matchToRejectRef, {
    id: matchToRejectId,
    lostItemId: lostItemId,
    foundItemId: foundItemId,
    score: 85,
    matchingFactors: { category: 30, keywords: 35, location: 20 },
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await runTestCase("Match: Administrator direct pending -> rejected denied", async () => {
    await assertFails(
      updateDoc(matchToRejectRef, {
        status: "rejected",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Non-administrator transition attempt denied", async () => {
    const matchStudentUpdateId = `match-student-update-${suffix}`;
    const matchStudentUpdateRef = doc(admin, `matches/${matchStudentUpdateId}`);
    await setDoc(matchStudentUpdateRef, {
      id: matchStudentUpdateId,
      lostItemId: lostItemId,
      foundItemId: foundItemId,
      score: 85,
      matchingFactors: { category: 30, keywords: 35, location: 20 },
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertFails(
      updateDoc(doc(studentA, `matches/${matchStudentUpdateId}`), {
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: verified cannot transition back to pending", async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc(`matches/${matchToVerifyId}`).update({ status: "verified" });
    });
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "pending",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: verified -> rejected denied", async () => {
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "rejected",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Administrator direct verified -> resolved denied", async () => {
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "resolved",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: pending -> resolved denied", async () => {
    const matchPendingResId = `match-pending-res-${suffix}`;
    const matchPendingResRef = doc(admin, `matches/${matchPendingResId}`);
    await setDoc(matchPendingResRef, {
      id: matchPendingResId,
      lostItemId: lostItemId,
      foundItemId: foundItemId,
      score: 85,
      matchingFactors: { category: 30, keywords: 35, location: 20 },
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertFails(
      updateDoc(matchPendingResRef, {
        status: "resolved",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: resolved cannot transition again", async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc(`matches/${matchToVerifyId}`).update({ status: "resolved" });
    });
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "pending",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(matchToVerifyRef, {
        status: "rejected",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Non-administrator verified -> resolved denied", async () => {
    const matchVerStudentId = `match-ver-stu-${suffix}`;
    const matchVerStudentRef = doc(admin, `matches/${matchVerStudentId}`);
    await setDoc(matchVerStudentRef, {
      id: matchVerStudentId,
      lostItemId: lostItemId,
      foundItemId: foundItemId,
      score: 85,
      matchingFactors: { category: 30, keywords: 35, location: 20 },
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await environment.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc(`matches/${matchVerStudentId}`).update({ status: "verified" });
    });
    await assertFails(
      updateDoc(doc(studentA, `matches/${matchVerStudentId}`), {
        status: "resolved",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: rejected cannot transition again", async () => {
    await environment.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc(`matches/${matchToRejectId}`).update({ status: "rejected" });
    });
    await assertFails(
      updateDoc(matchToRejectRef, {
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(matchToRejectRef, {
        status: "pending",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(matchToRejectRef, {
        status: "resolved",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Match: Changing immutable fields during transition denied", async () => {
    const matchImmutableId = `match-immutable-${suffix}`;
    const matchImmutableRef = doc(admin, `matches/${matchImmutableId}`);
    await setDoc(matchImmutableRef, {
      id: matchImmutableId,
      lostItemId: lostItemId,
      foundItemId: foundItemId,
      score: 85,
      matchingFactors: { category: 30, keywords: 35, location: 20 },
      status: "pending",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await assertFails(
      updateDoc(matchImmutableRef, {
        score: 99,
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(matchImmutableRef, {
        lostItemId: "different-lost-item",
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(matchImmutableRef, {
        matchingFactors: { category: 40, keywords: 35, location: 20 },
        status: "verified",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  // ==========================================
  // 4. CLAIMS TESTS & VALIDATIONS
  // ==========================================
  for (const collectionName of ["lostItems", "foundItems"]) {
    for (const status of ["matched", "claimed", "returned", "archived"]) {
      await runTestCase(`${collectionName}: ${status} reports cannot be edited or archived`, async () => {
        const sourceId = collectionName === "lostItems" ? lostItemId : foundItemId;
        const owner = collectionName === "lostItems" ? studentA : studentB;
        const id = `locked-${collectionName}-${status}-${suffix}`;
        await environment.withSecurityRulesDisabled(async (context) => {
          const source = await context.firestore().doc(`${collectionName}/${sourceId}`).get();
          await context.firestore().doc(`${collectionName}/${id}`).set({ ...source.data(), id, status });
        });
        for (const actor of [owner, admin]) {
          await assertFails(updateDoc(doc(actor, `${collectionName}/${id}`), { itemName: "Changed", updatedAt: serverTimestamp() }));
          await assertFails(updateDoc(doc(actor, `${collectionName}/${id}`), { status: "archived", updatedAt: serverTimestamp() }));
        }
      });
    }
  }

  // Claims are created/reviewed only by callables; clients may resubmit proof.
  const claimId = `claim-${suffix}`;
  const baseClaim = {
    id: claimId, foundItemId, claimantId: studentAUid, proofText: "Identifying details",
    proofImageUrls: [], status: "more_proof_required", reviewedBy: adminUid,
    reviewedAt: new Date(), rejectionReason: null, createdAt: new Date(), updatedAt: new Date(),
  };
  const resubmission = {
    proofText: "New identifying details", status: "pending", reviewedBy: null,
    reviewedAt: null, rejectionReason: null, updatedAt: serverTimestamp(),
  };
  async function seedClaim(changes = {}) {
    await environment.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc(`foundItems/${foundItemId}`).update({ status: "active" });
      await context.firestore().doc(`claims/${claimId}`).set({ ...baseClaim, ...changes });
    });
  }
  await seedClaim();
  for (const [label, actor] of [["student", studentA], ["admin", admin], ["anonymous", unauthenticated]]) {
    await runTestCase(`Claim: Direct creation denied for ${label}`, async () => {
      await assertFails(setDoc(doc(actor, `claims/new-${suffix}`), {
        ...baseClaim, id: `new-${suffix}`, status: "pending", reviewedBy: null,
        reviewedAt: null, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      }));
    });
  }
  for (const [label, actor] of [["owner", studentA], ["finder", studentB], ["admin", admin]]) {
    await runTestCase(`Claim: ${label} can read`, async () => {
      await assertSucceeds(getDoc(doc(actor, `claims/${claimId}`)));
    });
  }
  for (const [label, actor] of [["unrelated", studentC], ["anonymous", unauthenticated]]) {
    await runTestCase(`Claim: ${label} cannot read`, async () => {
      await assertFails(getDoc(doc(actor, `claims/${claimId}`)));
    });
  }
  await runTestCase("Claim: Finder can query their found item's claims", async () => {
    await assertSucceeds(getDocs(query(collection(studentB, "claims"), where("foundItemId", "==", foundItemId))));
  });
  for (const status of ["approved", "rejected", "more_proof_required"]) {
    await runTestCase(`Claim: Direct admin review to ${status} denied`, async () => {
      await seedClaim({ status: "pending" });
      await assertFails(updateDoc(doc(admin, `claims/${claimId}`), {
        status, reviewedBy: adminUid, reviewedAt: serverTimestamp(),
        rejectionReason: status === "rejected" ? "Incorrect proof" : null, updatedAt: serverTimestamp(),
      }));
    });
  }
  for (const linked of [false, true]) {
    await runTestCase(`Claim: Owner resubmits ${linked ? "linked" : "legacy"} claim`, async () => {
      await seedClaim(linked ? { matchId } : {});
      await assertSucceeds(updateDoc(doc(studentA, `claims/${claimId}`), resubmission));
    });
  }
  for (const status of ["pending", "approved", "rejected"]) {
    await runTestCase(`Claim: Cannot resubmit ${status} claim`, async () => {
      await seedClaim({ status });
      await assertFails(updateDoc(doc(studentA, `claims/${claimId}`), resubmission));
    });
  }
  for (const [label, changes] of [
    ["empty proof", { proofText: "" }], ["invalid proof", { proofText: 1 }],
    ["invalid image", { proofImageUrls: ["ok", 42] }], ["changed owner", { claimantId: studentBUid }],
    ["changed item", { foundItemId: "other" }], ["changed match", { matchId: "other" }],
    ["changed creation time", { createdAt: serverTimestamp() }], ["reviewer retained", { reviewedBy: adminUid }],
    ["review time retained", { reviewedAt: serverTimestamp() }], ["extra field", { extra: true }],
    ["changed ID", { id: "other" }], ["backdated update", { updatedAt: new Date(0) }],
  ]) {
    await runTestCase(`Claim: Resubmission rejects ${label}`, async () => {
      await seedClaim({ matchId });
      await assertFails(updateDoc(doc(studentA, `claims/${claimId}`), { ...resubmission, ...changes }));
    });
  }
  for (const actor of [studentB, studentC, admin, unauthenticated]) {
    await runTestCase("Claim: Non-owner resubmission denied", async () => {
      await seedClaim();
      await assertFails(updateDoc(doc(actor, `claims/${claimId}`), resubmission));
    });
  }
  for (const status of ["claimed", "returned", "archived"]) {
    await runTestCase(`Claim: Resubmission blocked for ${status} item`, async () => {
      await seedClaim();
      await environment.withSecurityRulesDisabled(async (context) => {
        await context.firestore().doc(`foundItems/${foundItemId}`).update({ status });
      });
      await assertFails(updateDoc(doc(studentA, `claims/${claimId}`), resubmission));
    });
  }
  await runTestCase("Claim: Physical deletion denied", async () => {
    await assertFails(deleteDoc(doc(admin, `claims/${claimId}`)));
  });

  // ==========================================
  // 5. NOTIFICATIONS TESTS & VALIDATIONS
  // ==========================================
  const notificationId = `notif-${suffix}`;

  await runTestCase("Notification: Invalid relatedItemId type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `notifications/invalid-item-${suffix}`), {
        id: `invalid-item-${suffix}`,
        recipientId: studentAUid,
        type: "CLAIM_APPROVED",
        title: "Claim Approved",
        message: "Message",
        relatedItemId: 12345,
        relatedMatchId: null,
        relatedClaimId: null,
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Invalid relatedMatchId type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `notifications/invalid-match-${suffix}`), {
        id: `invalid-match-${suffix}`,
        recipientId: studentAUid,
        type: "CLAIM_APPROVED",
        title: "Claim Approved",
        message: "Message",
        relatedItemId: null,
        relatedMatchId: 12345,
        relatedClaimId: null,
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Invalid relatedClaimId type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `notifications/invalid-claim-${suffix}`), {
        id: `invalid-claim-${suffix}`,
        recipientId: studentAUid,
        type: "CLAIM_APPROVED",
        title: "Claim Approved",
        message: "Message",
        relatedItemId: null,
        relatedMatchId: null,
        relatedClaimId: 12345,
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Invalid notification type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `notifications/invalid-type-${suffix}`), {
        id: `invalid-type-${suffix}`,
        recipientId: studentAUid,
        type: "BAD_NOTIFICATION_TYPE",
        title: "Title",
        message: "Message",
        relatedItemId: null,
        relatedMatchId: null,
        relatedClaimId: null,
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Invalid read type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `notifications/invalid-read-${suffix}`), {
        id: `invalid-read-${suffix}`,
        recipientId: studentAUid,
        type: "CLAIM_APPROVED",
        title: "Title",
        message: "Message",
        relatedItemId: null,
        relatedMatchId: null,
        relatedClaimId: null,
        read: "false",
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Missing required field denied", async () => {
    await assertFails(
      setDoc(doc(admin, `notifications/missing-title-${suffix}`), {
        id: `missing-title-${suffix}`,
        recipientId: studentAUid,
        type: "CLAIM_APPROVED",
        message: "Message",
        relatedItemId: null,
        relatedMatchId: null,
        relatedClaimId: null,
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Admin creates valid notification for student", async () => {
    await assertSucceeds(
      setDoc(doc(admin, `notifications/${notificationId}`), {
        id: notificationId,
        recipientId: studentAUid,
        type: "CLAIM_APPROVED",
        title: "Claim Approved",
        message: "Your claim has been approved.",
        relatedItemId: null,
        relatedMatchId: null,
        relatedClaimId: claimId,
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("Notification: Recipient reads own notification allowed", async () => {
    await assertSucceeds(getDoc(doc(studentA, `notifications/${notificationId}`)));
  });

  await runTestCase("Notification: Non-recipient reading notification denied", async () => {
    await assertFails(getDoc(doc(studentB, `notifications/${notificationId}`)));
  });

  await runTestCase("Notification: Recipient updating read status allowed", async () => {
    await assertSucceeds(
      updateDoc(doc(studentA, `notifications/${notificationId}`), {
        read: true,
      }),
    );
  });

  // ==========================================
  // 6. ADMIN LOGS TESTS & VALIDATIONS
  // ==========================================
  const logId = `log-${suffix}`;

  await runTestCase("AdminLog: Invalid details type denied", async () => {
    await assertFails(
      setDoc(doc(admin, `adminLogs/invalid-details-${suffix}`), {
        id: `invalid-details-${suffix}`,
        adminId: adminUid,
        action: "REVIEW_CLAIM",
        targetType: "claim",
        targetId: claimId,
        details: "not-a-map",
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("AdminLog: Missing required field denied", async () => {
    await assertFails(
      setDoc(doc(admin, `adminLogs/missing-action-${suffix}`), {
        id: `missing-action-${suffix}`,
        adminId: adminUid,
        targetType: "claim",
        targetId: claimId,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("AdminLog: Incorrect adminId denied", async () => {
    await assertFails(
      setDoc(doc(admin, `adminLogs/fake-admin-${suffix}`), {
        id: `fake-admin-${suffix}`,
        adminId: studentAUid,
        action: "REVIEW_CLAIM",
        targetType: "claim",
        targetId: claimId,
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("AdminLog: Arbitrary field injection denied", async () => {
    await assertFails(
      setDoc(doc(admin, `adminLogs/injection-${suffix}`), {
        id: `injection-${suffix}`,
        adminId: adminUid,
        action: "REVIEW_CLAIM",
        targetType: "claim",
        targetId: claimId,
        createdAt: serverTimestamp(),
        extraField: "bad",
      }),
    );
  });

  await runTestCase("AdminLog: Admin creates valid admin log", async () => {
    await assertSucceeds(
      setDoc(doc(admin, `adminLogs/${logId}`), {
        id: logId,
        adminId: adminUid,
        action: "REVIEW_CLAIM",
        targetType: "claim",
        targetId: claimId,
        details: { outcome: "approved" },
        createdAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("AdminLog: Admin update denied", async () => {
    await assertFails(
      updateDoc(doc(admin, `adminLogs/${logId}`), {
        action: "ALTERED_ACTION",
      }),
    );
  });

  await runTestCase("AdminLog: Admin delete denied", async () => {
    await assertFails(deleteDoc(doc(admin, `adminLogs/${logId}`)));
  });

  // ==========================================
  // 7. SERVER TIMESTAMPS TESTS
  // ==========================================
  await runTestCase("ServerTimestamp: Valid serverTimestamp create accepted", async () => {
    await assertSucceeds(
      setDoc(doc(studentA, `lostItems/st-create-${suffix}`), {
        id: `st-create-${suffix}`,
        ownerId: studentAUid,
        itemName: "Phone",
        category: "Electronics",
        description: "Black phone",
        color: "Black",
        brand: "Pixel",
        dateLost: "2026-08-19",
        locationLost: "Lab",
        imageUrl: null,
        keywords: ["phone"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("ServerTimestamp: Valid serverTimestamp update accepted", async () => {
    await assertSucceeds(
      updateDoc(doc(studentA, `lostItems/st-create-${suffix}`), {
        itemName: "Updated Phone Name",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  await runTestCase("ServerTimestamp: createdAt modification denied on update", async () => {
    await assertFails(
      updateDoc(doc(studentA, `lostItems/st-create-${suffix}`), {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

} finally {
  await environment.cleanup();
  const exitCode = failedTests === 0 ? 0 : 1;
  console.log("\n==========================================");
  console.log("PHASE 3 TEST SUMMARY");
  console.log(`Total: ${totalTests}`);
  console.log(`Passed: ${passedTests}`);
  console.log(`Failed: ${failedTests}`);
  console.log(`Exit Code: ${exitCode}`);
  console.log("==========================================\n");
  process.exitCode = exitCode;
}
