import type { Auth } from "firebase/auth";

export type AuthorizationContext = {
  readonly isAuthenticated: boolean;
  readonly uid: string | null;
  readonly isAdmin: boolean;
};

const unauthenticatedContext: AuthorizationContext = {
  isAuthenticated: false,
  uid: null,
  isAdmin: false,
};

/**
 * Reads the current Auth identity and custom claims without changing Auth or Firestore state.
 * Firestore Rules remain the authoritative authorization boundary.
 */
export async function getAuthorizationContext(
  auth: Pick<Auth, "currentUser">,
): Promise<AuthorizationContext> {
  const user = auth.currentUser;
  if (!user) {
    return unauthenticatedContext;
  }

  const tokenResult = await user.getIdTokenResult();
  return {
    isAuthenticated: true,
    uid: user.uid,
    isAdmin: tokenResult.claims.admin === true,
  };
}
