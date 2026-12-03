import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const emulators = env.VITE_USE_FIREBASE_EMULATORS;
  if (command === "serve" && emulators !== "true") throw Error("Development requires VITE_USE_FIREBASE_EMULATORS=true.");
  if (command === "build" && mode === "production") {
    if (emulators === "true") throw Error("Production cannot use Firebase emulators.");
    if (env.VITE_FIREBASE_PROJECT_ID?.startsWith("demo-") || /localhost|127\.0\.0\.1/.test(env.VITE_FIREBASE_AUTH_DOMAIN ?? "")) throw Error("Production cannot use Firebase emulator configuration.");
  } else if (command === "build" && emulators !== "true") throw Error("Non-production builds require emulators.");
  return { plugins: [react()] };
});
