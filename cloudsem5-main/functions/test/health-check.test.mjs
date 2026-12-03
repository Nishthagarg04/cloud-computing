import assert from "node:assert/strict";
import test from "node:test";

test("compiled functions module exports healthCheck", async () => {
  const functions = await import("../lib/index.js");
  assert.equal(typeof functions.healthCheck, "function");
});
