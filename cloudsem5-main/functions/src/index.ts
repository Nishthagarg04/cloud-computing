import { initializeApp } from "firebase-admin/app";
import { getApps } from "firebase-admin/app";
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import { ensureUserProfile } from "./profiles.js";
import { setAdministratorRole } from "./roles.js";
import {
  onLostItemCreated,
  onFoundItemCreated,
  onLostItemUpdated,
  onFoundItemUpdated,
} from "./matchingTriggers.js";
import { onMatchCreated } from "./notificationTriggers.js";

if (getApps().length === 0) {
  initializeApp();
}

/**
 * A deliberately small endpoint used only to verify the local Functions setup.
 * Application behaviour begins in a later phase.
 */
export const healthCheck = onRequest({ cors: false }, (_request, response) => {
  response.status(200).json({ status: "ok", service: "cloud-functions" });
});

/** Creates a first-login profile from the authoritative Firebase Auth record. */
export const initializeProfile = onCall(async (request) => {
  if (request.auth === undefined) {
    throw new HttpsError("unauthenticated", "Authentication is required.");
  }

  return ensureUserProfile(request.auth.uid);
});

/** Assigns or removes the admin custom claim; callers must already be admins. */
export const setAdministrator = onCall(async (request) => {
  if (request.auth?.token.admin !== true) {
    throw new HttpsError("permission-denied", "Administrator privileges are required.");
  }

  const { uid, isAdmin } = request.data ?? {};
  if (typeof uid !== "string" || uid.length === 0 || uid.length > 128 || uid.includes("/") || typeof isAdmin !== "boolean") {
    throw new HttpsError(
      "invalid-argument",
      "Expected a non-empty uid and a boolean isAdmin value.",
    );
  }

  return setAdministratorRole(uid, isAdmin, request.auth.uid);
});

export { onLostItemCreated, onFoundItemCreated, onLostItemUpdated, onFoundItemUpdated, onMatchCreated };
export { submitClaim, reviewItemClaim, confirmItemReturn, reportClaimDispute } from "./claims.js";



export { uploadReportImage } from "./images.js";

export { syncMyConversations, saveContactPreferences, getChatContact, sendChatMessage } from "./chat.js";
export { onClaimReviewNeeded } from "./claimNotifications.js";
