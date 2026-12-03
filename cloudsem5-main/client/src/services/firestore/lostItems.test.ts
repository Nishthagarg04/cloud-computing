import assert from "node:assert/strict";
import test from "node:test";
import {
  createLostItem,
  getMyLostItems,
} from "./lostItems.js";
import { ServiceError } from "../serviceError.js";

function mockAuth(user: { uid: string } | null) {
  return {
    currentUser: user,
  } as never;
}

function mockFirestore() {
  return {
    app: { options: { projectId: "test-project" } },
  } as never;
}

test("createLostItem throws unauthorized when unauthenticated", async () => {
  const db = mockFirestore();
  const auth = mockAuth(null);

  try {
    await createLostItem(db, auth, {
      itemName: "Lost Keys",
      description: "Blue keychain with gold ring",
      locationLost: "Library",
      category: "Personal",
      color: "Blue",
      brand: "Generic",
      dateLost: "2026-08-29",
      imageUrl: null,
      keywords: ["keys"],
    });
    assert.fail("Should have thrown ServiceError");
  } catch (error) {
    assert(error instanceof ServiceError);
    assert.equal((error as ServiceError).code, "unauthorized");
    assert.equal(error.message, "Authentication is required.");
  }
});

test("getMyLostItems throws unauthorized when unauthenticated", async () => {
  const db = mockFirestore();
  const auth = mockAuth(null);

  try {
    await getMyLostItems(db, auth);
    assert.fail("Should have thrown ServiceError");
  } catch (error) {
    assert(error instanceof ServiceError);
    assert.equal((error as ServiceError).code, "unauthorized");
    assert.equal(error.message, "Authentication is required.");
  }
});
