import { describe, expect, it } from "vitest";

import { nextRovingIndex, rovingTypeaheadIndex, rovingTypeaheadQuery } from "../src";

describe("nextRovingIndex", () => {
  it("moves along a horizontal list, wrapping, and ignores the other arrows", () => {
    expect(nextRovingIndex("ArrowRight", 0, 3)).toBe(1);
    expect(nextRovingIndex("ArrowRight", 2, 3)).toBe(0);
    expect(nextRovingIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(nextRovingIndex("ArrowDown", 0, 3)).toBeNull();
    expect(nextRovingIndex("Enter", 0, 3)).toBeNull();
    expect(nextRovingIndex("ArrowRight", 0, 0)).toBeNull();
  });

  it("moves along a vertical list with Up and Down", () => {
    const o = { orientation: "vertical" } as const;
    expect(nextRovingIndex("ArrowDown", 0, 3, o)).toBe(1);
    expect(nextRovingIndex("ArrowUp", 0, 3, o)).toBe(2);
    expect(nextRovingIndex("ArrowRight", 0, 3, o)).toBeNull();
  });

  it("stops at the ends without wrap", () => {
    expect(nextRovingIndex("ArrowRight", 2, 3, { wrap: false })).toBeNull();
    expect(nextRovingIndex("ArrowLeft", 0, 3, { wrap: false })).toBeNull();
  });

  it("swaps Left and Right in right-to-left layouts", () => {
    expect(nextRovingIndex("ArrowLeft", 0, 3, { rtl: true })).toBe(1);
    expect(nextRovingIndex("ArrowRight", 0, 3, { rtl: true })).toBe(2);
  });

  it("goes to the first and last enabled item with Home and End", () => {
    const ends = { disabled: (i: number) => i === 0 || i === 4 };
    expect(nextRovingIndex("Home", 2, 5, ends)).toBe(1);
    expect(nextRovingIndex("End", 2, 5, ends)).toBe(3);
  });

  it("skips disabled items, wrapping past them, and stays put when none is left", () => {
    expect(nextRovingIndex("ArrowRight", 0, 4, { disabled: (i) => i === 1 })).toBe(2);
    expect(nextRovingIndex("ArrowRight", 2, 4, { disabled: (i) => i === 3 })).toBe(0);
    expect(nextRovingIndex("ArrowRight", 0, 3, { disabled: (i) => i !== 0 })).toBe(0);
    expect(nextRovingIndex("Home", 0, 2, { disabled: () => true })).toBeNull();
  });

  describe("a grid", () => {
    // 0 1 2
    // 3 4 5
    // 6 7
    const g = { orientation: "both", columns: 3 } as const;

    it("moves by a row with Up and Down, wrapping to the column's other end", () => {
      expect(nextRovingIndex("ArrowDown", 1, 8, g)).toBe(4);
      expect(nextRovingIndex("ArrowDown", 7, 8, g)).toBe(1);
      expect(nextRovingIndex("ArrowUp", 2, 8, g)).toBe(5);
      expect(nextRovingIndex("ArrowUp", 1, 8, g)).toBe(7);
      expect(nextRovingIndex("ArrowDown", 5, 8, { ...g, wrap: false })).toBeNull();
    });

    it("moves on to the next row with Right, or stops at the row's end without wrap", () => {
      expect(nextRovingIndex("ArrowRight", 2, 8, g)).toBe(3);
      expect(nextRovingIndex("ArrowLeft", 0, 8, g)).toBe(7);
      expect(nextRovingIndex("ArrowRight", 2, 8, { ...g, wrap: false })).toBeNull();
      expect(nextRovingIndex("ArrowRight", 1, 8, { ...g, wrap: false })).toBe(2);
    });

    it("keeps Home and End in the row, and goes to the grid's ends with Ctrl", () => {
      expect(nextRovingIndex("Home", 4, 8, g)).toBe(3);
      expect(nextRovingIndex("End", 6, 8, g)).toBe(7);
      expect(nextRovingIndex("Home", 4, 8, { ...g, modifiers: { ctrlKey: true } })).toBe(0);
      expect(nextRovingIndex("End", 4, 8, { ...g, modifiers: { metaKey: true } })).toBe(7);
    });

    it("passes over disabled cells in the column", () => {
      expect(nextRovingIndex("ArrowDown", 1, 8, { ...g, disabled: (i) => i === 4 })).toBe(7);
    });
  });
});

describe("type-ahead", () => {
  it("builds a query until a pause, and lets Space through when nothing is typed", () => {
    const a = rovingTypeaheadQuery({ query: "", at: 0 }, "b", 1000);
    expect(a).toEqual({ query: "b", at: 1000 });
    expect(rovingTypeaheadQuery(a!, "a", 1200)).toEqual({ query: "ba", at: 1200 });
    expect(rovingTypeaheadQuery(a!, "c", 2000)).toEqual({ query: "c", at: 2000 });
    expect(rovingTypeaheadQuery({ query: "", at: 0 }, " ", 10)).toBeNull();
    expect(rovingTypeaheadQuery({ query: "", at: 0 }, "Enter", 10)).toBeNull();
  });

  it("finds the next match after the current item, cycling on a repeated letter", () => {
    const texts = ["Apple", "Banana", "Blueberry", "Cherry"];
    expect(rovingTypeaheadIndex(texts, 0, "b")).toBe(1);
    expect(rovingTypeaheadIndex(texts, 1, "bb")).toBe(2);
    expect(rovingTypeaheadIndex(texts, 0, "blu")).toBe(2);
    expect(rovingTypeaheadIndex(texts, 0, "z")).toBe(-1);
    expect(rovingTypeaheadIndex(texts, 0, "b", (i) => i === 1)).toBe(2);
  });
});
