import {
  ArrowRight,
  FileSearch,
  FolderSearch,
  Link2,
  PackageCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext.js";
import { demoCounts, demoNotifications } from "../Preview/demoData.js";

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const name = user?.displayName?.trim() || user?.email?.split("@")[0] || "Student";

  return (
    <div className="dashboard-page">
      <section className="dashboard-header">
        <div>
          <p className="eyebrow">Student dashboard</p>
          <h1>Welcome back, {name.split(" ")[0]} 👋</h1>
          <p className="dashboard-subtitle">
            Keep track of lost belongings, found items, claims, and potential
            matches from one place.
          </p>
        </div>
      </section>

      <section className="dashboard-stats">
        <article className="stat-card">
          <div className="stat-icon"><FolderSearch size={22} /></div>
          <div><span>My lost reports</span><strong>{demoCounts.lostReports}</strong></div>
        </article>
        <article className="stat-card">
          <div className="stat-icon"><FileSearch size={22} /></div>
          <div><span>My found reports</span><strong>{demoCounts.foundReports}</strong></div>
        </article>
        <article className="stat-card">
          <div className="stat-icon"><Link2 size={22} /></div>
          <div><span>Potential matches</span><strong>{demoCounts.matches}</strong></div>
        </article>
        <article className="stat-card">
          <div className="stat-icon"><PackageCheck size={22} /></div>
          <div><span>Active claims</span><strong>{demoCounts.activeClaims}</strong></div>
        </article>
      </section>

      <section className="dashboard-actions">
        <article className="action-card">
          <div className="action-card-icon"><FolderSearch size={24} /></div>
          <div>
            <h2>Lost item reports</h2>
            <p>
              Review the {demoCounts.lostReports} sample lost report and its
              potential match.
            </p>
          </div>
          <button type="button" className="action-button" onClick={() => navigate("/lost")}>
            View lost items <ArrowRight size={17} />
          </button>
        </article>

        <article className="action-card">
          <div className="action-card-icon"><FileSearch size={24} /></div>
          <div>
            <h2>Found item reports</h2>
            <p>
              Review the {demoCounts.foundReports} sample found report linked
              to the lost wallet.
            </p>
          </div>
          <button type="button" className="action-button" onClick={() => navigate("/found")}>
            View found items <ArrowRight size={17} />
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
            View notifications <ArrowRight size={16} />
          </button>
        </div>

        <div className="dashboard-activity-list">
          {demoNotifications.map((notification) => (
            <article className="dashboard-activity-item" key={notification.id}>
              <div className="dashboard-activity-icon"><PackageCheck size={20} /></div>
              <div className="dashboard-activity-content">
                <h3>{notification.title}</h3>
                <p>{notification.message}</p>
              </div>
              <time dateTime={notification.createdOn}>{notification.createdOn}</time>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
