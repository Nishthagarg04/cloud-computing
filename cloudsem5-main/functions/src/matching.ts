export interface ComparableLostItem {
  category: string;
  locationLost: string;
  keywords: readonly string[];
}

export interface ComparableFoundItem {
  category: string;
  locationFound: string;
  keywords: readonly string[];
}

export interface MatchCalculationResult {
  score: number;
  matchingFactors: {
    category: number;
    keywords: number;
    location: number;
  };
}

export function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeKeywords(keywords: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of keywords) {
    const normalized = normalizeText(raw);
    if (normalized.length > 0 && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }

  return result;
}

export function calculateCategoryScore(
  lostCategory: string,
  foundCategory: string,
): number {
  return normalizeText(lostCategory) === normalizeText(foundCategory) ? 30 : 0;
}

export function calculateKeywordScore(
  lostKeywords: readonly string[],
  foundKeywords: readonly string[],
): number {
  const normLost = normalizeKeywords(lostKeywords);
  if (normLost.length === 0) {
    return 0;
  }

  const normFoundSet = new Set(normalizeKeywords(foundKeywords));
  let commonCount = 0;

  for (const kw of normLost) {
    if (normFoundSet.has(kw)) {
      commonCount += 1;
    }
  }

  const rawScore = (commonCount / normLost.length) * 50;
  return Math.min(Math.max(rawScore, 0), 50);
}

export function calculateLocationScore(
  lostLocation: string,
  foundLocation: string,
): number {
  return normalizeText(lostLocation) === normalizeText(foundLocation) ? 20 : 0;
}

export function calculateMatch(
  lostItem: ComparableLostItem,
  foundItem: ComparableFoundItem,
): MatchCalculationResult {
  const categoryScore = calculateCategoryScore(
    lostItem.category,
    foundItem.category,
  );
  const keywordScore = calculateKeywordScore(
    lostItem.keywords,
    foundItem.keywords,
  );
  const locationScore = calculateLocationScore(
    lostItem.locationLost,
    foundItem.locationFound,
  );

  const rawTotal = categoryScore + keywordScore + locationScore;
  const score = Math.min(Math.max(rawTotal, 0), 100);

  return {
    score,
    matchingFactors: {
      category: categoryScore,
      keywords: keywordScore,
      location: locationScore,
    },
  };
}
