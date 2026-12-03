import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const emulators = env.VITE_USE_FIREBASE_EMULATORS;
  if (command === "serve" && emulators !== "true") throw Error("Development requires VITE_USE_FIREBASE_EMULATORS=true.");
  if (command === "build" && mode === "production") {
    if (emulators !== "false") throw Error("Production requires explicit VITE_USE_FIREBASE_EMULATORS=false. Use build:emulator for local artifacts.");
    const required = ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"];
    for (const name of required) if (!env[`VITE_FIREBASE_${name}`]) throw Error(`Missing VITE_FIREBASE_${name}`);
    if (env.VITE_FIREBASE_PROJECT_ID.startsWith("demo-") || /localhost|127\.0\.0\.1/.test(env.VITE_FIREBASE_AUTH_DOMAIN)) throw Error("Production must use a real Firebase project and authorized domain.");
  } else if (command === "build" && emulators !== "true") throw Error("Non-production builds require emulators.");
  return { plugins: [react()] };
});
