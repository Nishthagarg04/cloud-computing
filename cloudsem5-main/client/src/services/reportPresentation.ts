import { Timestamp } from "firebase/firestore";

/** Normalize untrusted/legacy report fields before rendering or filtering. */
export function normalizeBrowseReport(data: Record<string, unknown>, id: string) {
  const text = (key: string, fallback = "") => typeof data[key] === "string" ? data[key] as string : fallback;
  return {
    id, ownerId: text("ownerId"), finderId: text("finderId"),
    itemName: text("itemName", "Unnamed item"), category: text("category", "Uncategorized"),
    description: text("description", "No description provided"), brand: text("brand"), color: text("color"),
    locationLost: text("locationLost", "Not provided"), locationFound: text("locationFound", "Not provided"),
    dateLost: text("dateLost"), dateFound: text("dateFound"),
    imageUrl: /^https:\/\//.test(text("imageUrl")) ? text("imageUrl") : null,
    keywords: Array.isArray(data.keywords) ? data.keywords.filter((word): word is string => typeof word === "string") : [],
    status: "active" as const,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.fromMillis(0),
    updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : Timestamp.fromMillis(0),
  };
}

export function isActionableMatch(match: {status: string}) { return match.status === "pending"; }
export function isActiveClaim(claim: { status: string; returnedAt?: unknown; matchId?: string }, matches: Map<string, { status: string }>) {
  return ["pending", "more_proof_required", "approved"].includes(claim.status) && !claim.returnedAt &&
    (!claim.matchId || matches.get(claim.matchId)?.status !== "resolved");
}
