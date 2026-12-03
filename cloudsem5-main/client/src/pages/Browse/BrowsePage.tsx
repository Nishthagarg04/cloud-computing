import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { FileSearch, MapPin } from "lucide-react";
import { auth, db } from "../../firebase.js";
import { normalizeBrowseReport } from "../../services/reportPresentation.js";
import type { LostItem } from "../../types/lostItem.js";
import type { FoundItem } from "../../types/foundItem.js";

type Report = { kind: "lost"; item: LostItem } | { kind: "found"; item: FoundItem };

export default function BrowsePage() {
  const [lost, setLost] = useState<LostItem[]>([]);
  const [found, setFound] = useState<FoundItem[]>([]);
  const [ready, setReady] = useState({ lost: false, found: false });
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("all");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(false);
    setReady({ lost: false, found: false });
    setLost([]);
    setFound([]);
    const failed = () => { if (active) setError(true); };
    const stopLost = onSnapshot(query(collection(db, "lostItems"), where("status", "==", "active")), (snapshot) => {
      if (!active) return;
      setLost(snapshot.docs.map((doc) => normalizeBrowseReport(doc.data(), doc.id)));
      setReady((current) => ({ ...current, lost: true }));
    }, failed);
    const stopFound = onSnapshot(query(collection(db, "foundItems"), where("status", "==", "active")), (snapshot) => {
      if (!active) return;
      setFound(snapshot.docs.map((doc) => normalizeBrowseReport(doc.data(), doc.id)));
      setReady((current) => ({ ...current, found: true }));
    }, failed);
    return () => { active = false; stopLost(); stopFound(); };
  }, [attempt]);

  const reports = useMemo<Report[]>(() => [
    ...lost.map((item) => ({ kind: "lost" as const, item })),
    ...found.map((item) => ({ kind: "found" as const, item })),
  ].sort((a, b) => (b.item.createdAt?.toMillis?.() ?? 0) - (a.item.createdAt?.toMillis?.() ?? 0)), [lost, found]);
  const categories = useMemo(() => [...new Set(reports.map(({ item }) => item.category))].sort(), [reports]);
  const filtered = reports.filter((report) => {
    const item = report.item;
    const place = report.kind === "lost" ? report.item.locationLost : report.item.locationFound;
    return (kind === "all" || kind === report.kind) && (!category || item.category === category) &&
      place.toLowerCase().includes(location.trim().toLowerCase()) &&
      [item.itemName, item.description, item.color, item.brand, item.category, place, ...item.keywords]
        .join(" ").toLowerCase().includes(search.trim().toLowerCase());
  });
  const loading = !ready.lost || !ready.found;

  return <section className="page-section browse-page">
    <div className="page-header"><div>
      <p className="eyebrow">Across campus</p><h1>Browse reports</h1>
      <p className="page-description">Explore active lost and found reports from students across campus. Newest reports appear first.</p>
    </div><button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>Refresh reports</button></div>
    <div className="browse-filters">
      <label>Search reports<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, description, color or keywords" /></label>
      <label>Report type<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="all">Lost and found</option><option value="lost">Lost</option><option value="found">Found</option></select></label>
      <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>
        {category && !categories.includes(category) && <option value={category}>{category}</option>}
        {categories.map((value) => <option key={value}>{value}</option>)}
      </select></label>
      <label>Location<input type="search" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. Library" /></label>
      <button className="secondary-button" onClick={() => { setSearch(""); setKind("all"); setCategory(""); setLocation(""); }}>Clear filters</button>
    </div>
    {error ? <div className="page-error" role="alert">Unable to load campus reports. <button onClick={() => setAttempt((value) => value + 1)}>Retry</button></div>
      : loading ? <p role="status">Loading campus reports...</p>
      : <>
        <p role="status">{filtered.length} {filtered.length === 1 ? "report" : "reports"} found</p>
        {filtered.length === 0 ? <div className="empty-state"><h2>{reports.length ? "No reports match your filters" : "No active reports yet"}</h2><p>{reports.length ? "Try another search or clear the filters." : "New campus reports will appear here."}</p></div>
          : <div className="lost-items-grid">{filtered.map((report) => {
            const { item } = report;
            const key = `${report.kind}-${item.id}`;
            const own = (report.kind === "lost" ? report.item.ownerId : report.item.finderId) === auth.currentUser?.uid;
            const place = report.kind === "lost" ? report.item.locationLost : report.item.locationFound;
            const date = report.kind === "lost" ? report.item.dateLost : report.item.dateFound;
            return <article className="lost-item-card" key={key}>
              <div className="lost-item-image">{item.imageUrl ? <img src={item.imageUrl} alt={item.itemName} /> : <FileSearch size={30} />}</div>
              <div className="lost-item-content">
                <p className="eyebrow">{report.kind === "lost" ? "Lost" : "Found"}{own ? " · Your report" : ""}</p>
                <div className="lost-item-heading"><div><h2>{item.itemName}</h2><p>{item.category}</p></div></div>
                <p className="lost-item-description">{item.description}</p>
                <div className="lost-item-meta"><span><MapPin size={15} />{place}</span><span>{report.kind === "lost" ? "Lost" : "Found"} on {date || "date not provided"}</span></div>
                <button className="secondary-button" aria-expanded={selected === key} onClick={() => setSelected(selected === key ? null : key)}>{selected === key ? "Hide details" : "View details"}</button>
                {selected === key && <div className="browse-details">
                  <p>Color: {item.color || "Not provided"} · Brand: {item.brand || "Not provided"}</p>
                  {own ? <Link to={report.kind === "lost" ? "/lost" : "/found"}>Manage your report</Link>
                    : report.kind === "found" ? <><p>Think this is yours? Report your lost item, then check Matches to submit ownership proof for a matching report.</p><Link to="/lost">Report your lost item</Link><Link to="/matches">Check your matches</Link></>
                    : <><p>Found this item? Submit a found report so matching can connect the reports.</p><Link to="/found">Report a found item</Link></>}
                </div>}
              </div>
            </article>;
          })}</div>}
      </>}
  </section>;
}
