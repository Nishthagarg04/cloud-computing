import {
  Activity,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Shield,
  Users,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.js";

export default function AdminSidebar() {
  const { user, signOut } = useAuth();

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-brand">
        <div className="admin-sidebar-brand-icon">
          <Shield size={22} />
        </div>

        <div>
          <strong>College Lost & Found</strong>
          <span>Administration</span>
        </div>
      </div>

      <nav
        className="admin-sidebar-navigation"
        aria-label="Administrator navigation"
      >
        <NavLink
          to="/admin"
          end
          className={({ isActive }) =>
            `admin-sidebar-link${isActive ? " active" : ""}`
          }
        >
          <LayoutDashboard size={19} />
          <span>Admin Dashboard</span>
        </NavLink>

                <NavLink
          to="/admin"
          className="admin-sidebar-link"
        >
          <ClipboardCheck size={19} />
          <span>Claim Review</span>
        </NavLink>

        <NavLink
          to="/admin/users"
          end
          className={({ isActive }) =>
            `admin-sidebar-link${isActive ? " active" : ""}`
          }
        >
          <Users size={19} />
          <span>User Management</span>
        </NavLink>

        <a
          href="/admin#activity"
          className="admin-sidebar-link"
        >
          <Activity size={19} />
          <span>Admin Activity</span>
        </a>
      </nav>

      <div className="admin-sidebar-bottom">
        <div className="admin-sidebar-user">
          <div className="admin-sidebar-avatar">
            {(user?.displayName ?? user?.email ?? "A")
              .charAt(0)
              .toUpperCase()}
          </div>

          <div className="admin-sidebar-user-info">
            <strong>{user?.displayName ?? "Administrator"}</strong>
            <span>{user?.email ?? "Signed in"}</span>
          </div>
        </div>

        <button
          type="button"
          className="admin-sidebar-signout"
          onClick={() => void signOut()}
        >
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}