import { describe, expect, it, vi } from "vitest";

const rn = vi.hoisted(() => ({
  sendAccessibilityEvent: vi.fn<(el: unknown, event: string) => void>(),
  announceForAccessibility: vi.fn<(message: string) => void>(),
  announceForAccessibilityWithOptions: vi.fn<(message: string, o: { queue?: boolean }) => void>(),
}));

// React Native can't load under Node; the adapter only needs these.
vi.mock("react-native", () => ({
  AccessibilityInfo: rn,
  Platform: { OS: "ios" },
}));

const {
  drainAnnouncements,
  focusNative,
  nativeAnnounce,
  nativePlatform,
  toNativeLive,
  toNativeProps,
} = await import("../src/react-native");

const ref = () => {};

describe("the React Native adapter", () => {
  it("maps a descriptor to accessibility props", () => {
    expect(
      toNativeProps({
        id: "x-a-value",
        label: "Condition 1 value",
        error: "Choose a value for Trade",
        role: "button",
        ref,
      }),
    ).toEqual({
      nativeID: "x-a-value",
      ref,
      role: "button",
      accessibilityLabel: "Condition 1 value",
      accessibilityHint: "Choose a value for Trade",
      accessibilityElementsHidden: undefined,
      importantForAccessibility: undefined,
    });
    expect(toNativeProps({ id: "j", label: "", hidden: true, ref })).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
    });
    expect(toNativeLive({ id: "s", text: "Read as: all", politeness: "polite" })).toEqual({
      nativeID: "s",
      accessible: true,
      accessibilityLabel: "Read as: all",
      accessibilityLiveRegion: "polite",
    });
  });

  it("makes a combined, labelled element one accessible element, and nothing else", () => {
    expect(
      toNativeProps({ id: "h", label: "Red shoes, £40", combined: true, ref }).accessible,
    ).toBe(true);
    // A labelled container keeps its children reachable.
    expect(
      toNativeProps({ id: "g", label: "Filters", role: "group", ref }).accessible,
    ).toBeUndefined();
    expect(toNativeProps({ id: "e", label: "", combined: true, ref }).accessible).toBeUndefined();
    expect(
      toNativeProps({ id: "x", label: "Gone", combined: true, hidden: true, ref }).accessible,
    ).toBeUndefined();
  });

  it("maps state to accessibilityState, and a listbox to a list", () => {
    expect(toNativeProps({ id: "x", label: "Fruit", ref }).accessibilityState).toBeUndefined();
    expect(
      toNativeProps({ id: "o", label: "Apple", role: "option", selected: true, ref }),
    ).toMatchObject({ role: "option", accessibilityState: { selected: true } });
    expect(
      toNativeProps({ id: "c", label: "Fruit", role: "combobox", expanded: false, ref }),
    ).toMatchObject({ accessibilityState: { expanded: false } });
    expect(toNativeProps({ id: "l", label: "Fruit", role: "listbox", ref }).role).toBe("list");
  });

  it("maps checkable menu items to a checkbox or a radio, with checked state", () => {
    expect(
      toNativeProps({ id: "m", label: "Wrap", role: "menuitemcheckbox", checked: true, ref }),
    ).toMatchObject({ role: "checkbox", accessibilityState: { checked: true } });
    expect(
      toNativeProps({ id: "r", label: "Grid", role: "menuitemradio", checked: false, ref }).role,
    ).toBe("radio");
    expect(toNativeProps({ id: "i", label: "Edit", role: "menuitem", ref }).role).toBe("menuitem");
  });

  it("maps a modal dialog to accessibilityViewIsModal, and a tooltip's role", () => {
    expect(
      toNativeProps({ id: "d", label: "Settings", role: "dialog", modal: true, ref }),
    ).toMatchObject({ role: "dialog", accessibilityViewIsModal: true });
    expect(
      toNativeProps({ id: "d", label: "Settings", ref }).accessibilityViewIsModal,
    ).toBeUndefined();
    expect(toNativeProps({ id: "t", label: "", role: "tooltip", ref }).role).toBe("tooltip");
  });

  it("maps a range to accessibilityValue, and a bare invalid to a hint", () => {
    expect(
      toNativeProps({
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
      accessibilityValue: { now: 30, min: 0, max: 100, text: "30%" },
    });
    expect(toNativeProps({ id: "x", label: "Name", ref }).accessibilityValue).toBeUndefined();
    expect(
      toNativeProps({ id: "w", label: "Wi-Fi", role: "switch", checked: false, ref }),
    ).toMatchObject({ role: "switch", accessibilityState: { checked: false } });
    expect(toNativeProps({ id: "n", label: "Age", invalid: true, ref }).accessibilityHint).toBe(
      "Invalid",
    );
    expect(
      toNativeProps({ id: "n", label: "Age", invalid: true, error: "Too old", ref })
        .accessibilityHint,
    ).toBe("Too old");
  });

  it("moves the screen reader's cursor, and announces on iOS", () => {
    const view = {};
    focusNative(view);
    expect(rn.sendAccessibilityEvent).toHaveBeenCalledWith(view, "focus");
    const input = { isFocused: () => false, focus: vi.fn<() => void>() };
    focusNative(input);
    expect(input.focus).toHaveBeenCalled();
    expect(nativePlatform.liveRegions).toBe(false);
    nativePlatform.announce?.("Condition 2 removed");
    expect(rn.announceForAccessibility).toHaveBeenCalledWith("Condition 2 removed");
  });
});

describe("nativeAnnounce", () => {
  it("batches a tick's messages, drops repeats and stale polite ones, and queues on iOS", async () => {
    expect(
      drainAnnouncements([
        { message: "a", politeness: "polite" },
        { message: "Failed", politeness: "assertive" },
        { message: "b", politeness: "polite" },
        { message: "b", politeness: "polite" },
      ]),
    ).toEqual([
      { message: "Failed", politeness: "assertive" },
      { message: "b", politeness: "polite" },
    ]);
    nativeAnnounce("Saved");
    nativeAnnounce("Saved");
    nativeAnnounce("Oops", "assertive");
    nativeAnnounce("Later");
    await Promise.resolve();
    expect(rn.announceForAccessibilityWithOptions.mock.calls).toEqual([
      ["Oops", { queue: false }],
      ["Later", { queue: true }],
    ]);
  });
});
