import assert from "node:assert/strict";
import test from "node:test";
import { ServiceError, toDataLayerError } from "../serviceError.js";
import {
  validateCreateFoundItem,
  validateCreateLostItem,
  validateFoundItemId,
  validateFoundItemStatus,
  validateLostItemId,
  validateLostItemStatus,
  validateUpdateFoundItem,
  validateUpdateLostItem,
} from "./itemValidation.js";

const validLostItem = {
  itemName: "Keys",
  category: "Personal",
  description: "Blue keychain",
  color: "Blue",
  brand: "Yeti",
  dateLost: "2026-08-18",
  locationLost: "Library",
  imageUrl: null,
  keywords: ["keys", "blue"],
};

const validFoundItem = {
  itemName: "Bottle",
  category: "Accessories",
  description: "Silver bottle",
  color: "Silver",
  brand: "Hydro",
  dateFound: "2026-08-18",
  locationFound: "Cafeteria",
  imageUrl: null,
  keywords: ["bottle", "silver"],
};

function expectValidationFailure(operation: () => unknown): void {
  assert.throws(operation, (error: unknown) => {
    return error instanceof ServiceError && error.code === "validation";
  });
}

test("valid lost-item input is accepted", () => {
  assert.doesNotThrow(() => validateCreateLostItem(validLostItem));
});

test("invalid lost-item input has a validation error", () => {
  expectValidationFailure(() => validateCreateLostItem({ ...validLostItem, keywords: ["keys", 7] }));
});

test("valid found-item input is accepted", () => {
  assert.doesNotThrow(() => validateCreateFoundItem(validFoundItem));
});

test("invalid found-item input has a validation error", () => {
  expectValidationFailure(() => validateCreateFoundItem({ ...validFoundItem, dateFound: 18 }));
});

test("missing required data is rejected consistently", () => {
  expectValidationFailure(() => validateCreateLostItem({ ...validLostItem, itemName: undefined }));
  expectValidationFailure(() => validateCreateFoundItem({ ...validFoundItem, locationFound: undefined }));
});

test("updates accept mutable fields and reject immutable or empty input", () => {
  assert.doesNotThrow(() => validateUpdateLostItem({ description: "Updated" }));
  assert.doesNotThrow(() => validateUpdateFoundItem({ keywords: ["bottle", "silver", "metal"] }));
  expectValidationFailure(() => validateUpdateLostItem({ status: "archived" }));
  expectValidationFailure(() => validateUpdateFoundItem({}));
});

test("IDs and status filters use the same validation category", () => {
  assert.doesNotThrow(() => validateLostItemId("lost-123"));
  assert.doesNotThrow(() => validateFoundItemId("found-123"));
  assert.doesNotThrow(() => validateLostItemStatus("active"));
  assert.doesNotThrow(() => validateFoundItemStatus("archived"));
  expectValidationFailure(() => validateLostItemId(""));
  expectValidationFailure(() => validateFoundItemStatus("unknown"));
});

test("data-layer failures become safe semantic errors", () => {
  const error = toDataLayerError(new Error("internal Firestore details"));
  assert.equal(error.code, "data_layer");
  assert.equal(error.message, "The data operation could not be completed.");
});
