import { CalendarDays, MapPin } from "lucide-react";
import {
  demoClaims,
  demoCounts,
  demoFoundReports,
  demoLostReports,
  demoMatches,
  demoMessages,
  demoNotifications,
  type DemoReport,
} from "./demoData.js";

export type DemoSection =
  | "browse"
  | "messages"
  | "lost"
  | "found"
  | "claims"
  | "matches"
  | "notifications";

const pageDetails: Record<DemoSection, { title: string; description: string }> = {
  browse: {
    title: "Browse reports",
    description: "All sample lost and found reports in this preview.",
  },
  messages: {
    title: "Messages & contact",
    description: "Sample conversation related to the potential wallet match.",
  },
  lost: {
    title: "Lost Items",
    description: "Your sample lost-item reports.",
  },
  found: {
    title: "Found Items",
    description: "Sample items reported as found on campus.",
  },
  claims: {
    title: "My Claims",
    description: "Claims associated with the sample reports.",
  },
  matches: {
    title: "Matches",
    description: "Potential matches between lost and found reports.",
  },
  notifications: {
    title: "Notifications",
    description: "Updates related to your sample reports.",
  },
};

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ReportCard({
  report,
  type,
}: {
  report: DemoReport;
  type: "Lost" | "Found";
}) {
  return (
    <article className="demo-entity-card">
      <div className="demo-entity-heading">
        <div>
          <p className="eyebrow">{type} report · {report.category}</p>
          <h2>{report.itemName}</h2>
        </div>
        <span className="status-badge status-matched">Potential match</span>
      </div>
      <p>{report.description}</p>
      <div className="demo-entity-meta">
        <span><MapPin size={15} />{report.location}</span>
        <span><CalendarDays size={15} />{formatDate(report.reportedOn)}</span>
      </div>
      <p className="demo-entity-byline">
        {type === "Lost" ? "Reported by" : "Found by"} {report.reporter}
      </p>
    </article>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <article className="demo-metric">
      <strong>{value}</strong>
      <span>{label}</span>
    </article>
  );
}

function ReportList({
  reports,
  type,
}: {
  reports: DemoReport[];
  type: "Lost" | "Found";
}) {
  return (
    <div className="demo-entity-list">
      {reports.map((report) => (
        <ReportCard key={report.id} report={report} type={type} />
      ))}
    </div>
  );
}

function SectionContent({ section }: { section: DemoSection }) {
  switch (section) {
    case "browse":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Total reports" value={demoCounts.totalReports} />
            <Metric label="Lost reports" value={demoCounts.lostReports} />
            <Metric label="Found reports" value={demoCounts.foundReports} />
          </div>
          <ReportList reports={demoLostReports} type="Lost" />
          <ReportList reports={demoFoundReports} type="Found" />
        </>
      );
    case "lost":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Lost reports" value={demoCounts.lostReports} />
            <Metric label="Potential matches" value={demoCounts.matches} />
          </div>
          <ReportList reports={demoLostReports} type="Lost" />
        </>
      );
    case "found":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Found reports" value={demoCounts.foundReports} />
            <Metric label="Potential matches" value={demoCounts.matches} />
          </div>
          <ReportList reports={demoFoundReports} type="Found" />
        </>
      );
    case "matches":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Potential matches" value={demoCounts.matches} />
          </div>
          {demoMatches.map((match) => (
            <article className="demo-entity-card" key={match.id}>
              <div className="demo-entity-heading">
                <div>
                  <p className="eyebrow">{match.status}</p>
                  <h2>{demoLostReports[0].itemName}</h2>
                </div>
                <span className="status-badge status-matched">{match.score}% match</span>
              </div>
              <p>
                Lost near {demoLostReports[0].location}; found near{" "}
                {demoFoundReports[0].location}.
              </p>
            </article>
          ))}
        </>
      );
    case "claims":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Active claims" value={demoCounts.activeClaims} />
          </div>
          {demoClaims.map((claim) => (
            <article className="demo-entity-card" key={claim.id}>
              <div className="demo-entity-heading">
                <div>
                  <p className="eyebrow">Claim for {demoLostReports[0].itemName}</p>
                  <h2>{claim.claimant}</h2>
                </div>
                <span className="status-badge status-pending">{claim.status}</span>
              </div>
              <p>Submitted {formatDate(claim.submittedOn)}</p>
            </article>
          ))}
        </>
      );
    case "messages":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Conversations" value={demoCounts.conversations} />
          </div>
          {demoMessages.map((conversation) => (
            <article className="demo-entity-card" key={conversation.id}>
              <div className="demo-entity-heading">
                <h2>{conversation.participants}</h2>
                {conversation.unread && <span className="status-badge status-pending">Unread</span>}
              </div>
              <p>{conversation.lastMessage}</p>
              <p className="demo-entity-byline">Updated {formatDate(conversation.updatedOn)}</p>
            </article>
          ))}
        </>
      );
    case "notifications":
      return (
        <>
          <div className="demo-metrics">
            <Metric label="Unread notifications" value={demoCounts.unreadNotifications} />
          </div>
          {demoNotifications.map((notification) => (
            <article className="demo-entity-card" key={notification.id}>
              <div className="demo-entity-heading">
                <h2>{notification.title}</h2>
                {notification.unread && <span className="status-badge status-pending">Unread</span>}
              </div>
              <p>{notification.message}</p>
              <p className="demo-entity-byline">{formatDate(notification.createdOn)}</p>
            </article>
          ))}
        </>
      );
  }
}

export default function DemoFeaturePage({ section }: { section: DemoSection }) {
  const { title, description } = pageDetails[section];

  return (
    <section className="page-section demo-feature-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Sample data · Preview mode</p>
          <h1>{title}</h1>
          <p className="page-description">{description}</p>
        </div>
      </div>
      <SectionContent section={section} />
    </section>
  );
}
