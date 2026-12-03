import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DEMO_EMAIL } from "../../authService.js";
import { useAuth } from "../../context/AuthContext.js";

type AuthMode = "sign-in" | "sign-up";

export default function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (mode === "sign-up") {
        await signUp(email, password);
      } else {
        await signIn(email, password);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to authenticate.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <div className="login-icon">
            <Search size={30} strokeWidth={2.4} />
          </div>

          <h1>College Lost &amp; Found</h1>

          <p>
            A smart platform for reporting, finding, and reclaiming lost
            belongings on campus.
          </p>
        </div>

        <h2>{mode === "sign-up" ? "Create your account" : "Welcome back"}</h2>
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <button
            type="submit"
            className="google-login-button"
            disabled={submitting}
          >
            {submitting
              ? "Please wait..."
              : mode === "sign-up"
                ? "Sign up"
                : "Sign in"}
          </button>
        </form>

        {error && <p className="login-error" role="alert">{error}</p>}

        <p className="login-footer">
          {mode === "sign-up" ? "Already registered?" : "New to College Lost & Found?"}{" "}
          <button
            type="button"
            className="login-mode-button"
            onClick={() => {
              setError(null);
              setMode(mode === "sign-up" ? "sign-in" : "sign-up");
            }}
          >
            {mode === "sign-up" ? "Sign in" : "Sign up"}
          </button>
        </p>
      </section>
    </main>
  );
}
