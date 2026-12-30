/**
 * @torso/core/react-dom: the web adapter. `toDomProps(descriptor)` gives `id`, `aria-*`,
 * `role` and the focus `ref`; `toDomLive(live)` a live region; `domPlatform` focuses with
 * `.focus()` (a registered container focuses its first control) and speaks through live regions. `useHotkeys` listens for keyboard shortcuts.
 */
import { domPlatform } from "./a11y/dom";
import {
  useRovingFocus as useNeutralRovingFocus,
  type RovingFocusApi,
  type UseRovingFocusOptions,
} from "./react/roving-focus";

export { domPlatform, focusElement, toDomLive, toDomProps } from "./a11y/dom";
export * from "./react";
export * from "./dom/hotkeys";

/** `useRovingFocus` with web focus. */
export const useRovingFocus = (options: UseRovingFocusOptions): RovingFocusApi =>
  useNeutralRovingFocus({ ...options, platform: options.platform ?? domPlatform });
