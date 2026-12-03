import assert from "node:assert/strict";
import test from "node:test";
import {
  createFoundItem,
  getMyFoundItems,
} from "./foundItems.js";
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

test("createFoundItem throws unauthorized when unauthenticated", async () => {
  const db = mockFirestore();
  const auth = mockAuth(null);

  try {
    await createFoundItem(db, auth, {
      itemName: "Found Wallet",
      description: "Black leather wallet with ID",
      locationFound: "Cafeteria",
      category: "Accessories",
      color: "Black",
      brand: "Generic",
      dateFound: "2026-08-29",
      imageUrl: null,
      keywords: ["wallet"],
    });
    assert.fail("Should have thrown ServiceError");
  } catch (error) {
    assert(error instanceof ServiceError);
    assert.equal((error as ServiceError).code, "unauthorized");
    assert.equal(error.message, "Authentication is required.");
  }
});

test("getMyFoundItems throws unauthorized when unauthenticated", async () => {
  const db = mockFirestore();
  const auth = mockAuth(null);

  try {
    await getMyFoundItems(db, auth);
    assert.fail("Should have thrown ServiceError");
  } catch (error) {
    assert(error instanceof ServiceError);
    assert.equal((error as ServiceError).code, "unauthorized");
    assert.equal(error.message, "Authentication is required.");
  }
});
