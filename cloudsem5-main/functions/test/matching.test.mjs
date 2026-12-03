import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeText,
  normalizeKeywords,
  calculateCategoryScore,
  calculateKeywordScore,
  calculateLocationScore,
  calculateMatch,
} from "../lib/matching.js";

test("TEST GROUP 1 — normalizeText", async (t) => {
  await t.test("converts uppercase to lowercase", () => {
    assert.equal(normalizeText("ELECTRONICS"), "electronics");
  });

  await t.test("trims leading whitespace", () => {
    assert.equal(normalizeText("   library"), "library");
  });

  await t.test("trims trailing whitespace", () => {
    assert.equal(normalizeText("library   "), "library");
  });

  await t.test("handles already-normalized text", () => {
    assert.equal(normalizeText("bottle"), "bottle");
  });

  await t.test("handles an empty string", () => {
    assert.equal(normalizeText(""), "");
  });
});

test("TEST GROUP 2 — normalizeKeywords", async (t) => {
  await t.test("normalizes case", () => {
    assert.deepEqual(normalizeKeywords(["BLUE", "Bottle"]), ["blue", "bottle"]);
  });

  await t.test("trims whitespace", () => {
    assert.deepEqual(normalizeKeywords(["  blue  ", " bottle "]), ["blue", "bottle"]);
  });

  await t.test("removes empty strings", () => {
    assert.deepEqual(normalizeKeywords(["blue", "", "   ", "bottle"]), ["blue", "bottle"]);
  });

  await t.test("removes duplicate normalized values", () => {
    assert.deepEqual(normalizeKeywords(["blue", "BLUE", " Blue ", "bottle"]), ["blue", "bottle"]);
  });

  await t.test("preserves deterministic output", () => {
    assert.deepEqual(normalizeKeywords(["apple", "banana", "apple", "cherry"]), ["apple", "banana", "cherry"]);
  });
});

test("TEST GROUP 3 — calculateCategoryScore", async (t) => {
  await t.test("exact match returns 30", () => {
    assert.equal(calculateCategoryScore("Electronics", "Electronics"), 30);
  });

  await t.test("different values return 0", () => {
    assert.equal(calculateCategoryScore("Electronics", "Clothing"), 0);
  });

  await t.test("case-insensitive comparison works", () => {
    assert.equal(calculateCategoryScore("Electronics", "electronics"), 30);
  });

  await t.test("whitespace-normalized comparison works", () => {
    assert.equal(calculateCategoryScore("  Electronics  ", "electronics"), 30);
  });
});

test("TEST GROUP 4 — calculateKeywordScore", async (t) => {
  await t.test("complete overlap returns 50", () => {
    assert.equal(calculateKeywordScore(["blue", "bottle"], ["blue", "bottle"]), 50);
  });

  await t.test("zero overlap returns 0", () => {
    assert.equal(calculateKeywordScore(["blue", "bottle"], ["red", "phone"]), 0);
  });

  await t.test("partial overlap returns mathematically correct proportional score", () => {
    // 1 out of 2 common = 0.5 * 50 = 25
    assert.equal(calculateKeywordScore(["blue", "bottle"], ["blue", "phone"]), 25);
  });

  await t.test("duplicate keywords are not counted multiple times", () => {
    assert.equal(calculateKeywordScore(["blue", "blue"], ["blue"]), 50);
  });

  await t.test("case differences are normalized", () => {
    assert.equal(calculateKeywordScore(["BLUE"], ["blue"]), 50);
  });

  await t.test("whitespace differences are normalized", () => {
    assert.equal(calculateKeywordScore(["  blue  "], ["blue"]), 50);
  });

  await t.test("empty lost keyword list returns 0", () => {
    assert.equal(calculateKeywordScore([], ["blue"]), 0);
  });

  await t.test("empty normalized lost keyword list returns 0", () => {
    assert.equal(calculateKeywordScore(["", "   "], ["blue"]), 0);
  });

  await t.test("result never exceeds 50", () => {
    assert.equal(calculateKeywordScore(["blue"], ["blue", "extra1", "extra2"]), 50);
  });
});

test("TEST GROUP 5 — calculateLocationScore", async (t) => {
  await t.test("exact normalized match returns 20", () => {
    assert.equal(calculateLocationScore("Library", "Library"), 20);
  });

  await t.test("different location returns 0", () => {
    assert.equal(calculateLocationScore("Library", "Cafeteria"), 0);
  });

  await t.test("case normalization works", () => {
    assert.equal(calculateLocationScore("Library", "library"), 20);
  });

  await t.test("whitespace normalization works", () => {
    assert.equal(calculateLocationScore("  Library  ", "library"), 20);
  });
});

test("TEST GROUP 6 — calculateMatch", async (t) => {
  await t.test("1. Perfect match: category = 30, keywords = 50, location = 20, total = 100", () => {
    const lostItem = {
      category: "Electronics",
      locationLost: "Library",
      keywords: ["blue", "bottle"],
    };
    const foundItem = {
      category: "Electronics",
      locationFound: "Library",
      keywords: ["blue", "bottle"],
    };
    const result = calculateMatch(lostItem, foundItem);
    assert.deepEqual(result, {
      score: 100,
      matchingFactors: {
        category: 30,
        keywords: 50,
        location: 20,
      },
    });
  });

  await t.test("2. No match: category = 0, keywords = 0, location = 0, total = 0", () => {
    const lostItem = {
      category: "Electronics",
      locationLost: "Library",
      keywords: ["blue", "bottle"],
    };
    const foundItem = {
      category: "Clothing",
      locationFound: "Gym",
      keywords: ["red", "shirt"],
    };
    const result = calculateMatch(lostItem, foundItem);
    assert.deepEqual(result, {
      score: 0,
      matchingFactors: {
        category: 0,
        keywords: 0,
        location: 0,
      },
    });
  });

  await t.test("3. Partial keyword match: exact factor values and total sum", () => {
    const lostItem = {
      category: "Electronics",
      locationLost: "Library",
      keywords: ["blue", "bottle"],
    };
    const foundItem = {
      category: "Electronics",
      locationFound: "Cafeteria",
      keywords: ["blue", "phone"],
    };
    const result = calculateMatch(lostItem, foundItem);
    assert.deepEqual(result, {
      score: 55, // 30 (category) + 25 (keywords) + 0 (location)
      matchingFactors: {
        category: 30,
        keywords: 25,
        location: 0,
      },
    });
  });

  await t.test("4. Category-only match: total = 30", () => {
    const lostItem = {
      category: "Electronics",
      locationLost: "Library",
      keywords: ["blue"],
    };
    const foundItem = {
      category: "Electronics",
      locationFound: "Cafeteria",
      keywords: ["red"],
    };
    const result = calculateMatch(lostItem, foundItem);
    assert.equal(result.score, 30);
    assert.equal(result.matchingFactors.category, 30);
    assert.equal(result.matchingFactors.keywords, 0);
    assert.equal(result.matchingFactors.location, 0);
  });

  await t.test("5. Location-only match: total = 20", () => {
    const lostItem = {
      category: "Clothing",
      locationLost: "Library",
      keywords: ["blue"],
    };
    const foundItem = {
      category: "Electronics",
      locationFound: "Library",
      keywords: ["red"],
    };
    const result = calculateMatch(lostItem, foundItem);
    assert.equal(result.score, 20);
    assert.equal(result.matchingFactors.category, 0);
    assert.equal(result.matchingFactors.keywords, 0);
    assert.equal(result.matchingFactors.location, 20);
  });

  await t.test("6. Score boundaries: score is never below 0 or above 100", () => {
    const lostItem = {
      category: "Electronics",
      locationLost: "Library",
      keywords: ["a", "b"],
    };
    const foundItem = {
      category: "Electronics",
      locationFound: "Library",
      keywords: ["a", "b"],
    };
    const result = calculateMatch(lostItem, foundItem);
    assert.ok(result.score >= 0 && result.score <= 100);
  });
});

test("TEST GROUP 7 — THRESHOLD BOUNDARY SUPPORT", async (t) => {
  await t.test("can produce score below threshold 50", () => {
    const lostItem = { category: "Electronics", locationLost: "Library", keywords: ["a"] };
    const foundItem = { category: "Electronics", locationFound: "Cafeteria", keywords: ["b"] };
    const result = calculateMatch(lostItem, foundItem);
    assert.equal(result.score, 30);
    assert.ok(result.score < 50);
  });

  await t.test("can produce score exactly at threshold 50", () => {
    const lostItem = { category: "Clothing", locationLost: "Library", keywords: ["blue", "bottle"] };
    const foundItem = { category: "Electronics", locationFound: "Cafeteria", keywords: ["blue", "bottle"] };
    const result = calculateMatch(lostItem, foundItem);
    assert.equal(result.score, 50);
    assert.equal(result.score, 50);
  });

  await t.test("can produce score above threshold 50", () => {
    const lostItem = { category: "Electronics", locationLost: "Library", keywords: ["blue", "bottle"] };
    const foundItem = { category: "Electronics", locationFound: "Library", keywords: ["blue", "phone"] };
    const result = calculateMatch(lostItem, foundItem);
    assert.equal(result.score, 75); // 30 + 25 + 20
    assert.ok(result.score > 50);
  });
});
