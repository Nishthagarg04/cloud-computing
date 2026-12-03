import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../firebase.js";
import { Bell, Menu } from "lucide-react";
import { useAuth } from "../../context/AuthContext.js";

type TopbarProps = {
  onMenuClick: () => void;
};

export default function Topbar({ onMenuClick }: TopbarProps) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    setUnread(0);
    if (!user) return;
    return onSnapshot(query(collection(db, "notifications"), where("recipientId", "==", user.uid), where("read", "==", false)),
      snapshot => setUnread(snapshot.size), () => setUnread(0));
  }, [user?.uid]);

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
          aria-label={`Notifications (${unread} unread)`}
        >
          <Bell size={20} />
          {unread > 0 && <span className="notification-dot" />}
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