import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFunctions, type Functions } from "firebase/functions";
import { connectLocalEmulators } from "./connectEmulators.js";

function getEnvVar(key: keyof ImportMetaEnv): string | undefined {
  const value = import.meta.env[key];
  return typeof value === "string" ? value : undefined;
}

const useEmulators = getEnvVar("VITE_USE_FIREBASE_EMULATORS") === "true";
if (import.meta.env.DEV && !useEmulators) throw new Error("Development requires Firebase emulators.");
if (import.meta.env.MODE === "production" && useEmulators) throw new Error("Production cannot use Firebase emulators.");

const apiKey =
  getEnvVar("VITE_FIREBASE_API_KEY") ||
  (useEmulators ? "demo-api-key" : "");

const authDomain =
  getEnvVar("VITE_FIREBASE_AUTH_DOMAIN") ||
  (useEmulators ? "demo-project.firebaseapp.com" : "");

const projectId =
  getEnvVar("VITE_FIREBASE_PROJECT_ID") ||
  (useEmulators ? "lost-and-found-b2b5c" : "");

const storageBucket =
  getEnvVar("VITE_FIREBASE_STORAGE_BUCKET") ||
  (useEmulators ? "demo-project.firebasestorage.app" : "");

const messagingSenderId =
  getEnvVar("VITE_FIREBASE_MESSAGING_SENDER_ID") ||
  (useEmulators ? "1234567890" : "");

const appId =
  getEnvVar("VITE_FIREBASE_APP_ID") ||
  (useEmulators ? "1:1234567890:web:123456" : "");

if (!useEmulators) {
  const missingVars: string[] = [];

  if (!apiKey) missingVars.push("VITE_FIREBASE_API_KEY");
  if (!authDomain) missingVars.push("VITE_FIREBASE_AUTH_DOMAIN");
  if (!projectId) missingVars.push("VITE_FIREBASE_PROJECT_ID");
  if (!storageBucket) missingVars.push("VITE_FIREBASE_STORAGE_BUCKET");
  if (!messagingSenderId) missingVars.push("VITE_FIREBASE_MESSAGING_SENDER_ID");
  if (!appId) missingVars.push("VITE_FIREBASE_APP_ID");

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required Firebase environment configuration: ${missingVars.join(", ")}`,
    );
  }
}

const firebaseConfig = {
  apiKey,
  authDomain,
  projectId,
  storageBucket,
  messagingSenderId,
  appId,
};

export const app: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
export const functions: Functions = getFunctions(app);

connectLocalEmulators(
  { auth, firestore: db, functions },
  useEmulators,
);
