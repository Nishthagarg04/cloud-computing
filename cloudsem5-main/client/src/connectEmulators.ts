import { connectAuthEmulator, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, type Firestore } from "firebase/firestore";
import { connectFunctionsEmulator, type Functions } from "firebase/functions";

export type EmulatorConnections = {
  auth: Auth;
  firestore: Firestore;
  functions: Functions;
};

let emulatorsConnected = false;

/** Connect only when the caller explicitly enables local emulator mode. Idempotent. */
export function connectLocalEmulators(
  connections: EmulatorConnections,
  enabled: boolean,
): void {
  if (!enabled || emulatorsConnected) {
    return;
  }

  connectAuthEmulator(connections.auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(connections.firestore, "127.0.0.1", 8083);
  connectFunctionsEmulator(connections.functions, "127.0.0.1", 5001);
  emulatorsConnected = true;
}
