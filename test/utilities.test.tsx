import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AnnouncerProvider,
  ErrorBoundary,
  createAnnouncer,
  createHotkeyMatcher,
  createHotkeyRegistry,
  hotkeyKeycaps,
  hotkeyLabel,
  matchesChord,
  parseChord,
  parseHotkey,
  useAnnouncer,
  useLoadMore,
  useRegisteredHotkeys,
} from "../src/react";
import { isTypingTarget, useHotkeys } from "../src/react-dom";

afterEach(() => {
  vi.useRealTimers();
});

const key = (
  k: string,
  mods: Partial<Record<"meta" | "ctrl" | "alt" | "shift", boolean>> = {},
) => ({
  key: k,
  code: /^[a-z]$/i.test(k) ? `Key${k.toUpperCase()}` : undefined,
  metaKey: !!mods.meta,
  ctrlKey: !!mods.ctrl,
  altKey: !!mods.alt,
  shiftKey: !!mods.shift,
});

describe("createAnnouncer", () => {
  it("re-announces the same words by changing the text, and clears after a while", () => {
    vi.useFakeTimers();
    const a = createAnnouncer({ clearAfter: 1000 });
    a.announce("Saved");
    expect(a.get().polite).toBe("Saved");
    a.announce("Saved");
    expect(a.get().polite).toBe("Saved ");
    a.announce("Saved");
    expect(a.get().polite).toBe("Saved");
    a.announce("Failed", "assertive");
    expect(a.get()).toEqual({ polite: "Saved", assertive: "Failed" });
    vi.advanceTimersByTime(1000);
    expect(a.get()).toEqual({ polite: "", assertive: "" });
  });

  it("ignores empty messages and clears one region on request", () => {
    const a = createAnnouncer({ clearAfter: 0 });
    a.announce("");
    expect(a.get().polite).toBe("");
    a.announce("One", { politeness: "polite" });
    a.announce("Two", "assertive");
    a.clear("polite");
    expect(a.get()).toEqual({ polite: "", assertive: "Two" });
  });

  it("feeds useAnnouncer's live regions", () => {
    const { result } = renderHook(() => useAnnouncer());
    act(() => result.current.announce("Hello"));
    expect(result.current.polite).toMatchObject({ text: "Hello", politeness: "polite" });
    expect(result.current.assertive.text).toBe("");
  });
});

/** A widget that uses every key but "i". */
const handled = (e: { key: string; preventDefault: () => void }) =>
  e.key !== "i" && e.preventDefault();

describe("hotkeys", () => {
  it("parses combos, aliases and sequences", () => {
    expect(parseChord("Mod+Shift+K")).toMatchObject({ key: "k", mod: true, shift: true });
    expect(parseChord("esc").key).toBe("escape");
    expect(parseChord("mod++").key).toBe("+");
    expect(parseHotkey("g i").map((c) => c.key)).toEqual(["g", "i"]);
    expect(() => parseChord("shift")).toThrow("has no key");
    expect(() => parseChord("hyper+k")).toThrow("Unknown modifier");
  });

  it("maps mod to ⌘ on Apple and Ctrl elsewhere", () => {
    const c = parseChord("mod+k");
    expect(matchesChord(c, key("k", { meta: true }), true)).toBe(true);
    expect(matchesChord(c, key("k", { ctrl: true }), true)).toBe(false);
    expect(matchesChord(c, key("k", { ctrl: true }), false)).toBe(true);
    expect(matchesChord(c, key("k"), false)).toBe(false);
  });

  it("lets Shift through for symbols but not letters", () => {
    expect(matchesChord(parseChord("?"), key("?", { shift: true }), false)).toBe(true);
    expect(matchesChord(parseChord("k"), key("K", { shift: true }), false)).toBe(false);
    expect(matchesChord(parseChord("shift+k"), key("K", { shift: true }), false)).toBe(true);
  });

  it("matches sequences within the timeout", () => {
    const m = createHotkeyMatcher([{ steps: [parseHotkey("g i")] }], {
      apple: false,
      timeout: 500,
    });
    expect(m.press(key("g"), 0)).toBe(-1);
    expect(m.press(key("i"), 100)).toBe(0);
    expect(m.press(key("g"), 200)).toBe(-1);
    expect(m.press(key("i"), 900)).toBe(-1);
    expect(m.press(key("g"), 1000)).toBe(-1);
    expect(m.press(key("g"), 1100)).toBe(-1);
    expect(m.press(key("i"), 1200)).toBe(0);
  });

  it("prints keycaps and speakable labels", () => {
    expect(hotkeyKeycaps("mod+k", true)).toEqual([["⌘", "K"]]);
    expect(hotkeyKeycaps("mod+shift+k", false)).toEqual([["Shift", "Ctrl", "K"]]);
    expect(hotkeyLabel("g i", false)).toBe("G then I");
    expect(hotkeyLabel("mod+k", true)).toBe("Command K");
  });

  it("knows a typing target", () => {
    const input = document.createElement("input");
    const box = document.createElement("input");
    box.type = "checkbox";
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(box)).toBe(false);
    expect(isTypingTarget(document.createElement("textarea"))).toBe(true);
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
  });

  it("useHotkeys fires on the document, skips inputs, and registers described keys", () => {
    const registry = createHotkeyRegistry();
    const open = vi.fn<() => void>();
    const esc = vi.fn<() => void>();
    const Probe = () => {
      useHotkeys(
        [
          { keys: "?", handler: open, description: "Show shortcuts" },
          { keys: "escape", handler: esc, allowInInputs: true },
        ],
        { registry },
      );
      const listed = useRegisteredHotkeys(registry);
      return (
        <>
          <input aria-label="Field" />
          <p>{listed.map((e) => e.description).join(",")}</p>
        </>
      );
    };
    const { unmount } = render(<Probe />);
    expect(screen.getByText("Show shortcuts")).toBeTruthy();
    fireEvent.keyDown(document, { key: "?", shiftKey: true });
    expect(open).toHaveBeenCalledTimes(1);
    const field = screen.getByLabelText("Field");
    fireEvent.keyDown(field, { key: "?", shiftKey: true });
    expect(open).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(field, { key: "Escape" });
    expect(esc).toHaveBeenCalledTimes(1);
    unmount();
    expect(registry.list()).toEqual([]);
  });

  it("useHotkeys ignores keys a widget already handled, and their sequences", () => {
    const esc = vi.fn<() => void>();
    const go = vi.fn<() => void>();
    const Probe = () => {
      useHotkeys([
        { keys: "escape", handler: esc },
        { keys: "g i", handler: go },
      ]);
      return (
        <button type="button" onKeyDown={handled}>
          Menu
        </button>
      );
    };
    const { unmount } = render(<Probe />);
    const menu = screen.getByRole("button");
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(esc).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(esc).toHaveBeenCalledTimes(1);
    // The widget used the "g", so the "i" after it doesn't complete "g i".
    fireEvent.keyDown(document, { key: "g" });
    fireEvent.keyDown(menu, { key: "g" });
    fireEvent.keyDown(menu, { key: "i" });
    expect(go).not.toHaveBeenCalled();
    unmount();
  });
});

const KEYS = [[0], [1], [2], [3]] as const;
const fallback = ({ error, reset }: { error: unknown; reset: () => void }) => (
  <button onClick={reset}>{(error as Error).message}</button>
);

describe("ErrorBoundary", () => {
  it("renders the fallback, reports, and resets on retry and on resetKeys", () => {
    let broken = true;
    const Boom = () => {
      if (broken) {
        throw new Error("boom");
      }
      return <p>fine</p>;
    };
    const onError = vi.fn<(e: unknown) => void>();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const tree = (k: number) => (
      <ErrorBoundary resetKeys={KEYS[k]} onError={onError} fallback={fallback}>
        <Boom />
      </ErrorBoundary>
    );
    const { rerender } = render(tree(1));
    expect(screen.getByRole("button").textContent).toBe("boom");
    expect(onError).toHaveBeenCalledTimes(1);
    broken = false;
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("fine")).toBeTruthy();
    broken = true;
    rerender(tree(2));
    expect(screen.getByRole("button")).toBeTruthy();
    broken = false;
    rerender(tree(3));
    expect(screen.getByText("fine")).toBeTruthy();
    spy.mockRestore();
  });
});

const said: string[] = [];
const announce = (m: string) => {
  said.push(m);
};
const Announced = ({ children }: { children?: ReactNode }) => (
  <AnnouncerProvider announce={announce}>{children}</AnnouncerProvider>
);

describe("useLoadMore", () => {
  it("tracks a promise, announces what arrived, and turns errors into a retry", async () => {
    let fail = false;
    const { result } = renderHook(
      () => {
        const [items, setItems] = useState(20);
        const api = useLoadMore({
          count: items,
          hasMore: items < 40,
          onLoadMore: async () => {
            await Promise.resolve();
            if (fail) {
              throw new Error("Network down");
            }
            setItems((n) => n + 20);
          },
        });
        return { api, items };
      },
      { wrapper: Announced },
    );

    fail = true;
    await act(async () => result.current.api.load());
    expect(result.current.api.status).toBe("error");
    expect(said.at(-1)).toBe("Network down");
    act(() => result.current.api.load({ auto: true }));
    expect(result.current.api.status).toBe("error");

    fail = false;
    await act(async () => result.current.api.load());
    expect(result.current.items).toBe(40);
    expect(result.current.api.status).toBe("done");
    expect(said.at(-1)).toBe("20 more loaded. End of list");
  });
});
