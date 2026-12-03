import assert from "node:assert/strict";

const projectId = process.env.GCLOUD_PROJECT;
if (!projectId) {
  throw new Error("GCLOUD_PROJECT is required; run this through Firebase Emulator Suite.");
}

const response = await fetch(
  `http://127.0.0.1:5001/${projectId}/us-central1/healthCheck`,
);
assert.equal(response.status, 200);
assert.deepEqual(await response.json(), {
  status: "ok",
  service: "cloud-functions",
});
