import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  FileCheck2,
  Link2,
  PackageCheck,
  Search,
  ShieldAlert,
} from "lucide-react";
import { auth, db } from "../../firebase.js";
import {
  getMyNotifications,
  markNotificationRead,
} from "../../services/firestore/notifications.js";
import type { Notification } from "../../types/notification.js";

function formatDate(value: Notification["createdAt"]) {
  if (!value) {
    return "Date not available";
  }

  const date = value.toDate();

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: Notification["createdAt"]) {
  if (!value) {
    return "";
  }

  return value.toDate().toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getNotificationIcon(type: Notification["type"]) {
  switch (type) {
    case "MATCH_FOUND":
      return <Link2 size={22} />;

    case "CLAIM_APPROVED":
      return <CheckCircle2 size={22} />;

    case "CLAIM_REJECTED":
      return <ShieldAlert size={22} />;

    case "MORE_PROOF_REQUIRED":
      return <FileCheck2 size={22} />;

    case "ITEM_RETURNED":
      return <PackageCheck size={22} />;

    default:
      return <Bell size={22} />;
  }
}

function getNotificationClass(type: Notification["type"]) {
  switch (type) {
    case "MATCH_FOUND":
      return "notification-match";

    case "CLAIM_APPROVED":
      return "notification-approved";

    case "CLAIM_REJECTED":
      return "notification-rejected";

    case "MORE_PROOF_REQUIRED":
      return "notification-proof";

    case "ITEM_RETURNED":
      return "notification-returned";

    default:
      return "";
  }
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<
    Notification[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  async function loadNotifications() {
    setLoading(true);
    setError(null);

    try {
      const result = await getMyNotifications(db, auth);
      setNotifications(result);
    } catch (err) {
      console.error(err);
      setError("Unable to load your notifications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadNotifications();
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications],
  );

  const filteredNotifications = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return notifications.filter((notification) => {
      if (filter === "unread" && notification.read) {
        return false;
      }

      if (filter === "read" && !notification.read) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return [
        notification.title,
        notification.message,
        notification.type,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [notifications, search, filter]);

  async function handleNotificationClick(
    notification: Notification,
  ) {
    if (notification.read) {
      return;
    }

    try {
      await markNotificationRead(db, notification.id);

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, read: true }
            : item,
        ),
      );
    } catch (err) {
      console.error(err);
      setError("Unable to mark the notification as read.");
    }
  }

  return (
    <section className="page-section notifications-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Stay updated</p>

          <h1>Notifications</h1>

          <p className="page-description">
            Stay informed about matches, claims, and returned items.
          </p>
        </div>

        {unreadCount > 0 && (
          <div className="notification-count">
            {unreadCount} unread
          </div>
        )}
      </div>

      <div className="notifications-toolbar">
        <div className="search-field">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search notifications..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="all">All notifications</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      {error && <div className="page-error">{error}</div>}

      {loading ? (
        <div className="empty-state">
          <div className="loading-spinner" />
          <p>Loading your notifications...</p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Bell size={28} />
          </div>

          <h2>
            {notifications.length === 0
              ? "No notifications yet"
              : "No matching notifications"}
          </h2>

          <p>
            {notifications.length === 0
              ? "Updates about matches and claims will appear here."
              : "Try changing your search or notification filter."}
          </p>
        </div>
      ) : (
        <div className="notifications-list">
          {filteredNotifications.map((notification) => (
            <button
              type="button"
              className={`notification-card ${
                notification.read ? "notification-read" : "notification-unread"
              }`}
              key={notification.id}
              onClick={() => void handleNotificationClick(notification)}
            >
              <div
                className={`notification-icon ${getNotificationClass(
                  notification.type,
                )}`}
              >
                {getNotificationIcon(notification.type)}
              </div>

              <div className="notification-content">
                <div className="notification-heading">
                  <div>
                    <p className="notification-type">
                      {notification.type.replaceAll("_", " ")}
                    </p>

                    <h2>{notification.title}</h2>
                  </div>

                  {!notification.read && (
                    <span className="notification-unread-dot" />
                  )}
                </div>

                <p className="notification-message">
                  {notification.message}
                </p>

                <div className="notification-meta">
                  <span>
                    {formatDate(notification.createdAt)}
                  </span>

                  <span>
                    {formatTime(notification.createdAt)}
                  </span>

                  {notification.relatedItemId && (
                    <span>
                      Item: {notification.relatedItemId}
                    </span>
                  )}
                </div>
              </div>

              {!notification.read && (
                <div className="notification-read-hint">
                  <Check size={15} />
                  Mark read
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}