import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  contains,
  findConflicts,
  findFreeSlots,
  findOverlappingPairs,
  fitsWithinAny,
  hasConflict,
  mergeIntervals,
  overlaps,
  selectMaxNonOverlapping,
} from "./intervalScheduling";

const iv = (start: number, end: number) => ({ start, end });

describe("overlaps", () => {
  it("detects partial, nested and identical overlaps", () => {
    assert.equal(overlaps(iv(0, 10), iv(5, 15)), true);
    assert.equal(overlaps(iv(0, 10), iv(2, 4)), true);
    assert.equal(overlaps(iv(0, 10), iv(0, 10)), true);
  });

  it("treats back-to-back intervals as non-conflicting", () => {
    assert.equal(overlaps(iv(0, 10), iv(10, 20)), false);
    assert.equal(overlaps(iv(10, 20), iv(0, 10)), false);
  });

  it("returns false for disjoint intervals", () => {
    assert.equal(overlaps(iv(0, 5), iv(6, 9)), false);
  });
});

describe("conflict helpers", () => {
  const existing = [iv(0, 10), iv(20, 30), iv(40, 50)];

  it("findConflicts returns every clashing interval", () => {
    assert.deepEqual(findConflicts(iv(5, 25), existing), [iv(0, 10), iv(20, 30)]);
  });

  it("hasConflict is false for a gap", () => {
    assert.equal(hasConflict(iv(10, 20), existing), false);
    assert.equal(hasConflict(iv(10, 21), existing), true);
  });

  it("contains / fitsWithinAny require full containment", () => {
    assert.equal(contains(iv(0, 100), iv(10, 20)), true);
    assert.equal(contains(iv(0, 100), iv(90, 110)), false);
    assert.equal(fitsWithinAny(iv(10, 20), [iv(0, 5), iv(8, 25)]), true);
    assert.equal(fitsWithinAny(iv(10, 30), [iv(0, 5), iv(8, 25)]), false);
  });
});

describe("findOverlappingPairs", () => {
  it("finds all overlapping pairs and ignores touching intervals", () => {
    const pairs = findOverlappingPairs([iv(0, 10), iv(5, 15), iv(15, 20), iv(12, 18)]);
    assert.equal(pairs.length, 3);
    assert.deepEqual(findOverlappingPairs([iv(0, 5), iv(5, 10)]), []);
  });
});

describe("mergeIntervals", () => {
  it("merges overlapping and touching intervals", () => {
    assert.deepEqual(mergeIntervals([iv(5, 8), iv(0, 3), iv(2, 6), iv(10, 12), iv(12, 14)]), [iv(0, 8), iv(10, 14)]);
  });

  it("drops invalid intervals and handles empty input", () => {
    assert.deepEqual(mergeIntervals([]), []);
    assert.deepEqual(mergeIntervals([iv(5, 5), iv(9, 3)]), []);
  });
});

describe("findFreeSlots", () => {
  it("returns gaps around busy blocks", () => {
    assert.deepEqual(findFreeSlots(iv(0, 100), [iv(10, 20), iv(50, 60)]), [iv(0, 10), iv(20, 50), iv(60, 100)]);
  });

  it("honours the minimum duration", () => {
    assert.deepEqual(findFreeSlots(iv(0, 100), [iv(10, 20), iv(25, 90)], 10), [iv(0, 10), iv(90, 100)]);
  });

  it("ignores busy blocks outside the window and returns whole window if free", () => {
    assert.deepEqual(findFreeSlots(iv(50, 100), [iv(0, 10), iv(200, 300)]), [iv(50, 100)]);
  });

  it("returns nothing when fully booked", () => {
    assert.deepEqual(findFreeSlots(iv(0, 10), [iv(-5, 20)]), []);
  });
});

describe("selectMaxNonOverlapping", () => {
  it("picks the maximum number of compatible intervals (earliest finish first)", () => {
    const chosen = selectMaxNonOverlapping([iv(0, 100), iv(0, 10), iv(10, 20), iv(15, 30), iv(30, 40)]);
    assert.deepEqual(chosen, [iv(0, 10), iv(10, 20), iv(30, 40)]);
  });

  it("returns an empty list for empty input", () => {
    assert.deepEqual(selectMaxNonOverlapping([]), []);
  });
});
