import { describe, expect, it } from "vitest";
import { nextFocusIndex } from "./modal.helpers";

describe("modal keyboard navigation", () => {
  it("wraps the last focusable element to the first", () => {
    expect(nextFocusIndex(4, 3, false)).toBe(0);
  });
  it("wraps backwards from the first to the last", () => {
    expect(nextFocusIndex(4, 0, true)).toBe(3);
  });
  it("returns the first or last when focus is outside", () => {
    expect(nextFocusIndex(4, -1, false)).toBe(0);
    expect(nextFocusIndex(4, -1, true)).toBe(3);
  });
  it("handles a modal without focusable items", () => {
    expect(nextFocusIndex(0, -1, false)).toBe(-1);
  });
});
