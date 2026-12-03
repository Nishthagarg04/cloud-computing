const MessagesPage = lazy(() => import("./pages/Messages/MessagesPage.js"));
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.js";
import AppShell from "./components/layout/AppShell.js";
const LoginPage = lazy(() => import("./pages/Login/LoginPage.js"));
const DashboardPage = lazy(() => import("./pages/Dashboard/DashboardPage.js"));
const LostItemsPage = lazy(() => import("./pages/LostItems/LostItemsPage.js"));
const FoundItemsPage = lazy(() => import("./pages/FoundItems/FoundItemsPage.js"));
const BrowsePage = lazy(() => import("./pages/Browse/BrowsePage.js"));
const ClaimsPage = lazy(() => import("./pages/Claims/ClaimsPage.js"));
const MatchesPage = lazy(() => import("./pages/Matches/MatchesPage.js"));
const NotificationsPage = lazy(() => import("./pages/Notifications/NotificationsPage.js"));
const UserManagementPage = lazy(() => import("./pages/Admin/UserManagementPage.js"));
const AdminPage = lazy(() => import("./pages/Admin/AdminPage.js"));
import AdminShell from "./components/layout/AdminShell.js";


function LoadingScreen() {
  return (
    <main className="loading-screen">
      <div className="loading-spinner" />
      <p>Preparing your account...</p>
    </main>
  );
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="placeholder-page">
      <p className="eyebrow">Coming next</p>
      <h1>{title}</h1>
      <p>This section will be implemented in the next frontend stage.</p>
    </section>
  );
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkAdminAccess() {
      if (!user) {
        if (active) {
          setIsAdmin(false);
          setChecking(false);
        }
        return;
      }

      try {
        const tokenResult = await user.getIdTokenResult();
        const admin = tokenResult.claims.admin === true;

        if (active) {
          setIsAdmin(admin);
        }
      } catch (error) {
        console.error("Unable to verify administrator access.", error);

        if (active) {
          setIsAdmin(false);
        }
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    void checkAdminAccess();

    return () => {
      active = false;
    };
  }, [user]);

  if (checking) {
    return <LoadingScreen />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

    return (
    <AdminShell>
      {children}
    </AdminShell>
  );
}

function AuthenticatedRoutes() {
  return (
    <Suspense fallback={<LoadingScreen />}><Routes>
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />

      <Route
        path="/admin/users"
        element={
          <AdminRoute>
            <UserManagementPage />
          </AdminRoute>
        }
      />
      <Route
        path="*"
        element={
          <AppShell>
            <Suspense fallback={<LoadingScreen />}><Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/browse" element={<BrowsePage />} />
              <Route path="/messages" element={<MessagesPage />} />

              <Route
                path="/lost"
                element={<LostItemsPage />}
              />

              <Route
                path="/found"
                element={<FoundItemsPage />}
              />

              <Route
                path="/claims"
                element={<ClaimsPage />}
              />

              <Route
                path="/matches"
                element={<MatchesPage />}
              />

              <Route
                path="/notifications"
                element={<NotificationsPage />}
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes></Suspense>
          </AppShell>
        }
      />
    </Routes></Suspense>
  );
}

function AppContent() {
  const { user, loading, error, retryProfile, signOut } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  if (loading) {
    return <LoadingScreen />;
  }

  if (error) {
    return (
      <main className="login-page">
        <section className="login-card">
          <h1>Unable to prepare your account</h1>
          <p role="alert">{error}</p>
          {signOutError && <p role="alert">{signOutError}</p>}
          <button type="button" className="primary-button" onClick={retryProfile}>
            Retry
          </button>
          <button type="button" className="secondary-button" onClick={() => {
            setSignOutError(null);
            void signOut().catch(() => setSignOutError("Unable to sign out. Please try again."));
          }}>
            Sign out
          </button>
        </section>
      </main>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return <AuthenticatedRoutes />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}><AppContent /></Suspense>
    </BrowserRouter>
  );
}
