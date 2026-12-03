import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { createHash, randomUUID } from "node:crypto";
import { defineSecret, defineString } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const cloud = defineString("CLOUDINARY_CLOUD_NAME", { default: "" });
const key = defineSecret("CLOUDINARY_API_KEY");
const secret = defineSecret("CLOUDINARY_API_SECRET");
const MAX_BYTES = 3 * 1024 * 1024;

export function decodeImage(data: unknown): { bytes: Buffer; mime: string } {
  if (typeof data !== "string" || data.length > MAX_BYTES * 4 / 3 + 100) {
    throw new HttpsError("invalid-argument", "Choose an image no larger than 3 MB.");
  }
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!match) throw new HttpsError("invalid-argument", "Choose a JPEG, PNG or WebP image.");
  const bytes = Buffer.from(match[2]!, "base64");
  const mime = match[1]!;
  const valid = mime === "image/jpeg" ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
    : mime === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!valid || bytes.length > MAX_BYTES) throw new HttpsError("invalid-argument", "Invalid image or image exceeds 3 MB.");
  return { bytes, mime };
}

export const uploadReportImage = onCall({ secrets: [key, secret], timeoutSeconds: 60, maxInstances: 5 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to upload a photo.");
  const { bytes, mime } = decodeImage(request.data?.image);
  const name = cloud.value();
  if (!/^[a-zA-Z0-9_-]+$/.test(name) || !key.value() || !secret.value()) {
    throw new HttpsError("failed-precondition", "Photo uploads are not configured yet. You can submit your report without a photo.");
  }
  const uploadId = randomUUID(), publicId = `college-reports/${uploadId}`;
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const asset = await reserveImageUpload(request.auth.uid, publicId, name, sha256);
  try {
    const result = await uploadImageToProvider(bytes, mime, name, key.value(), secret.value(), publicId);
    await asset.update({ imageUrl: result.imageUrl, status: "ready", updatedAt: FieldValue.serverTimestamp() });
    return result;
  } catch (error) {
    // Keep the predetermined public ID: a network timeout can hide a successful upload.
    await asset.update({ status: "uncertain", updatedAt: FieldValue.serverTimestamp() });
    throw error;
  }
});

/** Twenty attempts/day (at most 60 MB), one every 10 seconds. Failures count to
 * prevent provider-error loops; limits are configurable here and tested centrally.
 */
export function nextUploadLimit(previous: Record<string, unknown> | undefined, now: number) {
  const day = Math.floor(now / 86400000);
  const count = previous?.day === day && typeof previous.count === "number" ? previous.count : 0;
  if ((typeof previous?.lastAt === "number" && now - previous.lastAt < 10000) || count >= 20) {
    throw new HttpsError("resource-exhausted", "Photo upload limit reached. Wait before retrying; the daily allowance resets at midnight UTC.");
  }
  return { day, count: count + 1, lastAt: now };
}

export async function uploadImageToProvider(bytes: Buffer, mime: string, name: string, apiKey: string, apiSecret: string, publicId: string) {
  const body = new FormData();
  body.set("file", new Blob([new Uint8Array(bytes)], { type: mime }), "report-image");
  body.set("public_id", publicId);
  body.set("overwrite", "false");
  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${name}/image/upload`, {
      method: "POST", body,
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}` },
      signal: AbortSignal.timeout(45000),
    });
    const result = await response.json() as { secure_url?: string };
    if (!response.ok || !result.secure_url?.startsWith(`https://res.cloudinary.com/${name}/image/upload/`)) throw new Error("Upload failed");
    return { imageUrl: result.secure_url };
  } catch {
    throw new HttpsError("unavailable", "Photo upload failed. Please try again or submit without a photo.");
  }
}

export function assetIdFromImageUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const match = /\/college-reports\/([a-f0-9-]{36})(?:\.[a-z0-9]+)?(?:[?#]|$)/i.exec(url.trim());
  return match ? match[1]!.toLowerCase() : null;
}

export async function reserveImageUpload(uid: string, publicId: string, name: string, sha256?: string) {
  const db = getFirestore(), asset = db.doc(`imageAssets/${publicId.split("/").at(-1)!}`);
  await db.runTransaction(async tx => {
    if ((await tx.get(db.doc("mediaMaintenance/current"))).get("locked") === true) throw new HttpsError("unavailable", "Photo maintenance is in progress.");
    const ref = db.doc(`uploadLimits/${uid}`), previous = await tx.get(ref);
    const next = nextUploadLimit(previous.data(), Date.now());
    tx.set(ref, next);
    tx.create(asset, { ownerId: uid, publicId, cloud: name, ...(sha256 ? { sha256 } : {}), status: "uploading", createdAt: FieldValue.serverTimestamp() });
  });
  return asset;
}
