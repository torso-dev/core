/* oxlint-disable react-perf/jsx-no-new-function-as-prop -- a small test UI, not a hot path */
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { idPart, useRovingFocus as useNeutralRovingFocus, type A11yPlatform } from "../src/react";
import { toDomProps, useRovingFocus } from "../src/react-dom";

afterEach(cleanup);

const KEYS = ["bold", "italic", "under", "strike"];
const TEXT: Record<string, string> = { bold: "Bold", italic: "Italic", under: "Underline" };
const textOf = (k: string) => TEXT[k] ?? k;

describe("idPart", () => {
  it("keeps letters, digits and hyphens, and encodes the rest without collisions", () => {
    expect(idPart("bold-2")).toBe("bold-2");
    expect(idPart("a b")).toBe("a_20_b");
    expect(idPart("a_b")).toBe("a__b");
    expect(idPart("a_20_b")).toBe("a__20__b");
    expect(idPart("é\u{1F600}")).toBe("_e9__1f600_");
    const keys = ["a b", "a_b", "a_20_b", "a__b", "a\tb", "a", "", "_", "__"];
    const ids = keys.map(idPart);
    expect(new Set(ids).size).toBe(keys.length);
    for (const id of ids) {
      expect(id).toMatch(/^[\w-]*$/);
    }
  });
});

describe("useRovingFocus", () => {
  it("encodes keys in item ids", () => {
    const { result } = renderHook(() => useNeutralRovingFocus({ keys: ["a b"], id: "r" }));
    expect(result.current.getItemProps("a b").id).toBe("r-a_20_b");
  });

  it("puts only the active key in the Tab sequence, skipping a disabled first item", () => {
    const { result } = renderHook(() =>
      useNeutralRovingFocus({ keys: KEYS, disabled: ["bold"], id: "r" }),
    );
    expect(result.current.active).toBe("italic");
    expect(result.current.getItemProps("italic")).toMatchObject({
      id: "r-italic",
      label: "",
      tabStop: true,
    });
    expect(result.current.getItemProps("bold")).toMatchObject({ tabStop: false, disabled: true });
    expect(result.current.getItemProps("under", { label: "Underline", role: "button" })).toEqual(
      expect.objectContaining({ label: "Underline", role: "button", tabStop: false }),
    );
  });

  it("moves the active key and focus with the keyboard, controlled or not", () => {
    const focus = vi.fn<(el: unknown) => void>();
    const platform: A11yPlatform = { focus, liveRegions: true };
    const onActiveChange = vi.fn<(key: string) => void>();
    const elements: Record<string, object> = { bold: {}, italic: {}, under: {}, strike: {} };
    const { result, rerender } = renderHook(
      (p: { active?: string }) => {
        const api = useNeutralRovingFocus({ keys: KEYS, platform, onActiveChange, ...p });
        for (const k of KEYS) {
          api.getItemProps(k).ref(elements[k]);
        }
        return api;
      },
      { initialProps: {} },
    );
    let handled = false;
    act(() => {
      handled = result.current.keyDown("ArrowLeft");
    });
    expect(handled).toBe(true);
    expect(result.current.active).toBe("strike");
    expect(focus).toHaveBeenLastCalledWith(elements["strike"]);
    expect(onActiveChange).toHaveBeenLastCalledWith("strike");
    expect(result.current.keyDown("ArrowUp")).toBe(false);

    rerender({ active: "italic" });
    act(() => {
      result.current.keyDown("End");
    });
    expect(onActiveChange).toHaveBeenLastCalledWith("strike");
    expect(result.current.active).toBe("italic");
  });

  it("moves from the item the key was pressed on", () => {
    const { result } = renderHook(() => useNeutralRovingFocus({ keys: KEYS }));
    act(() => {
      result.current.keyDown("ArrowRight", { from: "under" });
    });
    expect(result.current.active).toBe("strike");
  });

  it("types ahead when it knows the items' text", () => {
    const { result } = renderHook(() => useNeutralRovingFocus({ keys: KEYS, textOf }));
    act(() => {
      result.current.keyDown("u");
    });
    expect(result.current.active).toBe("under");
    expect(result.current.keyDown("z", { ctrlKey: true })).toBe(false);
    const plain = renderHook(() => useNeutralRovingFocus({ keys: KEYS }));
    expect(plain.result.current.keyDown("u")).toBe(false);
  });

  it("moves in two dimensions in a grid", () => {
    const { result } = renderHook(() =>
      useNeutralRovingFocus({ keys: KEYS, orientation: "both", columns: 2 }),
    );
    act(() => {
      result.current.keyDown("ArrowDown");
    });
    expect(result.current.active).toBe("under");
    act(() => {
      result.current.keyDown("End");
    });
    expect(result.current.active).toBe("strike");
  });

  it("ignores a disabled or unknown key in setActive", () => {
    const { result } = renderHook(() => useNeutralRovingFocus({ keys: KEYS, disabled: ["under"] }));
    act(() => result.current.setActive("under"));
    act(() => result.current.setActive("nope"));
    expect(result.current.active).toBe("bold");
  });
});

/** A toolbar in plain elements. */
const Toolbar = () => {
  const roving = useRovingFocus({ keys: KEYS, disabled: ["under"] });
  return (
    <div
      role="toolbar"
      aria-label="Format"
      onKeyDown={(e) => {
        if (roving.keyDown(e.key, e)) {
          e.preventDefault();
        }
      }}
    >
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          {...toDomProps(roving.getItemProps(k))}
          onFocus={() => roving.setActive(k)}
        >
          {k}
        </button>
      ))}
    </div>
  );
};

describe("useRovingFocus on the DOM", () => {
  it("roves real focus and the tabIndex, skipping disabled buttons", () => {
    render(<Toolbar />);
    const bold = screen.getByRole("button", { name: "bold" });
    expect(bold.tabIndex).toBe(0);
    expect(screen.getByRole("button", { name: "italic" }).tabIndex).toBe(-1);
    bold.focus();
    fireEvent.keyDown(bold, { key: "ArrowRight" });
    const italic = screen.getByRole("button", { name: "italic" });
    expect(document.activeElement).toBe(italic);
    expect(italic.tabIndex).toBe(0);
    fireEvent.keyDown(italic, { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "strike" }));
    expect(screen.getByRole("button", { name: "under" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(bold);
  });
});
