import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileText,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { auth, db } from "../../firebase.js";
import {
  getAllClaims,
  reviewClaim,
  confirmReturn,
} from "../../services/firestore/claims.js";
import { getFoundItem } from "../../services/firestore/foundItems.js";
import { getAdminLogs } from "../../services/firestore/adminLogs.js";
import { getMyMatches } from "../../services/firestore/matches.js";
import { getLostItem } from "../../services/firestore/lostItems.js";
import type { Match } from "../../types/match.js";
import type { Claim, ClaimStatus } from "../../types/claim.js";
import type { FoundItem } from "../../types/foundItem.js";
import type { AdminLog } from "../../types/adminLog.js";

type ClaimRecord = {
  claim: Claim;
  foundItem: FoundItem | null;
};

function verificationSummary(details: Record<string, unknown>): string | null {
  const verification = details.verification;
  if (!verification || typeof verification !== "object" || !("note" in verification) || typeof verification.note !== "string") return null;
  return verification.note;
}

function formatDate(value: unknown) {
  if (!value) {
    return "Date not available";
  }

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

  return "Date not available";
}

export default function AdminPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] =
    useState<ClaimStatus | "all">("pending");

  const [selectedClaim, setSelectedClaim] =
    useState<ClaimRecord | null>(null);

  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [identityChecked, setIdentityChecked] = useState(false);
  const [ownershipChecked, setOwnershipChecked] = useState(false);
  const [verificationNote, setVerificationNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [legacyMatchId, setLegacyMatchId] = useState("");
  const [legacyMatches, setLegacyMatches] = useState<Match[]>([]);

  useEffect(() => {
    let active = true;
    setIdentityChecked(false);
    setOwnershipChecked(false);
    setVerificationNote("");
    setLegacyMatchId("");
    setLegacyMatches([]);
    if (selectedClaim && !selectedClaim.claim.matchId) {
      const claim = selectedClaim.claim;
      void (async () => {
        try {
          const matches = await getMyMatches(db, auth, claim.foundItemId, false);
          const pairs = await Promise.all(matches.map(async (match) => ({ match, lost: await getLostItem(db, match.lostItemId) })));
          if (active) setLegacyMatches(pairs.filter(({ match, lost }) => match.status === "pending" && lost?.ownerId === claim.claimantId).map(({ match }) => match));
        } catch {
          if (active) setReviewError("Unable to load matches for this older claim.");
        }
      })();
    }
    return () => { active = false; };
  }, [selectedClaim]);

  async function handleReturn() {
    if (!selectedClaim) return;
    setReviewing(true);
    setReviewError(null);
    try {
      await confirmReturn(selectedClaim.claim.id, legacyMatchId || undefined);
      setSelectedClaim(null);
      await loadAdminData();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Unable to confirm return.");
    } finally {
      setReviewing(false);
    }
  }

  useEffect(() => {
    async function checkAdminAccess() {
      setCheckingAccess(true);

      try {
        const user = auth.currentUser;

        if (!user) {
          setIsAdmin(false);
          return;
        }

        const tokenResult = await user.getIdTokenResult();

        setIsAdmin(tokenResult.claims.admin === true);
      } catch (err) {
        console.error(err);
        setIsAdmin(false);
      } finally {
        setCheckingAccess(false);
      }
    }

    void checkAdminAccess();
  }, []);

  async function loadAdminData() {
    if (!isAdmin) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [allClaims, adminLogs] = await Promise.all([
        getAllClaims(db),
        getAdminLogs(db),
      ]);

      const claimRecords = await Promise.all(
        allClaims.map(async (claim) => {
          const foundItem = await getFoundItem(
            db,
            claim.foundItemId,
          );

          return {
            claim,
            foundItem,
          };
        }),
      );

      setClaims(claimRecords.filter(({ claim }) => claim.reviewMode !== "finder" || !!claim.dispute));
      setLogs(adminLogs);
    } catch (err) {
      console.error(err);
      setError("Unable to load admin data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAdminData();
  }, [isAdmin]);

  const filteredClaims = useMemo(() => {
    if (statusFilter === "all") {
      return claims.filter(({ claim }) => claim.reviewMode !== "finder" || !!claim.dispute);
    }

    return claims.filter(
      ({ claim }) => claim.status === statusFilter && (claim.reviewMode !== "finder" || !!claim.dispute),
    );
  }, [claims, statusFilter]);

  async function handleReview(
    status: Extract<
      ClaimStatus,
      "approved" | "rejected" | "more_proof_required"
    >,
  ) {
    if (!selectedClaim) {
      return;
    }

    if (
      status === "rejected" &&
      !rejectionReason.trim()
    ) {
      setReviewError(
        "Please provide a reason before rejecting the claim.",
      );
      return;
    }

    setReviewing(true);
    setReviewError(null);

    try {
      await reviewClaim(
        db,
        auth,
        selectedClaim.claim.id,
        status,
        rejectionReason,
        legacyMatchId || undefined,
        { identityChecked, ownershipChecked, note: verificationNote },
      );

      setSelectedClaim(null);
      await loadAdminData();
      setRejectionReason("");
    } catch (err) {
      console.error(err);
      setReviewError(
        err instanceof Error ? err.message : "Unable to review this claim.",
      );
    } finally {
      setReviewing(false);
    }
  }

  if (checkingAccess) {
    return (
      <section className="page-section">
        <div className="empty-state">
          <div className="loading-spinner" />
          <p>Checking administrator access...</p>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="page-section admin-page">
        <div className="admin-access-denied">
          <div className="admin-access-icon">
            <ShieldCheck size={30} />
          </div>

          <h1>Administrator access required</h1>

          <p>
            This page is restricted to users with the administrator
            permission.
          </p>

          <p className="admin-access-note">
            Your current account does not have the required
            <code> admin </code>
            custom claim.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="page-section admin-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Admin</h1>
          <p className="page-description">
            Review claims and monitor administrator activity.
          </p>
        </div>

        <div className="admin-badge">
          <ShieldCheck size={16} />
          Administrator
        </div>
      </div>

      {error && <div className="page-error">{error}</div>}

      <div className="admin-summary">
        <article className="admin-stat-card">
          <Clock3 size={20} />
          <div>
            <span>Pending claims</span>
            <strong>
              {
                claims.filter(
                  ({ claim }) => claim.status === "pending",
                ).length
              }
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <CheckCircle2 size={20} />
          <div>
            <span>Approved</span>
            <strong>
              {
                claims.filter(
                  ({ claim }) => claim.status === "approved",
                ).length
              }
            </strong>
          </div>
        </article>

        <article className="admin-stat-card">
          <AlertTriangle size={20} />
          <div>
            <span>Rejected</span>
            <strong>
              {
                claims.filter(
                  ({ claim }) => claim.status === "rejected",
                ).length
              }
            </strong>
          </div>
        </article>
      </div>

      <div className="admin-section">
        <div className="admin-section-header">
          <div>
            <h2>Claims</h2>
            <p>Review submitted ownership claims.</p>
          </div>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value as ClaimStatus | "all",
              )
            }
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="more_proof_required">
              More proof required
            </option>
          </select>
        </div>

        {loading ? (
          <div className="empty-state">
            <div className="loading-spinner" />
            <p>Loading claims...</p>
          </div>
        ) : filteredClaims.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <FileText size={28} />
            </div>

            <h2>No claims found</h2>

            <p>
              There are no claims matching the selected status.
            </p>
          </div>
        ) : (
          <div className="admin-claims-list">
            {filteredClaims.map(({ claim, foundItem }) => (
              <article
                className="admin-claim-card"
                key={claim.id}
              >
                <div className="admin-claim-icon">
                  <FileText size={22} />
                </div>

                <div className="admin-claim-content">
                  <div className="admin-claim-heading">
                    <div>
                      <p>Claim</p>
                      <h3>{claim.id}</h3>
                    </div>

                    <span
                      className={`status-badge status-${claim.status}`}
                    >
                      {claim.status.replaceAll("_", " ")}
                    </span>
                  </div>

                  <div className="admin-claim-details">
                    <span>
                      <UserRound size={14} />
                      {claim.claimantId}
                    </span>

                    <span>
                      Found item:{" "}
                      {foundItem?.itemName ??
                        claim.foundItemId}
                    </span>

                    <span>
                      Submitted:{" "}
                      {formatDate(claim.createdAt)}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setSelectedClaim({
                        claim,
                        foundItem,
                      });
                      setReviewError(null);
                      setRejectionReason(
                        claim.rejectionReason ?? "",
                      );
                    }}
                  >
                    Review claim
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="admin-section">
        <div className="admin-section-header">
          <div>
            <h2>Admin activity</h2>
            <p>Recent administrator actions.</p>
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="admin-log-empty">
            No administrator activity has been recorded yet.
          </div>
        ) : (
          <div className="admin-logs-list">
            {logs.slice(0, 10).map((log) => (
              <div className="admin-log-row" key={log.id}>
                <div>
                  <strong>{log.action}</strong>
                    {verificationSummary(log.details) && <p>Verification: {verificationSummary(log.details)}</p>}
                  <span>
                    {log.targetType}: {log.targetId}
                  </span>
                </div>

                <time>
                  {formatDate(log.createdAt)}
                </time>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedClaim && (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!reviewing) {
              setSelectedClaim(null);
            }
          }}
        >
          <div
            className="modal-card admin-review-modal"
            onMouseDown={(event) =>
              event.stopPropagation()
            }
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">Claim review</p>
                <h2>Review claim</h2>
              </div>

              <button
                type="button"
                className="icon-button"
                disabled={reviewing}
                onClick={() => setSelectedClaim(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-review-info">
              <div>
                <span>Claim ID</span>
                <strong>
                  {selectedClaim.claim.id}
                </strong>
              </div>

              <div>
                <span>Claimant</span>
                <strong>
                  {selectedClaim.claim.claimantId}
                </strong>
              </div>

              <div>
                <span>Found item</span>
                <strong>
                  {selectedClaim.foundItem?.itemName ??
                    selectedClaim.claim.foundItemId}
                </strong>
              </div>

              <div>
                <span>Submitted</span>
                <strong>
                  {formatDate(
                    selectedClaim.claim.createdAt,
                  )}
                </strong>
              </div>
            </div>

            {selectedClaim.foundItem && (
              <div className="admin-found-item">
                <p className="admin-detail-label">
                  Found item details
                </p>

                <h3>
                  {selectedClaim.foundItem.itemName}
                </h3>

                <p>
                  {selectedClaim.foundItem.description}
                </p>

                <div className="admin-item-tags">
                  <span>
                    Category:{" "}
                    {selectedClaim.foundItem.category}
                  </span>

                  <span>
                    Color:{" "}
                    {selectedClaim.foundItem.color}
                  </span>

                  <span>
                    Brand:{" "}
                    {selectedClaim.foundItem.brand}
                  </span>

                  <span>
                    Location:{" "}
                    {selectedClaim.foundItem.locationFound}
                  </span>
                </div>
              </div>
            )}

            {selectedClaim.claim.dispute && <p role="status">Dispute: {selectedClaim.claim.dispute.reason}</p>}
            {selectedClaim.claim.status === "pending" && <fieldset disabled={reviewing}>
              <legend>Ownership verification required for approval</legend>
              <p>Matching public details is not proof. Check a receipt, serial number, device unlock, or a distinguishing detail supplied independently. Do not record full ID numbers.</p>
              <label><input type="checkbox" checked={identityChecked} onChange={event => setIdentityChecked(event.target.checked)} /> I checked the claimant's college identity against their account.</label>
              <label><input type="checkbox" checked={ownershipChecked} onChange={event => setOwnershipChecked(event.target.checked)} /> I checked independent evidence that this item belongs to the claimant.</label>
              <label>Verification note<textarea maxLength={2000} value={verificationNote} onChange={event => setVerificationNote(event.target.value)} placeholder="Describe the evidence and how you checked it (minimum 20 characters)." /></label>
            </fieldset>}
            <div className="admin-proof">
              <p className="admin-detail-label">
                Claimant's proof
              </p>

              <div className="admin-proof-box">
                {selectedClaim.claim.proofText ||
                  "No written proof provided."}
              </div>

              {selectedClaim.claim.proofImageUrls.length >
                0 && (
                <p className="admin-proof-note">
                  This claim also contains proof images.
                </p>
              )}
            </div>

            {!selectedClaim.claim.matchId && ["pending", "approved"].includes(selectedClaim.claim.status) && (
              <label>
                Link this older claim to the claimant's lost report
                <select value={legacyMatchId} onChange={(event) => setLegacyMatchId(event.target.value)} disabled={reviewing}>
                  <option value="">Select a matching lost report</option>
                  {legacyMatches.map((match) => <option key={match.id} value={match.id}>{match.lostItemId} — score {match.score}</option>)}
                </select>
                {legacyMatches.length === 0 && <p>No pending match is available for this claimant. Approval or return requires a matching lost report.</p>}
              </label>
            )}
            {reviewError && (
              <div className="page-error">
                {reviewError}
              </div>
            )}

            {selectedClaim.claim.status === "pending" ? (
              <>
                <label className="admin-rejection-field">
                  Rejection reason
                  <textarea
                    rows={3}
                    value={rejectionReason}
                    onChange={(event) =>
                      setRejectionReason(
                        event.target.value,
                      )
                    }
                    placeholder="Required only when rejecting..."
                  />
                </label>

                <div className="admin-review-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={reviewing}
                    onClick={() =>
                      void handleReview(
                        "more_proof_required",
                      )
                    }
                  >
                    Request more proof
                  </button>

                  <button
                    type="button"
                    className="danger-button"
                    disabled={reviewing}
                    onClick={() =>
                      void handleReview("rejected")
                    }
                  >
                    Reject
                  </button>

                  <button
                    type="button"
                    className="primary-button"
                    disabled={reviewing || !identityChecked || !ownershipChecked || verificationNote.trim().length < 20}
                    onClick={() =>
                      void handleReview("approved")
                    }
                  >
                    {reviewing
                      ? "Saving..."
                      : "Approve"}
                  </button>
                </div>
              </>
            ) : (
              <div className="admin-reviewed-state">
                This claim has already been reviewed as{" "}
                <strong>
                  {selectedClaim.claim.status.replaceAll(
                    "_",
                    " ",
                  )}
                </strong>
                .
                {selectedClaim.claim.status === "approved" && (
                  selectedClaim.foundItem?.status === "returned" ? <p>Return confirmed.</p> : (
                    <div>
                      <p>Confirm only after the item has physically been handed back to the verified owner.</p>
                      <button type="button" className="primary-button" disabled={reviewing || (!selectedClaim.claim.matchId && !legacyMatchId)} onClick={() => void handleReturn()}>
                        {reviewing ? "Saving..." : "Confirm return"}
                      </button>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
