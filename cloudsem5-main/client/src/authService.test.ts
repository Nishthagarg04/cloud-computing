import assert from "node:assert/strict";
import test from "node:test";
import { createAuthService, DEMO_EMAIL } from "./authService.js";

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

test("sign-up creates a local account and sign-in restores its session", async () => {
  const storage = createMemoryStorage();
  const auth = createAuthService(storage);
  const states: (string | null)[] = [];
  auth.onStateChanged((user) => states.push(user?.email ?? null));

  await assert.rejects(auth.signIn(DEMO_EMAIL, "nishtha"), /sign up/i);
  const signedUpUser = await auth.signUp(DEMO_EMAIL, "nishtha");
  assert.equal(signedUpUser.email, DEMO_EMAIL);
  assert.equal(auth.currentUser?.uid, "local-student");

  await auth.signOut();
  assert.equal(auth.currentUser, null);
  const signedInUser = await auth.signIn(DEMO_EMAIL, "nishtha");
  assert.equal(signedInUser.email, DEMO_EMAIL);
  assert.deepEqual(states, [null, DEMO_EMAIL, null, DEMO_EMAIL]);
});

test("local sign-up rejects credentials other than the configured account", async () => {
  const auth = createAuthService(createMemoryStorage());
  await assert.rejects(
    auth.signUp("someone@example.com", "wrong-password"),
    /email or password is incorrect/i,
  );
});
