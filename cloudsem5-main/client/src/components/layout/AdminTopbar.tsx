import { Menu, Shield } from "lucide-react";
import { useAuth } from "../../context/AuthContext.js";

type AdminTopbarProps = {
  onMenuClick: () => void;
};

export default function AdminTopbar({
  onMenuClick,
}: AdminTopbarProps) {
  const { user } = useAuth();

  const displayName =
    user?.displayName?.trim() ||
    user?.email?.split("@")[0] ||
    "Administrator";

  return (
    <header className="admin-topbar">
      <button
        type="button"
        className="admin-mobile-menu-button"
        onClick={onMenuClick}
        aria-label="Open administrator navigation"
      >
        <Menu size={22} />
      </button>

      <div className="admin-topbar-title">
        <Shield size={18} />
        <span>Administration</span>
      </div>

      <div className="admin-topbar-user">
        <div className="admin-topbar-avatar">
          {displayName.charAt(0).toUpperCase()}
        </div>

        <div className="admin-topbar-user-info">
          <strong>{displayName}</strong>
          <span>Administrator</span>
        </div>
      </div>
    </header>
  );
}
