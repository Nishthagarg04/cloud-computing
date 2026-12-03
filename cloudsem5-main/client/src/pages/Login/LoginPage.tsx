import { Search } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext.js";

export default function LoginPage() {
  const { signIn } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setSigningIn(true);
    setError(null);

    try {
      await signIn();
    } catch (err) {
      console.error(err);
      setError("Unable to sign in with Google. Please try again.");
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <div className="login-icon">
            <Search size={30} strokeWidth={2.4} />
          </div>

          <h1>College Lost & Found</h1>

          <p>
            A smart platform for reporting, finding, and reclaiming lost
            belongings on campus.
          </p>
        </div>

        <button
          type="button"
          className="google-login-button"
          onClick={handleSignIn}
          disabled={signingIn}
        >
          {signingIn ? "Signing in..." : "Continue with Google"}
        </button>

        {error && <p className="login-error">{error}</p>}

        <p className="login-footer">
          Secure sign-in powered by Google
        </p>
      </section>
    </main>
  );
}