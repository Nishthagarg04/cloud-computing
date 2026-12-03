import { useState, type ReactNode } from "react";
import AdminSidebar from "./AdminSidebar.js";
import AdminTopbar from "./AdminTopbar.js";

type AdminShellProps = {
  children: ReactNode;
};

export default function AdminShell({
  children,
}: AdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function closeSidebar() {
    setSidebarOpen(false);
  }

  return (
    <div className="admin-app-shell">
      <AdminSidebar />

      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          onClick={closeSidebar}
          aria-label="Close administrator navigation"
        />
      )}

      <div
        className={`admin-mobile-sidebar${
          sidebarOpen ? " open" : ""
        }`}
      >
        <AdminSidebar />
      </div>

      <div className="admin-app-main">
        <AdminTopbar
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="admin-page-content">{children}</main>
      </div>
    </div>
  );
}