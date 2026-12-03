import type { MatchCalculationResult } from "./matching.js";

export type ImageMatchStatus = "same" | "different" | "unavailable";
export interface ReportMatchResult extends MatchCalculationResult {
  imageMatch: ImageMatchStatus;
}
export interface ReportMatchOptions {
  lostImageSha256?: string | null;
  foundImageSha256?: string | null;
}

type Report = Record<string, unknown>;
const aliases: Record<string, string> = { wristwatch: "watch", watches: "watch", grey: "gray", cellphone: "phone", mobile: "phone", keys: "key", spectacles: "glasses" };
const ignored = new Set(["lost", "found", "item", "my", "a", "an", "the", "with", "and", "of", "at", "in", "unknown", "na", "none"]);
const colors = new Set(["black", "white", "blue", "red", "green", "yellow", "brown", "gray", "silver", "gold", "pink", "purple", "orange"]);
function words(value: unknown): string[] {
  const text = Array.isArray(value) ? value.join(" ") : typeof value === "string" ? value : "";
  return [...new Set(text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(/\s+/)
    .map(word => aliases[word] ?? word).filter(word => word && !ignored.has(word)))];
}
function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  return 2 * a.filter(word => b.includes(word)).length / (a.length + b.length);
}
const empty = (imageMatch: ImageMatchStatus = "unavailable"): ReportMatchResult => ({
  score: 0,
  matchingFactors: { category: 0, keywords: 0, location: 0 },
  imageMatch,
});

export function compareReportImages(
  lostUrl: unknown,
  foundUrl: unknown,
  lostSha256?: string | null,
  foundSha256?: string | null,
): ImageMatchStatus {
  const left = typeof lostUrl === "string" ? lostUrl.trim() : "";
  const right = typeof foundUrl === "string" ? foundUrl.trim() : "";
  if (!left || !right) return "unavailable";
  if (left === right) return "same";
  if (lostSha256 && foundSha256) return lostSha256 === foundSha256 ? "same" : "different";
  return "different";
}

function calendarDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** Candidate similarity, never proof of ownership. Keep the existing factor schema. */
export function scoreReports(lost: Report, found: Report, options: ReportMatchOptions = {}): ReportMatchResult {
  const imageMatch = compareReportImages(lost.imageUrl, found.imageUrl, options.lostImageSha256, options.foundImageSha256);
  const dateLost = calendarDate(lost.dateLost), dateFound = calendarDate(found.dateFound);
  // A found event cannot precede the reported loss. Same-day is allowed; no
  // arbitrary maximum recovery interval. Unknown legacy dates add no evidence.
  if (dateLost && dateFound && dateFound < dateLost) return empty(imageMatch);
  if (lost.ownerId && lost.ownerId === found.finderId) return empty(imageMatch);
  const category = words(lost.category).join(" ");
  if (!category || category !== words(found.category).join(" ")) return empty(imageMatch);
  const lostBrand = words(lost.brand), foundBrand = words(found.brand);
  // Explicitly conflicting brands should not become high-confidence candidates.
  if (lostBrand.length && foundBrand.length && !overlap(lostBrand, foundBrand)) return empty(imageMatch);
  const left = words([lost.itemName ?? "", ...(Array.isArray(lost.keywords) ? lost.keywords : [])]);
  const right = words([found.itemName ?? "", ...(Array.isArray(found.keywords) ? found.keywords : [])]);
  // A shared color or brand alone is not enough to identify the type of item,
  // unless both reports share the exact same image.
  const identifying = left.filter(word => !colors.has(word) && !lostBrand.includes(word));
  const identity = overlap(left, right);
  if (imageMatch !== "same" && (!identifying.some(word => right.includes(word)) || identity < 0.3)) return empty(imageMatch);
  const brand = overlap(lostBrand, foundBrand);
  const color = overlap(words(lost.color), words(found.color));
  const evidence = Math.round(35 * identity + 10 * brand + 5 * color);
  const location = Math.round(20 * overlap(words(lost.locationLost), words(found.locationFound)));
  const imageBonus = imageMatch === "same" ? 20 : 0;
  return {
    score: Math.min(100, 30 + evidence + location + imageBonus),
    matchingFactors: { category: 30, keywords: evidence, location },
    imageMatch,
  };
}
