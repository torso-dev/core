/**
 * `useRovingFocus`: a roving tabindex over a list of keys. One item is in the Tab sequence (the
 * active one); the arrows, Home, End and optional type-ahead move the active key and focus with
 * it. Lists, toolbars, radio groups and grids of cards are built on it.
 */
import { useId, useRef } from "react";

import { useFocusRegistry } from "../a11y/focus";
import { idPart } from "../a11y/ids";
import {
  nextRovingIndex,
  rovingTypeaheadIndex,
  rovingTypeaheadQuery,
  ROVING_TYPEAHEAD_TIMEOUT_MS,
  type RovingKeyModifiers,
  type RovingOrientation,
  type RovingTypeahead,
} from "../a11y/roving";
import { useControllable } from "../a11y/state";
import type { A11yPlatform, A11yProps } from "../a11y/types";

export interface UseRovingFocusOptions {
  /** The items' keys, in order. */
  keys: readonly string[];
  /** The active key, when you control it. */
  active?: string;
  /** The key active at first, when uncontrolled. Falls back to the first enabled key. */
  defaultActive?: string;
  /** Called with the key the keyboard (or `setActive`) moves to. */
  onActiveChange?: (key: string) => void;
  /** Which arrows move. @default "horizontal" */
  orientation?: RovingOrientation;
  /** Items per row, for `orientation: "both"`. @default 1 */
  columns?: number;
  /** Past the last item, go round to the first. @default true */
  wrap?: boolean;
  /** Right-to-left layout: Left and Right swap. @default false */
  rtl?: boolean;
  /** Keys the arrows pass over (and that take no part in the Tab sequence). */
  disabled?: readonly string[];
  /**
   * Each item's text, to turn on type-ahead: typed letters move to the next item starting with
   * them. Leave it out and letters pass through.
   */
  textOf?: (key: string) => string;
  /** A pause longer than this starts a new type-ahead query, in ms. @default 500 */
  typeaheadTimeout?: number;
  /** A prefix for the items' ids. @default React's useId */
  id?: string;
  /**
   * How to focus. The `useRovingFocus` from `@torso/core/react-dom` and `/react-native`
   * passes the platform's; pass your own to test or to wrap it.
   */
  platform?: A11yPlatform;
}

/** Where a key was pressed, and the modifiers held. */
export interface RovingKeyOptions extends RovingKeyModifiers {
  /** The item the key was pressed on. @default the active key */
  from?: string;
}

export interface RovingFocusApi {
  /** The active key: the one in the Tab sequence. Empty when every item is disabled. */
  active: string;
  /** Makes `key` active, and focuses it with `focus: true`. */
  setActive: (key: string, options?: { focus?: boolean }) => void;
  /**
   * The keyboard, for a key pressed on the container or an item: arrows, Home and End (and
   * letters, with type-ahead) move the active key and focus it. True when it handled the key:
   * prevent the default.
   */
  keyDown: (key: string, options?: RovingKeyOptions) => boolean;
  /** Focuses an item now. False when no UI registered it. */
  focus: (key: string) => boolean;
  /** Whether `key` is disabled. */
  isDisabled: (key: string) => boolean;
  /**
   * An item: its id, `tabStop` (only the active item is in the Tab sequence), `disabled` and the
   * focus ref. `props` (a name, a role) go under them; the label is empty, for an item its
   * content names.
   */
  getItemProps: (key: string, props?: Partial<Omit<A11yProps, "ref" | "tabStop">>) => A11yProps;
}

/** An item's focus registry key. */
const focusKey = (key: string) => `roving:${key}`;

/** Focus with `.focus()` where there is one. */
const DEFAULT_PLATFORM: A11yPlatform = {
  focus: (el) => (el as { focus?: () => void } | null)?.focus?.(),
  liveRegions: true,
};

/**
 * The platform-neutral hook. In an app, use the `useRovingFocus` from
 * `@torso/core/react-dom` or `/react-native`: this one with the platform's focus.
 */
export const useRovingFocus = (options: UseRovingFocusOptions): RovingFocusApi => {
  const {
    keys,
    orientation = "horizontal",
    columns = 1,
    wrap = true,
    rtl = false,
    disabled = [],
    textOf,
    typeaheadTimeout = ROVING_TYPEAHEAD_TIMEOUT_MS,
  } = options;
  const reactId = useId();
  const base = options.id ?? reactId;
  const platform = options.platform ?? DEFAULT_PLATFORM;
  const [raw, setRaw] = useControllable(
    options.active,
    options.defaultActive ?? "",
    options.onActiveChange,
  );
  const registry = useFocusRegistry(platform, raw);
  const buffer = useRef<RovingTypeahead>({ query: "", at: 0 });

  const isDisabled = (key: string) => disabled.includes(key);
  const disabledAt = (i: number) => isDisabled(keys[i] ?? "");
  // The Tab key's way in: the active key, or the first enabled one when it is gone or disabled.
  const active =
    keys.includes(raw) && !isDisabled(raw) ? raw : (keys.find((k) => !isDisabled(k)) ?? "");

  const focus = (key: string) => registry.focus([focusKey(key)]);
  const setActive = (key: string, opts?: { focus?: boolean }) => {
    if (!keys.includes(key) || isDisabled(key)) {
      return;
    }
    if (key !== raw) {
      setRaw(key);
    }
    if (opts?.focus) {
      focus(key);
    }
  };

  const keyDown = (key: string, opts: RovingKeyOptions = {}) => {
    const from = opts.from !== undefined && keys.includes(opts.from) ? opts.from : active;
    const at = Math.max(0, keys.indexOf(from));
    let next = nextRovingIndex(key, at, keys.length, {
      orientation,
      columns,
      rtl,
      wrap,
      disabled: disabledAt,
      modifiers: opts,
    });
    if (next === null && textOf && !opts.altKey && !opts.ctrlKey && !opts.metaKey) {
      const typed = rovingTypeaheadQuery(buffer.current, key, Date.now(), typeaheadTimeout);
      if (!typed) {
        return false;
      }
      buffer.current = typed;
      const i = rovingTypeaheadIndex(keys.map(textOf), at, typed.query, disabledAt);
      // A typed letter is used even when nothing matches, so it doesn't type elsewhere.
      if (i < 0) {
        return true;
      }
      next = i;
    }
    const target = next === null ? undefined : keys[next];
    if (target === undefined) {
      return false;
    }
    setActive(target, { focus: true });
    return true;
  };

  return {
    active,
    setActive,
    keyDown,
    focus,
    isDisabled,
    getItemProps: (key, props) => ({
      id: `${base}-${idPart(key)}`,
      label: "",
      ...props,
      disabled: isDisabled(key) || props?.disabled || undefined,
      tabStop: key === active,
      ref: registry.refFor(focusKey(key)),
    }),
  };
};
