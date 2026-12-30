/**
 * The React Native adapter: descriptors become `accessibility*` props; focus moves the screen
 * reader's cursor; iOS, which has no live regions, hears live text through announcements.
 */
import { AccessibilityInfo, Platform, type HostInstance, type Role } from "react-native";

import type { A11yLive, A11yPlatform, A11yProps } from "./types";

/**
 * Moves focus to a host element: a TextInput takes keyboard focus; anything else gets the
 * screen reader's cursor (VoiceOver, TalkBack).
 */
export const focusNative = (element: unknown) => {
  const el = element as (HostInstance & { isFocused?: () => boolean }) | null;
  if (!el) {
    return;
  }
  // TextInput exposes `isFocused`; its `focus()` raises the keyboard too.
  if (typeof el.isFocused === "function" && typeof el.focus === "function") {
    el.focus();
  }
  try {
    AccessibilityInfo.sendAccessibilityEvent(el, "focus");
  } catch {
    // Not a host element (a composite ref): nothing to focus.
  }
};

/** React Native: Android has live regions, iOS doesn't, so iOS announces live text instead. */
export const nativePlatform: A11yPlatform = {
  focus: focusNative,
  announce: (message) => AccessibilityInfo.announceForAccessibility(message),
  liveRegions: Platform.OS !== "ios",
};

/**
 * React Native has no `listbox` role (a list of options is a `list`), calls a grid's cell a
 * `cell`, and has no checkable menu items: they are a `checkbox` or a `radio`, with `checked` in
 * their state.
 */
const nativeRole = (role: A11yProps["role"]): Role | undefined => {
  if (role === "listbox") {
    return "list";
  }
  if (role === "gridcell") {
    return "cell";
  }
  if (role === "menuitemcheckbox") {
    return "checkbox";
  }
  if (role === "menuitemradio") {
    return "radio";
  }
  return role;
};

/** `accessibilityState`, only when the descriptor says anything about state. */
const nativeState = (d: A11yProps) =>
  d.expanded === undefined &&
  d.selected === undefined &&
  d.disabled === undefined &&
  d.busy === undefined &&
  d.checked === undefined
    ? undefined
    : {
        expanded: d.expanded,
        selected: d.selected,
        disabled: d.disabled,
        busy: d.busy,
        checked: d.checked,
      };

/** `accessibilityValue`, only for a range (a slider, a spin button). */
const nativeValue = (d: A11yProps) =>
  d.valueNow === undefined &&
  d.valueMin === undefined &&
  d.valueMax === undefined &&
  d.valueText === undefined
    ? undefined
    : { now: d.valueNow, min: d.valueMin, max: d.valueMax, text: d.valueText };

/** What is wrong, read after the name: the error, or "Invalid" for a bare `invalid`. */
const nativeError = (d: A11yProps) => d.error ?? (d.invalid ? "Invalid" : undefined);

/** The React Native props for a descriptor: `<Pressable {...toNativeProps(d)}>`. */
export const toNativeProps = (d: A11yProps) => ({
  nativeID: d.id,
  ref: d.ref,
  // Only when asked: a labelled container (a group, a toast with a Dismiss button) set
  // `accessible` would hide its children from VoiceOver.
  accessible: d.combined && d.label && !d.hidden ? true : undefined,
  role: nativeRole(d.role),
  // React Native has no required state, so it goes in the name.
  accessibilityLabel: d.required ? `${d.label}, required` : d.label,
  // React Native has no `aria-describedby`; the error is read after the name.
  accessibilityHint:
    nativeError(d) && d.hint ? `${nativeError(d)}. ${d.hint}` : (nativeError(d) ?? d.hint),
  accessibilityElementsHidden: d.hidden ? true : undefined,
  importantForAccessibility: d.hidden ? ("no-hide-descendants" as const) : undefined,
  accessibilityState: nativeState(d),
  accessibilityViewIsModal: d.modal ? true : undefined,
  accessibilityValue: nativeValue(d),
});

/**
 * A live region's props, for a View holding the text. Android reads it on change; on
 * iOS the hook announces it (see `A11yPlatform.liveRegions`).
 */
export const toNativeLive = (live: A11yLive) => ({
  nativeID: live.id,
  accessible: true,
  accessibilityLabel: live.text,
  accessibilityLiveRegion: live.politeness,
});
