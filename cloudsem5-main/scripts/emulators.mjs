import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(new URL("../node_modules/firebase-tools/lib/bin/firebase.js", import.meta.url));
const project = JSON.parse(readFileSync(new URL("../.firebaserc", import.meta.url), "utf8")).projects.default;
const args = [cli, "emulators:start", "--project", project, "--export-on-exit=emulator-data"];
if (existsSync(new URL("../emulator-data/firebase-export-metadata.json", import.meta.url))) args.push("--import=emulator-data");
const emulator = spawn(process.execPath, args, { cwd: root, stdio: ["inherit", "pipe", "inherit"], windowsHide: true });
let timer, saving = false, stopping = false;
let output = "";
function save() {
  if (saving || stopping) return;
  saving = true;
  const exporter = spawn(process.execPath, [cli, "emulators:export", "emulator-data", "--force", "--project", project], { cwd: root, stdio: "ignore", windowsHide: true });
  exporter.on("error", error => { saving = false; console.error("Local data autosave failed:", error.message); });
  exporter.on("exit", code => {
    saving = false;
    console.log(code === 0 ? "Local emulator data saved." : "Local autosave failed. Run npm run emulators:save before stopping.");
  });
}
emulator.stdout.on("data", chunk => {
  process.stdout.write(chunk);
  output = (output + chunk.toString()).slice(-4000);
  if (!timer && output.includes("All emulators ready")) {
    timer = setInterval(save, 60_000);
    console.log("Local accounts and reports autosave every 60 seconds. Use Ctrl+C for a final export.");
  }
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  stopping = true;
  clearInterval(timer);
  // Windows sends console Ctrl+C to both processes; Unix needs forwarding.
  if (process.platform !== "win32") emulator.kill(signal);
});
emulator.on("error", error => { console.error(error.message); process.exitCode = 1; });
emulator.on("exit", code => { clearInterval(timer); process.exitCode = code ?? 1; });
