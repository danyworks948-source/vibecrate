import { describe, expect, it } from "vitest";
import { computeReorderPayload } from "../reorder";

describe("computeReorderPayload", () => {
  it("returns null for a no-op move", () => {
    expect(computeReorderPayload(5, 5)).toBeNull();
  });

  it("adds +1 to insert_before when moving downward (matches Spotify's reference example)", () => {
    // Spotify's own docs example: item at index 1 moved to land at
    // final index 2 requires insert_before = 3.
    expect(computeReorderPayload(1, 2)).toEqual({
      range_start: 1,
      insert_before: 3,
      range_length: 1,
    });
  });

  it("does not adjust insert_before when moving upward", () => {
    expect(computeReorderPayload(5, 1)).toEqual({
      range_start: 5,
      insert_before: 1,
      range_length: 1,
    });
  });

  it("handles moving to the very end of the list", () => {
    // A 10-track playlist, moving index 0 to become the last track (index 9).
    expect(computeReorderPayload(0, 9)).toEqual({
      range_start: 0,
      insert_before: 10,
      range_length: 1,
    });
  });

  it("handles moving to the very start of the list", () => {
    expect(computeReorderPayload(9, 0)).toEqual({
      range_start: 9,
      insert_before: 0,
      range_length: 1,
    });
  });

  it("supports multi-item ranges for future batch-move use", () => {
    expect(computeReorderPayload(2, 6, 3)).toEqual({
      range_start: 2,
      insert_before: 7,
      range_length: 3,
    });
  });
});
