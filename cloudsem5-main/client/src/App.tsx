import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext.js";
import AppShell from "./components/layout/AppShell.js";
import DemoFeaturePage from "./pages/Preview/DemoFeaturePage.js";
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
        <Route path="browse" element={<DemoFeaturePage section="browse" />} />
        <Route path="messages" element={<DemoFeaturePage section="messages" />} />
        <Route path="lost" element={<DemoFeaturePage section="lost" />} />
        <Route path="found" element={<DemoFeaturePage section="found" />} />
        <Route path="claims" element={<DemoFeaturePage section="claims" />} />
        <Route path="matches" element={<DemoFeaturePage section="matches" />} />
        <Route path="notifications" element={<DemoFeaturePage section="notifications" />} />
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
