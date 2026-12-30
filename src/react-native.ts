/**
 * @torso/core/react-native: the React Native adapter. `toNativeProps(descriptor)` gives
 * `nativeID`, `accessibility*` props, `role` and the focus `ref`; `toNativeLive(live)` a
 * live View; `nativePlatform` moves the screen reader's cursor and, on iOS (no live
 * regions), announces. `nativeAnnounce` speaks through the screen reader.
 */
import { nativePlatform } from "./a11y/native";
import {
  useRovingFocus as useNeutralRovingFocus,
  type RovingFocusApi,
  type UseRovingFocusOptions,
} from "./react/roving-focus";

export { focusNative, nativePlatform, toNativeLive, toNativeProps } from "./a11y/native";
export { drainAnnouncements, nativeAnnounce } from "./a11y/native-announce";
export * from "./react";

/** `useRovingFocus` with React Native focus: a hardware keyboard's arrows move the screen reader. */
export const useRovingFocus = (options: UseRovingFocusOptions): RovingFocusApi =>
  useNeutralRovingFocus({ ...options, platform: options.platform ?? nativePlatform });
