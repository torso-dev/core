import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useActiveIndex,
  useControllable,
  useDebouncedValue,
  useFocusRegistry,
  useNow,
  type A11yPlatform,
} from "../src/react";
import { domPlatform, toDomLive, toDomProps } from "../src/react-dom";

afterEach(() => {
  vi.useRealTimers();
});

const ref = () => {};

describe("useControllable", () => {
  it("keeps its own state when uncontrolled, and only reports when controlled", () => {
    const onChange = vi.fn<(v: number) => void>();
    const free = renderHook(() => useControllable<number>(undefined, 1, onChange));
    act(() => free.result.current[1](2));
    expect(free.result.current[0]).toBe(2);
    expect(onChange).toHaveBeenLastCalledWith(2);
    const held = renderHook(() => useControllable<number>(5, 1, onChange));
    act(() => held.result.current[1](6));
    expect(held.result.current[0]).toBe(5);
    expect(onChange).toHaveBeenLastCalledWith(6);
  });
});

describe("useDebouncedValue", () => {
  it("follows the value once it holds still", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 100), {
      initialProps: { v: "a" },
    });
    rerender({ v: "ab" });
    expect(result.current).toBe("a");
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe("ab");
  });
});

describe("useFocusRegistry", () => {
  it("focuses the first registered key after the next commit", () => {
    const focus = vi.fn<(el: unknown) => void>();
    const platform: A11yPlatform = { focus, liveRegions: true };
    const a = { name: "a" };
    const { result, rerender } = renderHook(
      ({ commit }) => {
        const r = useFocusRegistry(platform, commit);
        r.refFor("a")(a);
        return r;
      },
      { initialProps: { commit: 0 } },
    );
    expect(result.current.refFor("a")).toBe(result.current.refFor("a"));
    result.current.request(["missing", "a"]);
    rerender({ commit: 1 });
    expect(focus).toHaveBeenCalledWith(a);
    expect(result.current.has("a")).toBe(true);
    expect(result.current.focus(["missing"])).toBe(false);
  });
});

// A platform that says what has focus, as the DOM one does.
const setupRequests = () => {
  let focused: unknown = null;
  const focus = vi.fn<(el: unknown) => void>((el) => {
    focused = el;
  });
  const platform: A11yPlatform = { focus, liveRegions: true, activeElement: () => focused };
  const a = { name: "a" };
  const hook = renderHook(
    ({ commit }) => {
      const r = useFocusRegistry(platform, commit);
      r.refFor("a")(a);
      return r;
    },
    { initialProps: { commit: 0 } },
  );
  return { ...hook, focus, a, moveFocus: (el: unknown) => (focused = el) };
};

describe("useFocusRegistry requests", () => {
  it("waits for a controlled owner that commits the change later", () => {
    const { result, rerender, focus, a, moveFocus } = setupRequests();
    moveFocus({ name: "remove button" });
    result.current.request(["a"]);
    rerender({ commit: 0 });
    expect(focus).not.toHaveBeenCalled();
    rerender({ commit: 1 });
    expect(focus).toHaveBeenCalledExactlyOnceWith(a);
  });

  it("drops a request once the user has moved focus, so a later commit doesn't steal it", () => {
    const { result, rerender, focus, moveFocus } = setupRequests();
    moveFocus({ name: "remove button" });
    // The owner rejects the change; the user goes on to another control.
    result.current.request(["a"]);
    moveFocus({ name: "search field" });
    rerender({ commit: 1 });
    rerender({ commit: 2 });
    expect(focus).not.toHaveBeenCalled();
  });

  it("still applies when the change removed the focused element (focus fell to nothing)", () => {
    const { result, rerender, focus, a, moveFocus } = setupRequests();
    moveFocus({ name: "remove button" });
    result.current.request(["a"]);
    moveFocus(null);
    rerender({ commit: 1 });
    expect(focus).toHaveBeenCalledWith(a);
  });

  it("is one stable object, safe in effect dependencies", () => {
    const { result, rerender } = setupRequests();
    const first = result.current;
    rerender({ commit: 1 });
    expect(result.current).toBe(first);
  });
});

describe("useActiveIndex", () => {
  it("moves with the arrows, Home and End, and clears on Escape", () => {
    const { result } = renderHook(() => useActiveIndex(3));
    act(() => {
      result.current.onKey("ArrowRight");
    });
    expect(result.current.active).toBe(0);
    act(() => {
      result.current.onKey("End");
    });
    expect(result.current.active).toBe(2);
    act(() => {
      expect(result.current.onKey("Escape")).toBe(true);
    });
    expect(result.current.active).toBeNull();
    expect(result.current.onKey("x")).toBe(false);
  });
});

describe("useNow", () => {
  it("returns a fixed time without a timer, or ticks", () => {
    expect(renderHook(() => useNow(42)).result.current).toBe(42);
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const { result } = renderHook(() => useNow(undefined, 10));
    vi.setSystemTime(2000);
    act(() => {
      vi.advanceTimersByTime(10);
    });
    expect(result.current).toBe(Date.now());
    expect(result.current).toBeGreaterThanOrEqual(2000);
  });
});

describe("the DOM adapter", () => {
  it("maps a descriptor and a live region to DOM props", () => {
    expect(
      toDomProps({ id: "x", label: "Name", error: "Bad", errorId: "x-err", role: "button", ref }),
    ).toMatchObject({
      id: "x",
      role: "button",
      "aria-label": "Name",
      "aria-invalid": true,
      "aria-describedby": "x-err",
    });
    expect(toDomProps({ id: "y", label: "Name", labelledBy: "y-l", ref })["aria-label"]).toBe(
      undefined,
    );
    expect(toDomLive({ id: "l", text: "3 results", politeness: "polite" })).toEqual({
      id: "l",
      "aria-live": "polite",
      "aria-atomic": true,
    });
  });

  it("maps grid state to aria-* props and the roving tabIndex", () => {
    expect(
      toDomProps({
        id: "h",
        label: "",
        role: "columnheader",
        colIndex: 2,
        sort: "ascending",
        tabStop: true,
        ref,
      }),
    ).toMatchObject({
      role: "columnheader",
      "aria-label": undefined,
      "aria-colindex": 2,
      "aria-sort": "ascending",
      tabIndex: 0,
    });
    expect(
      toDomProps({ id: "c", label: "", readOnly: true, colSpan: 2, tabStop: false, ref }),
    ).toMatchObject({ "aria-readonly": true, "aria-colspan": 2, tabIndex: -1 });
    expect(toDomProps({ id: "x", label: "Name", ref }).tabIndex).toBeUndefined();
  });

  it("maps combobox and option state to aria-* props", () => {
    expect(
      toDomProps({
        id: "c",
        label: "Fruit",
        role: "combobox",
        expanded: false,
        controls: "c-list",
        activeDescendant: "c-list-2",
        autocomplete: "list",
        describedBy: "c-help",
        error: "Pick one",
        errorId: "c-err",
        busy: true,
        ref,
      }),
    ).toMatchObject({
      role: "combobox",
      "aria-expanded": false,
      "aria-controls": "c-list",
      "aria-activedescendant": "c-list-2",
      "aria-autocomplete": "list",
      "aria-describedby": "c-err c-help",
      "aria-busy": true,
    });
    expect(
      toDomProps({ id: "o", label: "Apple", role: "option", selected: false, disabled: true, ref }),
    ).toMatchObject({ "aria-selected": false, "aria-disabled": true });
    expect(
      toDomProps({ id: "l", label: "Fruit", role: "listbox", multiselectable: true, ref }),
    ).toMatchObject({ "aria-multiselectable": true });
    expect(
      toDomProps({ id: "m", label: "Wrap", role: "menuitemcheckbox", checked: false, ref }),
    ).toMatchObject({ role: "menuitemcheckbox", "aria-checked": false });
    expect(
      toDomProps({ id: "t", label: "More", role: "button", hasPopup: "menu", ref }),
    ).toMatchObject({ "aria-haspopup": "menu" });
    expect(toDomProps({ id: "p", label: "Plain", ref })["aria-describedby"]).toBeUndefined();
  });

  it("maps a modal dialog to aria-modal, and leaves it out otherwise", () => {
    expect(
      toDomProps({ id: "d", label: "Settings", role: "alertdialog", modal: true, ref }),
    ).toMatchObject({ role: "alertdialog", "aria-modal": true });
    expect(toDomProps({ id: "d", label: "Settings", role: "dialog", ref })["aria-modal"]).toBe(
      undefined,
    );
  });

  it("maps range values, switches and a bare invalid to aria-* props", () => {
    expect(
      toDomProps({
        id: "s",
        label: "Volume",
        role: "slider",
        valueNow: 30,
        valueMin: 0,
        valueMax: 100,
        valueText: "30%",
        ref,
      }),
    ).toMatchObject({
      role: "slider",
      "aria-valuenow": 30,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuetext": "30%",
    });
    expect(
      toDomProps({ id: "w", label: "Wi-Fi", role: "switch", checked: true, ref }),
    ).toMatchObject({ role: "switch", "aria-checked": true });
    expect(toDomProps({ id: "n", label: "Age", invalid: true, ref })).toMatchObject({
      "aria-invalid": true,
      "aria-describedby": undefined,
    });
    const plain = toDomProps({ id: "p", label: "Plain", ref });
    expect(plain["aria-invalid"]).toBeUndefined();
    expect(plain["aria-valuenow"]).toBeUndefined();
  });

  it("focuses a container's first focusable control", () => {
    const div = document.createElement("div");
    div.innerHTML = '<span></span><button tabindex="-1">skip</button><input />';
    document.body.append(div);
    domPlatform.focus(div);
    expect(document.activeElement).toBe(div.querySelector("input"));
    div.remove();
  });
});
