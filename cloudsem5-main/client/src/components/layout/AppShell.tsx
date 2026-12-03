import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "./Sidebar.js";
import Topbar from "./Topbar.js";

type AppShellProps = {
  children: ReactNode;
};

export default function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const location = useLocation();
  useEffect(() => setSidebarOpen(false), [location.key]);
  useEffect(() => {
    if (!sidebarOpen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setSidebarOpen(false); };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [sidebarOpen]);

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="app-shell">
      <Sidebar />

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-label="Close navigation"
        />
      )}

      <div className={`mobile-sidebar${sidebarOpen ? " open" : ""}`} inert={!sidebarOpen} onClick={(event) => { if ((event.target as HTMLElement).closest("a")) closeSidebar(); }}>
        <Sidebar />
      </div>

      <div className="app-main">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}