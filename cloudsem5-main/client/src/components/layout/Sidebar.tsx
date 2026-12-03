import {
  Bell,
  MessageCircle,
  ClipboardList,
  FileSearch,
  FolderSearch,
  Home,
  Link2,
  LogOut,
  Shield,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.js";

const navigation = [
  { label: "Messages & contact", path: "/messages", icon: MessageCircle },
  {
    label: "Browse reports",
    path: "/browse",
    icon: FileSearch,
  },
  {
    label: "Dashboard",
    path: "/",
    icon: Home,
  },
  {
    label: "Lost Items",
    path: "/lost",
    icon: FolderSearch,
  },
  {
    label: "Found Items",
    path: "/found",
    icon: FileSearch,
  },
  {
    label: "My Claims",
    path: "/claims",
    icon: ClipboardList,
  },
  {
    label: "Matches",
    path: "/matches",
    icon: Link2,
  },
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
];

export default function Sidebar() {
  const { user, signOut } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkAdminAccess() {
      if (!user) {
        if (active) {
          setIsAdmin(false);
        }
        return;
      }

      try {
        const tokenResult = await user.getIdTokenResult();

        if (active) {
          setIsAdmin(tokenResult.claims.admin === true);
        }
      } catch (error) {
        console.error("Unable to verify administrator navigation access.", error);

        if (active) {
          setIsAdmin(false);
        }
      }
    }

    void checkAdminAccess();

    return () => {
      active = false;
    };
  }, [user]);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          <FileSearch size={22} />
        </div>

        <div>
          <strong>College Lost & Found</strong>
          <span>Smart campus recovery</span>
        </div>
      </div>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `sidebar-link${isActive ? " active" : ""}`
              }
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        {isAdmin && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `sidebar-link${isActive ? " active" : ""}`
            }
          >
            <Shield size={19} />
            <span>Admin</span>
          </NavLink>
        )}

        <div className="sidebar-user">
          <div className="sidebar-avatar">
            {(user?.displayName ?? user?.email ?? "U")
              .charAt(0)
              .toUpperCase()}
          </div>

          <div className="sidebar-user-info">
            <strong>{user?.displayName ?? "Student"}</strong>
            <span>{user?.email ?? "Signed in"}</span>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-signout"
          onClick={() => void signOut()}
        >
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
