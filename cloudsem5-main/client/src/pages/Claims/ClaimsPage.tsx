import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  FileText,
  Search,
} from "lucide-react";
import { auth, db } from "../../firebase.js";
import { getMyClaims, resubmitClaim } from "../../services/firestore/claims.js";
import type { Claim } from "../../types/claim.js";
import FinderReviews, { DisputeAction } from "./FinderReviews.js";

function formatDate(value: unknown) {
  if (!value) return "Date not available";

  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    const date = (value as { toDate: () => Date }).toDate();

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const parsed = new Date(String(value));

  if (Number.isNaN(parsed.getTime())) {
    return "Date not available";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getClaimData(claim: Claim) {
  return claim as unknown as Record<string, unknown>;
}

export default function ClaimsPage() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [proofText, setProofText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function submitProof(claimId: string) {
    setSubmitting(true);
    setSubmitError(null);
    setSuccess(null);
    try {
      await resubmitClaim(db, auth, claimId, proofText);
      setEditingId(null);
      setSuccess("Updated proof submitted. Your claim is awaiting review.");
      await loadClaims();
    } catch {
      setSubmitError("Unable to submit proof. The claim or item may no longer be eligible. Refresh your claims and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function loadClaims() {
    setLoading(true);
    setError(null);

    try {
      const result = await getMyClaims(db, auth);
      setClaims(result);
    } catch (err) {
      console.error(err);
      setError("Unable to load your claims.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadClaims();
  }, []);

  const filteredClaims = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return claims.filter((claim) => {
      const data = getClaimData(claim);

      const status = String(data.status ?? "").toLowerCase();

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      if (!matchesStatus) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      const searchableText = [
        data.id,
        data.lostItemId,
        data.foundItemId,
        data.claimantId,
        data.rejectionReason,
        data.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedSearch);
    });
  }, [claims, search, statusFilter]);

  return (
    <section className="page-section claims-page">
      <FinderReviews />
      <div className="page-header">
        <div>
          <p className="eyebrow">Your requests</p>
          <h1>My Claims</h1>
          <p className="page-description">
            Track your ownership claims. Finder verification requests appear above.
          </p>
        </div>
      </div>

      <div className="claims-toolbar">
        <div className="search-field">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search your claims..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="more_proof_required">More proof required</option>
        </select>
      </div>

      {success && <p role="status">{success}</p>}
      {error && <div className="page-error" role="alert">{error}<button type="button" onClick={() => void loadClaims()}>Retry</button></div>}

      {loading ? (
        <div className="empty-state">
          <div className="loading-spinner" />
          <p>Loading your claims...</p>
        </div>
      ) : error ? null : filteredClaims.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <ClipboardList size={28} />
          </div>

          <h2>
            {claims.length === 0
              ? "No claims submitted yet"
              : "No matching claims"}
          </h2>

          <p>
            {claims.length === 0
              ? "Claims you submit for found items will appear here."
              : "Try changing your search or status filter."}
          </p>
        </div>
      ) : (
        <div className="claims-list">
          {filteredClaims.map((claim) => {
            const data = getClaimData(claim);

            const status = String(data.status ?? "unknown");
            const lostItemId = String(data.lostItemId ?? "");
            const foundItemId = String(data.foundItemId ?? "");
            const rejectionReason = String(
              data.rejectionReason ?? "",
            );

            return (
              <article className="claim-card" key={claim.id}>
                <div className="claim-icon">
                  <FileText size={25} />
                </div>

                <div className="claim-content">
                  <div className="claim-heading">
                    <div>
                      <p className="claim-label">Claim request</p>
                      <h2>{claim.id}</h2>
                    </div>

                    <span
                      className={`status-badge status-${status}`}
                    >
                      {status}
                    </span>
                  </div>

                  <div className="claim-meta">
                    <span>
                      <CalendarDays size={15} />
                      {formatDate(data.createdAt)}
                    </span>
                  </div>

                  <div className="claim-details">
                    {lostItemId && (
                      <span>
                        Lost item: <strong>{lostItemId}</strong>
                      </span>
                    )}

                    {foundItemId && (
                      <span>
                        Found item: <strong>{foundItemId}</strong>
                      </span>
                    )}
                  </div>

                  {rejectionReason && status === "rejected" && (
                    <div className="claim-rejection">
                      <strong>Rejection reason:</strong>{" "}
                      {rejectionReason}
                    </div>
                  )}
                  <p><strong>Your proof:</strong> {claim.proofText}</p>
                  <p>Reviewer: {claim.reviewMode === "finder" && !claim.dispute ? "Finder" : "Administrator"}</p>
                  <DisputeAction claim={claim} onDone={() => void loadClaims()} />
                  {status === "more_proof_required" && (
                    editingId === claim.id ? (
                      <form onSubmit={(event) => { event.preventDefault(); void submitProof(claim.id); }}>
                        <label htmlFor={`proof-${claim.id}`}>Add identifying details to your ownership proof</label>
                        <textarea
                          id={`proof-${claim.id}`}
                          className="claim-proof-input"
                          rows={5}
                          required
                          disabled={submitting}
                          value={proofText}
                          onChange={(event) => setProofText(event.target.value)}
                        />
                        {submitError && <div className="page-error" role="alert">{submitError}</div>}
                        <button className="primary-button" disabled={submitting || !proofText.trim()} type="submit">
                          {submitting ? "Submitting..." : "Submit updated proof"}
                        </button>
                        <button className="secondary-button" disabled={submitting} type="button" onClick={() => setEditingId(null)}>Cancel</button>
                      </form>
                    ) : (
                      <button className="primary-button" disabled={submitting} type="button" onClick={() => {
                        setEditingId(claim.id);
                        setProofText(claim.proofText);
                        setSubmitError(null);
                        setSuccess(null);
                      }}>Provide more proof</button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
