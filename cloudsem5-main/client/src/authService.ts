export type LocalUser = {
  uid: string;
  email: string;
  displayName: string;
  photoURL: null;
  role: "student" | "admin";
};

type AuthStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DEMO_EMAIL = "nishthagarg0409@gmail.com";
const DEMO_PASSWORD = "nishtha";
const ACCOUNT_KEY = "college-lost-found-account";
const SESSION_KEY = "college-lost-found-session";

const user: LocalUser = {
  uid: "local-student",
  email: DEMO_EMAIL,
  displayName: "Nishtha Garg",
  photoURL: null,
  role: "student",
};

export type AuthService = {
  readonly currentUser: LocalUser | null;
  onStateChanged(listener: (user: LocalUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<LocalUser>;
  signUp(email: string, password: string): Promise<LocalUser>;
  signOut(): Promise<void>;
};

export function createAuthService(storage: AuthStorage): AuthService {
  const listeners = new Set<(user: LocalUser | null) => void>();
  const currentUser = () =>
    storage.getItem(SESSION_KEY) === DEMO_EMAIL ? user : null;
  const notify = () => {
    const nextUser = currentUser();
    listeners.forEach((listener) => listener(nextUser));
  };

  function validateCredentials(email: string, password: string) {
    if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
      throw new Error("The email or password is incorrect.");
    }
  }

  return {
    get currentUser() {
      return currentUser();
    },
    onStateChanged(listener) {
      listeners.add(listener);
      listener(currentUser());
      return () => listeners.delete(listener);
    },
    async signIn(email, password) {
      validateCredentials(email, password);
      if (storage.getItem(ACCOUNT_KEY) !== "registered") {
        throw new Error("Please sign up before signing in.");
      }
      storage.setItem(SESSION_KEY, DEMO_EMAIL);
      notify();
      return user;
    },
    async signUp(email, password) {
      validateCredentials(email, password);
      storage.setItem(ACCOUNT_KEY, "registered");
      storage.setItem(SESSION_KEY, DEMO_EMAIL);
      notify();
      return user;
    },
    async signOut() {
      storage.removeItem(SESSION_KEY);
      notify();
    },
  };
}

const browserStorage: AuthStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};

export const authService = createAuthService(browserStorage);
