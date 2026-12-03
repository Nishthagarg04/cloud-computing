import assert from "node:assert/strict";
import test from "node:test";
import { getAuthorizationContext } from "./authorizationContext.js";

function mockAuth(user: { uid: string; claims?: Record<string, unknown> } | null) {
  return {
    currentUser: user
      ? {
          uid: user.uid,
          getIdTokenResult: async () => ({ claims: user.claims ?? {} }),
        }
      : null,
  } as never;
}

test("returns an unauthenticated context without a current user", async () => {
  assert.deepEqual(await getAuthorizationContext(mockAuth(null)), {
    isAuthenticated: false,
    uid: null,
    isAdmin: false,
  });
});

test("returns the authenticated normal user's UID", async () => {
  assert.deepEqual(await getAuthorizationContext(mockAuth({ uid: "student-1" })), {
    isAuthenticated: true,
    uid: "student-1",
    isAdmin: false,
  });
});

test("detects the administrator custom claim", async () => {
  assert.deepEqual(
    await getAuthorizationContext(mockAuth({ uid: "admin-1", claims: { admin: true } })),
    {
      isAuthenticated: true,
      uid: "admin-1",
      isAdmin: true,
    },
  );
});

test("does not treat a false admin claim as administrator", async () => {
  const context = await getAuthorizationContext(
    mockAuth({ uid: "student-2", claims: { admin: false } }),
  );
  assert.equal(context.isAdmin, false);
});

test("missing or undefined admin claims are not administrator access", async () => {
  const missing = await getAuthorizationContext(mockAuth({ uid: "student-3" }));
  const undefinedClaim = await getAuthorizationContext(
    mockAuth({ uid: "student-4", claims: { admin: undefined } }),
  );
  assert.equal(missing.isAdmin, false);
  assert.equal(undefinedClaim.isAdmin, false);
});
