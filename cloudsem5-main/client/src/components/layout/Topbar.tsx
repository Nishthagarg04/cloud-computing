import { Link } from "react-router-dom";
import { Bell, Menu } from "lucide-react";
import { useAuth } from "../../context/AuthContext.js";
import { demoCounts } from "../../pages/Preview/demoData.js";

type TopbarProps = {
  onMenuClick: () => void;
};

export default function Topbar({ onMenuClick }: TopbarProps) {
  const { user } = useAuth();

  const displayName =
    user?.displayName?.trim() ||
    user?.email?.split("@")[0] ||
    "Student";

  return (
    <header className="topbar">
      <button
        type="button"
        className="mobile-menu-button"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu size={22} />
      </button>

      <div className="topbar-title">
        <span>College Lost & Found</span>
      </div>

      <div className="topbar-actions">
        <Link
          to="/notifications"
          className="notification-button"
          aria-label={`Notifications (${demoCounts.unreadNotifications} unread)`}
        >
          <Bell size={20} />
          {demoCounts.unreadNotifications > 0 && (
            <span className="notification-count">{demoCounts.unreadNotifications}</span>
          )}
        </Link>

        <div className="topbar-user">
          <div className="topbar-avatar">
            {displayName.charAt(0).toUpperCase()}
          </div>

          <div className="topbar-user-info">
            <strong>{displayName}</strong>
            <span>Student</span>
          </div>
        </div>
      </div>
    </header>
  );
}