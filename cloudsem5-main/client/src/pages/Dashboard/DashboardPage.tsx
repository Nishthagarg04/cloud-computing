import { isActionableMatch, isActiveClaim } from "../../services/reportPresentation.js";
import {
  ArrowRight,
  Bell,
  FileCheck,
  FileSearch,
  FolderSearch,
  Link2,
  PackageCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext.js";
import { auth, db } from "../../firebase.js";

import { getMyClaims } from "../../services/firestore/claims.js";
import { getMyFoundItems } from "../../services/firestore/foundItems.js";
import { getMyLostItems } from "../../services/firestore/lostItems.js";
import { getMyMatches } from "../../services/firestore/matches.js";
import { getMyNotifications } from "../../services/firestore/notifications.js";

import type { Claim } from "../../types/claim.js";
import type { FoundItem } from "../../types/foundItem.js";
import type { LostItem } from "../../types/lostItem.js";
import type { Match } from "../../types/match.js";
import type { Notification } from "../../types/notification.js";

type DashboardStats = {
  lost: number;
  found: number;
  matches: number;
  activeClaims: number;
};

type ActivityItem = {
  id: string;
  title: string;
  description: string;
  timestamp: number;
  type: "lost" | "found" | "match" | "claim" | "notification";
};

function getTimestamp(value: unknown): number {
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof value.toMillis === "function"
  ) {
    return value.toMillis();
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  return 0;
}

function formatActivityDate(timestamp: number): string {
  if (!timestamp) {
    return "Recently";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function getClaimActivity(claim: Claim): ActivityItem {
  if (claim.status === "approved") {
    return {
      id: `claim-approved-${claim.id}`,
      title: "Claim approved",
      description: "Your ownership claim was approved.",
      timestamp: getTimestamp(claim.updatedAt),
      type: "claim",
    };
  }

  if (claim.status === "rejected") {
    return {
      id: `claim-rejected-${claim.id}`,
      title: "Claim rejected",
      description: claim.rejectionReason
        ? `Your claim was rejected: ${claim.rejectionReason}`
        : "Your ownership claim was rejected.",
      timestamp: getTimestamp(claim.updatedAt),
      type: "claim",
    };
  }

  if (claim.status === "more_proof_required") {
    return {
      id: `claim-proof-${claim.id}`,
      title: "More proof required",
      description: "The administrator requested additional proof.",
      timestamp: getTimestamp(claim.updatedAt),
      type: "claim",
    };
  }

  return {
    id: `claim-${claim.id}`,
    title: "Claim submitted",
    description: "Your ownership claim is pending review.",
    timestamp: getTimestamp(claim.createdAt),
    type: "claim",
  };
}

function getNotificationActivity(
  notification: Notification,
): ActivityItem {
  return {
    id: `notification-${notification.id}`,
    title: notification.title,
    description: notification.message,
    timestamp: getTimestamp(notification.createdAt),
    type: "notification",
  };
}

function getActivityIcon(type: ActivityItem["type"]) {
  switch (type) {
    case "lost":
      return <FolderSearch size={20} />;

    case "found":
      return <FileSearch size={20} />;

    case "match":
      return <Link2 size={20} />;

    case "claim":
      return <FileCheck size={20} />;

    case "notification":
      return <Bell size={20} />;

    default:
      return <PackageCheck size={20} />;
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats>({
    lost: 0,
    found: 0,
    matches: 0,
    activeClaims: 0,
  });

  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const name =
    user?.displayName?.trim() ||
    user?.email?.split("@")[0] ||
    "Student";

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      if (!user) {
        if (active) {
          setStats({
            lost: 0,
            found: 0,
            matches: 0,
            activeClaims: 0,
          });
          setActivities([]);
          setLoading(false);
        }

        return;
      }

      setLoading(true);
      setError(null);

      try {
        const [
          lostItems,
          foundItems,
          claims,
          notifications,
        ] = await Promise.all([
          getMyLostItems(db, auth),
          getMyFoundItems(db, auth),
          getMyClaims(db, auth),
          getMyNotifications(db, auth),
        ]);

        const lostMatchResults = await Promise.all(
          lostItems.map((item: LostItem) =>
            getMyMatches(db, auth, item.id, true),
          ),
        );

        const foundMatchResults = await Promise.all(
          foundItems.map((item: FoundItem) =>
            getMyMatches(db, auth, item.id, false),
          ),
        );

        const uniqueMatches = new Map<string, Match>();

        for (const matchList of [
          ...lostMatchResults,
          ...foundMatchResults,
        ]) {
          for (const match of matchList) {
            uniqueMatches.set(match.id, match);
          }
        }

        const activeClaims = claims.filter(
          (claim) => isActiveClaim(claim, uniqueMatches),
        ).length;

        const activityItems: ActivityItem[] = [];

        for (const item of lostItems) {
          activityItems.push({
            id: `lost-${item.id}`,
            title: "Lost item reported",
            description: `${item.itemName} was added to your lost reports.`,
            timestamp: getTimestamp(item.createdAt),
            type: "lost",
          });
        }

        for (const item of foundItems) {
          activityItems.push({
            id: `found-${item.id}`,
            title: "Found item reported",
            description: `${item.itemName} was added to your found reports.`,
            timestamp: getTimestamp(item.createdAt),
            type: "found",
          });
        }

        const notificationMatchIds = new Set(
          notifications
            .map((notification) => notification.relatedMatchId)
            .filter((id): id is string => Boolean(id)),
        );

        const notificationClaimIds = new Set(
          notifications
            .map((notification) => notification.relatedClaimId)
            .filter((id): id is string => Boolean(id)),
        );

        for (const match of uniqueMatches.values()) {
          // If a notification already represents this match,
          // show the notification instead of duplicating the match event.
          if (notificationMatchIds.has(match.id)) {
            continue;
          }

          activityItems.push({
            id: `match-${match.id}`,
            title: "Potential match found",
            description: `A potential match was found with a score of ${match.score}%.`,
            timestamp: getTimestamp(match.createdAt),
            type: "match",
          });
        }

        for (const claim of claims) {
          // If a notification already represents this claim,
          // show the notification instead of duplicating the claim event.
          if (notificationClaimIds.has(claim.id)) {
            continue;
          }

          activityItems.push(getClaimActivity(claim));
        }

        for (const notification of notifications) {
          activityItems.push(getNotificationActivity(notification));
        }

        activityItems.sort(
          (first, second) => second.timestamp - first.timestamp,
        );

        if (active) {
          setStats({
            lost: lostItems.length,
            found: foundItems.length,
            matches: [...uniqueMatches.values()].filter(isActionableMatch).length,
            activeClaims,
          });

          setActivities(activityItems.slice(0, 6));
        }
      } catch (error) {
        console.error("Unable to load dashboard data.", error);

        if (active) {
          setError("Unable to load your dashboard. Please try again.");
          setStats({
            lost: 0,
            found: 0,
            matches: 0,
            activeClaims: 0,
          });

          setActivities([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [user, attempt]);

  return (
    <div className="dashboard-page">
      <section className="dashboard-header">
        <div>
          <p className="eyebrow">Student dashboard</p>

          <h1>
            Welcome back, {name.split(" ")[0]} 👋
          </h1>

          <p className="dashboard-subtitle">
            Keep track of lost belongings, found items, claims, and potential
            matches from one place.
          </p>
        </div>
      </section>

      {error && (
        <div className="page-error" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>
            Retry dashboard
          </button>
        </div>
      )}

      <section className="dashboard-stats">
        <article className="stat-card">
          <div className="stat-icon">
            <FolderSearch size={22} />
          </div>

          <div>
            <span>My lost reports</span>
            <strong>{loading || error ? "—" : stats.lost}</strong>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-icon">
            <FileSearch size={22} />
          </div>

          <div>
            <span>My found reports</span>
            <strong>{loading || error ? "—" : stats.found}</strong>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-icon">
            <Link2 size={22} />
          </div>

          <div>
            <span>Potential matches</span>
            <strong>{loading || error ? "—" : stats.matches}</strong>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-icon">
            <PackageCheck size={22} />
          </div>

          <div>
            <span>Active claims</span>
            <strong>{loading || error ? "—" : stats.activeClaims}</strong>
          </div>
        </article>
      </section>

      <section className="dashboard-actions">
        <article className="action-card">
          <div className="action-card-icon">
            <FolderSearch size={24} />
          </div>

          <div>
            <h2>Report a lost item</h2>
            <p>
              Tell us what you lost so the system can help identify potential
              matches.
            </p>
          </div>

          <button
            type="button"
            className="action-button"
            onClick={() => navigate("/lost")}
          >
            Report lost item
            <ArrowRight size={17} />
          </button>
        </article>

        <article className="action-card">
          <div className="action-card-icon">
            <FileSearch size={24} />
          </div>

          <div>
            <h2>Report a found item</h2>
            <p>
              Help another student recover their belongings by reporting an
              item you found.
            </p>
          </div>

          <button
            type="button"
            className="action-button"
            onClick={() => navigate("/found")}
          >
            Report found item
            <ArrowRight size={17} />
          </button>
        </article>
      </section>

      <section className="dashboard-activity">
        <div className="dashboard-activity-header">
          <div>
            <p className="eyebrow">Recent updates</p>
            <h2>Recent activity</h2>
          </div>

          <button
            type="button"
            className="dashboard-activity-link"
            onClick={() => navigate("/notifications")}
          >
            View notifications
            <ArrowRight size={16} />
          </button>
        </div>

        {loading ? (
          <div className="dashboard-activity-empty">
            <div className="dashboard-empty-icon">
              <PackageCheck size={26} />
            </div>

            <h3>Loading activity...</h3>

            <p>Checking your latest reports, claims, matches, and updates.</p>
          </div>
        ) : error ? (
          <p>Recent activity is unavailable until the dashboard loads successfully.</p>
        ) : activities.length === 0 ? (
          <div className="dashboard-activity-empty">
            <div className="dashboard-empty-icon">
              <PackageCheck size={26} />
            </div>

            <h3>Your activity will appear here</h3>

            <p>
              Once you report an item or submit a claim, recent activity and
              updates will appear on this dashboard.
            </p>
          </div>
        ) : (
          <div className="dashboard-activity-list">
            {activities.map((activity) => (
              <article
                className="dashboard-activity-item"
                key={activity.id}
              >
                <div className="dashboard-activity-icon">
                  {getActivityIcon(activity.type)}
                </div>

                <div className="dashboard-activity-content">
                  <h3>{activity.title}</h3>
                  <p>{activity.description}</p>
                </div>

                <time dateTime={new Date(activity.timestamp).toISOString()}>
                  {formatActivityDate(activity.timestamp)}
                </time>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
