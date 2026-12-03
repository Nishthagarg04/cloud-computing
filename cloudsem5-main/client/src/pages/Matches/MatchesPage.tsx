import { useEffect, useMemo, useState } from "react";
import {
    ArrowRight,
    CalendarDays,
    CheckCircle2,
    FileText,
    Link2,
    MapPin,
    Search,
    Sparkles,
    X,
} from "lucide-react";
import { auth, db } from "../../firebase.js";
import {
    createClaim,
    getMyClaims,
} from "../../services/firestore/claims.js";
import {
    getMyMatches,
} from "../../services/firestore/matches.js";
import {
    getLostItem,
    getMyLostItems,
} from "../../services/firestore/lostItems.js";
import {
    getFoundItem,
    getMyFoundItems,
} from "../../services/firestore/foundItems.js";
import type { Claim } from "../../types/claim.js";
import type { FoundItem } from "../../types/foundItem.js";
import type { LostItem } from "../../types/lostItem.js";
import type { Match } from "../../types/match.js";

type MatchRecord = {
    match: Match;
    lostItem: LostItem | null;
    foundItem: FoundItem | null;
    claim: Claim | null;
};

function formatDate(value: string | undefined) {
    if (!value) return "Date not available";

    const parsed = new Date(value);

    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    return parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export default function MatchesPage() {
    const [matches, setMatches] = useState<MatchRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [search, setSearch] = useState("");

    const [selectedMatch, setSelectedMatch] =
        useState<MatchRecord | null>(null);

    const [showClaimForm, setShowClaimForm] = useState(false);
    const [proofText, setProofText] = useState("");
    const [submittingClaim, setSubmittingClaim] = useState(false);
    const [claimError, setClaimError] = useState<string | null>(null);

    async function loadMatches() {
        setLoading(true);
        setError(null);

        try {
            const [lostItems, foundItems, claims] = await Promise.all([
                getMyLostItems(db, auth),
                getMyFoundItems(db, auth),
                getMyClaims(db, auth),
            ]);

            const results: MatchRecord[] = [];
            const seen = new Set<string>();

            for (const item of lostItems) {
                const itemMatches = await getMyMatches(
                    db,
                    auth,
                    item.id,
                    true,
                );

                for (const match of itemMatches) {
                    if (seen.has(match.id)) {
                        continue;
                    }

                    seen.add(match.id);

                    const [lostItem, foundItem] = await Promise.all([
                        getLostItem(db, match.lostItemId),
                        getFoundItem(db, match.foundItemId),
                    ]);

                    const claim =
                        claims.find(
                            (existingClaim) =>
                                existingClaim.foundItemId === match.foundItemId,
                        ) ?? null;

                    results.push({
                        match,
                        lostItem,
                        foundItem,
                        claim,
                    });
                }
            }

            for (const item of foundItems) {
                const itemMatches = await getMyMatches(
                    db,
                    auth,
                    item.id,
                    false,
                );

                for (const match of itemMatches) {
                    if (seen.has(match.id)) {
                        continue;
                    }

                    seen.add(match.id);

                    const [lostItem, foundItem] = await Promise.all([
                        getLostItem(db, match.lostItemId),
                        getFoundItem(db, match.foundItemId),
                    ]);

                    const claim =
                        claims.find(
                            (existingClaim) =>
                                existingClaim.foundItemId === match.foundItemId,
                        ) ?? null;

                    results.push({
                        match,
                        lostItem,
                        foundItem,
                        claim,
                    });
                }
            }

            setMatches(results.sort((a, b) => b.match.score - a.match.score));
        } catch (err) {
            console.error(err);
            setError("Unable to load your potential matches.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void loadMatches();
    }, []);

    const filteredMatches = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        if (!normalizedSearch) {
            return matches;
        }

        return matches.filter(
            ({ match, lostItem, foundItem, claim }) => {
                const searchableText = [
                    match.id,
                    match.status,
                    match.score,
                    lostItem?.itemName,
                    lostItem?.category,
                    lostItem?.description,
                    lostItem?.color,
                    lostItem?.brand,
                    foundItem?.itemName,
                    foundItem?.category,
                    foundItem?.description,
                    foundItem?.color,
                    foundItem?.brand,
                    claim?.status,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                return searchableText.includes(normalizedSearch);
            },
        );
    }, [matches, search]);

    function openDetails(record: MatchRecord) {
        setSelectedMatch(record);
        setShowClaimForm(false);
        setProofText("");
        setClaimError(null);
    }

    function closeDetails() {
        if (submittingClaim) {
            return;
        }

        setSelectedMatch(null);
        setShowClaimForm(false);
        setProofText("");
        setClaimError(null);
    }

    async function handleClaimSubmit() {
        if (!selectedMatch?.foundItem) {
            return;
        }

        if (!proofText.trim()) {
            setClaimError(
                "Please explain why you believe this is your item.",
            );
            return;
        }

        setSubmittingClaim(true);
        setClaimError(null);

        try {
            const existingClaims = await getMyClaims(db, auth);

            const alreadyClaimed = existingClaims.find(
                (claim) =>
                    claim.foundItemId === selectedMatch.foundItem?.id,
            );

            if (alreadyClaimed) {
                setSelectedMatch((current) =>
                    current
                        ? {
                            ...current,
                            claim: alreadyClaimed,
                        }
                        : current,
                );

                setShowClaimForm(false);
                setProofText("");
                return;
            }

            await createClaim(db, auth, {
                foundItemId: selectedMatch.foundItem.id,
        matchId: selectedMatch.match.id,
                proofText: proofText.trim(),
                proofImageUrls: [],
            });

            const refreshedClaims = await getMyClaims(db, auth);

            const newClaim =
                refreshedClaims.find(
                    (claim) =>
                        claim.foundItemId === selectedMatch.foundItem?.id,
                ) ?? null;

            setMatches((current) =>
                current.map((record) =>
                    record.match.id === selectedMatch.match.id
                        ? {
                            ...record,
                            claim: newClaim,
                        }
                        : record,
                ),
            );

            setSelectedMatch((current) =>
                current
                    ? {
                        ...current,
                        claim: newClaim,
                    }
                    : current,
            );

            setShowClaimForm(false);
            setProofText("");
        } catch (err) {
            console.error(err);
            setClaimError(err instanceof Error ? err.message : "Unable to submit your claim.");
        } finally {
            setSubmittingClaim(false);
        }
    }

    return (
        <section className="page-section matches-page">
            <div className="page-header">
                <div>
                    <p className="eyebrow">Smart matching</p>
                    <h1>Matches</h1>
                    <p className="page-description">
                        Review potential connections between your lost and found
                        item reports.
                    </p>
                </div>
            </div>

            <div className="matches-toolbar">
                <div className="search-field">
                    <Search size={18} />

                    <input
                        type="search"
                        placeholder="Search your matches..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>
            </div>

            {error && <div className="page-error">{error}</div>}

            {loading ? (
                <div className="empty-state">
                    <div className="loading-spinner" />
                    <p>Finding potential matches...</p>
                </div>
            ) : filteredMatches.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">
                        <Sparkles size={28} />
                    </div>

                    <h2>
                        {matches.length === 0
                            ? "No potential matches yet"
                            : "No matching results"}
                    </h2>

                    <p>
                        {matches.length === 0
                            ? "Potential matches will appear here when the matching system identifies a connection."
                            : "Try changing your search."}
                    </p>
                </div>
            ) : (
                <div className="matches-list">
                    {filteredMatches.map((record) => {
                        const { match, lostItem, foundItem, claim } = record;

                        return (
                            <article className="match-card" key={match.id}>
                                <div className="match-icon">
                                    <Link2 size={25} />
                                </div>

                                <div className="match-content">
                                    <div className="match-heading">
                                        <div>
                                            <p className="match-label">
                                                Potential match
                                            </p>

                                            <h2>
                                                {lostItem?.itemName ?? "Lost item"}{" "}
                                                ↔{" "}
                                                {foundItem?.itemName ?? "Found item"}
                                            </h2>
                                        </div>

                                        <span className="match-status">
                                            {match.status}
                                        </span>
                                    </div>

                                    <div className="match-pair">
                                        <div className="match-item">
                                            <span>Lost item</span>
                                            <strong>
                                                {lostItem?.itemName ?? match.lostItemId}
                                            </strong>
                                        </div>

                                        <ArrowRight
                                            className="match-arrow"
                                            size={20}
                                        />

                                        <div className="match-item">
                                            <span>Found item</span>
                                            <strong>
                                                {foundItem?.itemName ?? match.foundItemId}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="match-footer">
                                        <div className="match-score">
                                            <Sparkles size={15} />
                                            Match score:
                                            <strong>{match.score}</strong>
                                            {match.imageMatch === "same" && (
                                                <span className="badge badge-approved">Same image</span>
                                            )}
                                            {match.imageMatch === "different" && (
                                                <span className="badge badge-pending">Different photos</span>
                                            )}
                                        </div>

                                        <div className="match-card-actions">
                                            {claim && (
                                                <span
                                                    className={`claim-status claim-${claim.status}`}
                                                >
                                                    Claim {claim.status.replaceAll("_", " ")}
                                                </span>
                                            )}

                                            <button
                                                type="button"
                                                className="secondary-button match-details-button"
                                                onClick={() => openDetails(record)}
                                            >
                                                View details
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {selectedMatch && (
                <div
                    className="modal-backdrop"
                    onMouseDown={closeDetails}
                >
                    <div
                        className="modal-card match-details-modal"
                        onMouseDown={(event) => event.stopPropagation()}
                    >
                        <div className="modal-header">
                            <div>
                                <p className="eyebrow">Match details</p>
                                <h2>
                                    {selectedMatch.foundItem?.itemName ??
                                        "Potential match"}
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="icon-button"
                                onClick={closeDetails}
                                disabled={submittingClaim}
                                aria-label="Close"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="match-detail-score">
                            <Sparkles size={17} />
                            Match score:{" "}
                            <strong>{selectedMatch.match.score}</strong>
                            {selectedMatch.match.imageMatch === "same" && (
                                <span className="badge badge-approved">Same image</span>
                            )}
                            {selectedMatch.match.imageMatch === "different" && (
                                <span className="badge badge-pending">Different photos</span>
                            )}
                        </div>

                        <div className="match-detail-columns">
                            <div className="match-detail-panel">
                                <p className="match-detail-label">
                                    Lost item
                                </p>

                                <h3>
                                    {selectedMatch.lostItem?.itemName ??
                                        selectedMatch.match.lostItemId}
                                </h3>

                                {selectedMatch.lostItem && (
                                    <>
                                        <p>
                                            {selectedMatch.lostItem.description}
                                        </p>

                                        <div className="match-detail-info">
                                            <span>
                                                Category:{" "}
                                                {selectedMatch.lostItem.category}
                                            </span>

                                            <span>
                                                Color:{" "}
                                                {selectedMatch.lostItem.color}
                                            </span>

                                            <span>
                                                Brand:{" "}
                                                {selectedMatch.lostItem.brand}
                                            </span>

                                            <span>
                                                <MapPin size={14} />
                                                {selectedMatch.lostItem.locationLost}
                                            </span>

                                            <span>
                                                <CalendarDays size={14} />
                                                {formatDate(
                                                    selectedMatch.lostItem.dateLost,
                                                )}
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="match-detail-panel">
                                <p className="match-detail-label">
                                    Found item
                                </p>

                                <h3>
                                    {selectedMatch.foundItem?.itemName ??
                                        selectedMatch.match.foundItemId}
                                </h3>

                                {selectedMatch.foundItem && (
                                    <>
                                        <p>
                                            {selectedMatch.foundItem.description}
                                        </p>

                                        <div className="match-detail-info">
                                            <span>
                                                Category:{" "}
                                                {selectedMatch.foundItem.category}
                                            </span>

                                            <span>
                                                Color:{" "}
                                                {selectedMatch.foundItem.color}
                                            </span>

                                            <span>
                                                Brand:{" "}
                                                {selectedMatch.foundItem.brand}
                                            </span>

                                            <span>
                                                <MapPin size={14} />
                                                {selectedMatch.foundItem.locationFound}
                                            </span>

                                            <span>
                                                <CalendarDays size={14} />
                                                {formatDate(
                                                    selectedMatch.foundItem.dateFound,
                                                )}
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {selectedMatch.claim ? (
                            <div className="claim-success-box">
                                <CheckCircle2 size={20} />

                                <div>
                                    <strong>
                                        Claim{" "}
                                        {selectedMatch.claim.status.replaceAll(
                                            "_",
                                            " ",
                                        )}
                                    </strong>

                                    <p>
                                        Your claim has already been submitted for
                                        this found item.
                                    </p>
                                </div>
                            </div>
                        ) : selectedMatch.lostItem?.ownerId !== auth.currentUser?.uid ||
                              selectedMatch.foundItem?.finderId === auth.currentUser?.uid ||
                            selectedMatch.match.status !== "pending" ||
                            !["active", "matched"].includes(selectedMatch.lostItem?.status ?? "") ||
                            !["active", "matched"].includes(selectedMatch.foundItem?.status ?? "") ? (
                            <p>This match is not available for you to claim.</p>
                        ) : !showClaimForm ? (
                            <div className="form-actions">
                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={closeDetails}
                                >
                                    Close
                                </button>

                                <button
                                    type="button"
                                    className="primary-button"
                                    onClick={() => {
                                        setShowClaimForm(true);
                                        setClaimError(null);
                                    }}
                                >
                                    <FileText size={17} />
                                    Claim this item
                                </button>
                            </div>
                        ) : (
                            <div className="claim-form-section">
                                <div>
                                    <p className="match-detail-label">
                                        Claim proof
                                    </p>

                                    <h3>
                                        Why do you believe this is your item?
                                    </h3>
                                </div>

                                <textarea
                                    className="claim-proof-input"
                                    rows={5}
                                    value={proofText}
                                    onChange={(event) =>
                                        setProofText(event.target.value)
                                    }
                                    placeholder="Provide independent ownership evidence: a receipt, serial number (last few characters only), or a detail not visible in the public report. Do not include passwords or full ID numbers."
                                />

                                {claimError && (
                                    <div className="page-error">
                                        {claimError}
                                    </div>
                                )}

                                <div className="form-actions">
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() => {
                                            setShowClaimForm(false);
                                            setClaimError(null);
                                        }}
                                        disabled={submittingClaim}
                                    >
                                        Back
                                    </button>

                                    <button
                                        type="button"
                                        className="primary-button"
                                        onClick={handleClaimSubmit}
                                        disabled={submittingClaim}
                                    >
                                        {submittingClaim
                                            ? "Submitting..."
                                            : "Submit claim"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}
