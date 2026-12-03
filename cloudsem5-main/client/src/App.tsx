const MessagesPage = lazy(() => import("./pages/Messages/MessagesPage.js"));
import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.js";
import AppShell from "./components/layout/AppShell.js";
const LoginPage = lazy(() => import("./pages/Login/LoginPage.js"));
const DashboardPage = lazy(() => import("./pages/Dashboard/DashboardPage.js"));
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

function OfflineFeaturePage({ title }: { title: string }) {
  return (
    <section className="page-section placeholder-page">
      <p className="eyebrow">Preview mode</p>
      <h1>{title}</h1>
      <p>
        This page is connected to the app navigation, but its database-backed
        data and actions are disabled in this deployment.
      </p>
      <div className="empty-state">
        <h2>No data available</h2>
        <p>
          This preview does not use a database, so there is no information to
          display or update here.
        </p>
      </div>
    </section>
  );
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== "admin") {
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
      <Route element={<AppShell><Outlet /></AppShell>}>
        <Route index element={<DashboardPage />} />
        <Route path="browse" element={<OfflineFeaturePage title="Browse reports" />} />
        <Route path="messages" element={<OfflineFeaturePage title="Messages & contact" />} />
        <Route path="lost" element={<OfflineFeaturePage title="Lost Items" />} />
        <Route path="found" element={<OfflineFeaturePage title="Found Items" />} />
        <Route path="claims" element={<OfflineFeaturePage title="My Claims" />} />
        <Route path="matches" element={<OfflineFeaturePage title="Matches" />} />
        <Route path="notifications" element={<OfflineFeaturePage title="Notifications" />} />
      </Route>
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
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></Suspense>
  );
}

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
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
