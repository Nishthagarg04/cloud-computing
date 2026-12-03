import { ServiceError } from "../serviceError.js";
import type {
  CreateLostItemInput,
  LostItemStatus,
  UpdateLostItemInput,
} from "../../types/lostItem.js";
import type {
  CreateFoundItemInput,
  FoundItemStatus,
  UpdateFoundItemInput,
} from "../../types/foundItem.js";

const ITEM_STATUSES = ["active", "matched", "claimed", "returned", "archived"] as const;
const MAX_KEYWORDS = 20;

function fail(message: string): never {
  throw new ServiceError("validation", message);
}

function requireString(value: unknown, fieldName: string, allowEmpty = false): asserts value is string {
  if (typeof value !== "string" || (!allowEmpty && value.trim().length === 0)) {
    fail(`${fieldName} must be a non-empty string.`);
  }

}

function requireStringList(value: unknown, fieldName: string): asserts value is string[] {
  if (!Array.isArray(value) || value.length > MAX_KEYWORDS || value.some((item) => typeof item !== "string")) {
    fail(`${fieldName} must be a list of at most ${MAX_KEYWORDS} strings.`);
  }

  for (const item of value) {
    requireString(item, `${fieldName} entry`);
  }
}

function requireOptionalString(value: unknown, fieldName: string): void {
  if (value !== null) {
    requireString(value, fieldName);
  }
}

function validateItemFields(input: Record<string, unknown>, dateField: "dateLost" | "dateFound", locationField: "locationLost" | "locationFound"): void {
  requireString(input.itemName, "itemName");
  requireString(input.category, "category");
  requireString(input.description, "description", true);
  requireString(input.color, "color", true);
  requireString(input.brand, "brand", true);
  requireString(input[dateField], dateField, true);
  requireString(input[locationField], locationField, true);
  requireOptionalString(input.imageUrl, "imageUrl");
  requireStringList(input.keywords, "keywords");
}

function validateId(id: unknown, fieldName: string): asserts id is string {
  requireString(id, fieldName);
}

function validateStatus(status: unknown, fieldName: string): void {
  if (!ITEM_STATUSES.includes(status as LostItemStatus | FoundItemStatus)) {
    fail(`${fieldName} is not a valid item status.`);
  }
}

export function validateLostItemId(itemId: unknown): asserts itemId is string {
  validateId(itemId, "itemId");
}

export function validateFoundItemId(itemId: unknown): asserts itemId is string {
  validateId(itemId, "itemId");
}

export function validateCreateLostItem(input: unknown): asserts input is CreateLostItemInput {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    fail("Lost item input must be an object.");
  }
  validateItemFields(input as Record<string, unknown>, "dateLost", "locationLost");
  const mode = (input as Record<string, unknown>).reviewMode;
  if (mode !== undefined && mode !== "admin" && mode !== "finder") fail("Choose administrator or finder verification.");
}

export function validateCreateFoundItem(input: unknown): asserts input is CreateFoundItemInput {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    fail("Found item input must be an object.");
  }
  validateItemFields(input as Record<string, unknown>, "dateFound", "locationFound");
}

function validateUpdateInput(input: unknown, dateField: "dateLost" | "dateFound", locationField: "locationLost" | "locationFound", label: string): void {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    fail(`${label} update must be an object.`);
  }

  const fields = input as Record<string, unknown>;
  const allowedFields = new Set(["itemName", "category", "description", "color", "brand", dateField, locationField, "imageUrl", "keywords"]);
  const suppliedFields = Object.keys(fields);
  if (suppliedFields.length === 0 || suppliedFields.some((field) => !allowedFields.has(field))) {
    fail(`${label} update contains no valid mutable fields.`);
  }

  if ("itemName" in fields) requireString(fields.itemName, "itemName");
  if ("category" in fields) requireString(fields.category, "category");
  if ("description" in fields) requireString(fields.description, "description", true);
  if ("color" in fields) requireString(fields.color, "color", true);
  if ("brand" in fields) requireString(fields.brand, "brand", true);
  if (dateField in fields) requireString(fields[dateField], dateField, true);
  if (locationField in fields) requireString(fields[locationField], locationField, true);
  if ("imageUrl" in fields) requireOptionalString(fields.imageUrl, "imageUrl");
  if ("keywords" in fields) requireStringList(fields.keywords, "keywords");
}

export function validateUpdateLostItem(input: unknown): asserts input is UpdateLostItemInput {
  validateUpdateInput(input, "dateLost", "locationLost", "Lost item");
}

export function validateUpdateFoundItem(input: unknown): asserts input is UpdateFoundItemInput {
  validateUpdateInput(input, "dateFound", "locationFound", "Found item");
}

export function validateLostItemStatus(status: unknown): asserts status is LostItemStatus {
  validateStatus(status, "status");
}

export function validateFoundItemStatus(status: unknown): asserts status is FoundItemStatus {
  validateStatus(status, "status");
}
