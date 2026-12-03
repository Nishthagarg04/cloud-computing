import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
} from "firebase/auth";
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
} from "firebase/functions";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

const projectId = process.env.GCLOUD_PROJECT;
if (!projectId || !process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error("Run this test through Firebase Emulator Suite.");
}

const suffix = randomUUID();
const localAuthSecret = `emulator-${randomUUID()}`;
const app = initializeApp(
  { apiKey: "emulator-only", appId: `phase2-${suffix}`, projectId },
  `phase2-${suffix}`,
);
const auth = getAuth(app);
connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, {
  disableWarnings: true,
});
const functions = getFunctions(app);
connectFunctionsEmulator(functions, "127.0.0.1", 5001);

const environment = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: "127.0.0.1",
    port: Number(process.env.FIRESTORE_EMULATOR_HOST.split(":")[1]),
    rules: await readFile(new URL("../../firestore.rules", import.meta.url), "utf8"),
  },
});

try {
  const email = `student-${suffix}@example.test`;
  const credential = await createUserWithEmailAndPassword(auth, email, localAuthSecret);
  const uid = credential.user.uid;

  const initializeProfile = httpsCallable(functions, "initializeProfile");
  assert.deepEqual((await initializeProfile()).data, { created: true });

  const unauthenticated = environment.unauthenticatedContext().firestore();
  const student = environment.authenticatedContext(uid).firestore();
  const otherStudent = environment.authenticatedContext(`other-${suffix}`).firestore();
  const administrator = environment.authenticatedContext(`admin-${suffix}`, { admin: true }).firestore();
  const profileRef = `users/${uid}`;

  await assertFails(getDoc(doc(unauthenticated, profileRef)));
  await assertSucceeds(getDoc(doc(student, profileRef)));
  await assertFails(getDoc(doc(otherStudent, profileRef)));
  await assertSucceeds(getDoc(doc(administrator, profileRef)));
  await assertSucceeds(
    updateDoc(doc(student, profileRef), {
      name: "Updated Student",
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(student, profileRef), {
      role: "admin",
      updatedAt: serverTimestamp(),
    }),
  );

  const setAdministrator = httpsCallable(functions, "setAdministrator");
  await assert.rejects(
    () => setAdministrator({ uid, isAdmin: true }),
    (error) => error.code === "functions/permission-denied",
  );

  const existingEmail = `existing-${suffix}@example.test`;
  const existingCredential = await createUserWithEmailAndPassword(
    auth,
    existingEmail,
    localAuthSecret,
  );
  const existingUid = existingCredential.user.uid;
  await environment.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(`users/${existingUid}`).set({
      uid: existingUid,
      name: "Existing User",
      email: existingEmail,
      photoURL: null,
      role: "admin",
      department: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });
  assert.deepEqual((await initializeProfile()).data, { created: false });
  let existingRole;
  await environment.withSecurityRulesDisabled(async (context) => {
    const existingProfile = await context.firestore().doc(`users/${existingUid}`).get();
    existingRole = existingProfile.data().role;
  });
  assert.equal(existingRole, "admin");
} finally {
  await environment.cleanup();
}
