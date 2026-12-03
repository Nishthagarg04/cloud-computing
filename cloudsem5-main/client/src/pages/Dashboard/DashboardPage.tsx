import {
  ArrowRight,
  FileSearch,
  FolderSearch,
  Link2,
  PackageCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext.js";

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
          <div><span>My lost reports</span><strong>0</strong></div>
        </article>
        <article className="stat-card">
          <div className="stat-icon"><FileSearch size={22} /></div>
          <div><span>My found reports</span><strong>0</strong></div>
        </article>
        <article className="stat-card">
          <div className="stat-icon"><Link2 size={22} /></div>
          <div><span>Potential matches</span><strong>0</strong></div>
        </article>
        <article className="stat-card">
          <div className="stat-icon"><PackageCheck size={22} /></div>
          <div><span>Active claims</span><strong>0</strong></div>
        </article>
      </section>

      <section className="dashboard-actions">
        <article className="action-card">
          <div className="action-card-icon"><FolderSearch size={24} /></div>
          <div>
            <h2>Report a lost item</h2>
            <p>
              Tell us what you lost so the system can help identify potential
              matches.
            </p>
          </div>
          <button type="button" className="action-button" onClick={() => navigate("/lost")}>
            Report lost item <ArrowRight size={17} />
          </button>
        </article>

        <article className="action-card">
          <div className="action-card-icon"><FileSearch size={24} /></div>
          <div>
            <h2>Report a found item</h2>
            <p>
              Help another student recover their belongings by reporting an
              item you found.
            </p>
          </div>
          <button type="button" className="action-button" onClick={() => navigate("/found")}>
            Report found item <ArrowRight size={17} />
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

        <div className="dashboard-activity-empty">
          <div className="dashboard-empty-icon"><PackageCheck size={26} /></div>
          <h3>Your activity will appear here</h3>
          <p>
            Dashboard activity is unavailable while this deployment is running
            without a database connection.
          </p>
        </div>
      </section>
    </div>
  );
}
