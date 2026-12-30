/**
 * `useHotkeys`: keyboard shortcuts on the web. Listens on the document (or a scoped element),
 * matches combos and sequences with `createHotkeyMatcher`, skips typing in fields unless a
 * shortcut allows it, and registers described shortcuts for a help sheet.
 */
import { useEffect, useId, useMemo, useRef } from "react";

import {
  createHotkeyMatcher,
  isApplePlatform,
  parseHotkey,
  type HotkeyKeyEvent,
  type HotkeyRegistry,
} from "../a11y/hotkeys";
import { useHotkeyRegistry } from "../react/hotkeys";

// No DOM lib in `src` (it builds for React Native too): the few DOM shapes this file touches.
interface KeyTarget {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  closest?: (selector: string) => unknown;
}
export interface HotkeyEvent extends HotkeyKeyEvent {
  target: unknown;
  timeStamp: number;
  defaultPrevented: boolean;
  preventDefault: () => void;
}
interface Listenable {
  addEventListener: (type: "keydown", fn: (e: HotkeyEvent) => void) => void;
  removeEventListener: (type: "keydown", fn: (e: HotkeyEvent) => void) => void;
}
interface Host {
  document?: Listenable;
  navigator?: { platform?: string; userAgent?: string; userAgentData?: { platform?: string } };
}
const host = () => globalThis as unknown as Host;

/** One shortcut. */
export interface HotkeyBinding {
  /** A combo (`"mod+k"`), a sequence (`"g i"`), or several that do the same thing. */
  keys: string | string[];
  /** What it does. Gets the key event. */
  handler: (event: HotkeyEvent) => void;
  /** What it does, as a short verb phrase. With it, the shortcut is listed in the help sheet. */
  description?: string;
  /** A heading to group it under in the help sheet. */
  group?: string;
  /**
   * Fire while typing in an input, textarea, select or editable element. Off by default, so a
   * single-key shortcut never eats a letter someone is typing. Escape and `mod` combos are the
   * usual ones to allow.
   * @default false
   */
  allowInInputs?: boolean;
  /** Call `preventDefault()` when it fires. @default true */
  preventDefault?: boolean;
  /** Turn just this one off. @default true */
  enabled?: boolean;
}

export interface UseHotkeysOptions {
  /** Turn them all off (while a dialog that has its own keys is open). @default true */
  enabled?: boolean;
  /**
   * Listen on this element instead of the document: the shortcuts then work only while focus is
   * inside it.
   */
  scope?: { current: unknown };
  /**
   * Where described shortcuts are listed. Defaults to the nearest `HotkeysProvider`'s, else
   * `hotkeyRegistry`.
   */
  registry?: HotkeyRegistry;
  /** Max ms between the keys of a sequence. @default 1000 */
  sequenceTimeout?: number;
}

/** Whether the user is on an Apple platform, where `mod` is ⌘. */
export const isApple = (): boolean => {
  const n = host().navigator;
  return isApplePlatform(n?.userAgentData?.platform ?? n?.platform ?? n?.userAgent);
};

/** Whether a key event comes from somewhere a person types. */
export const isTypingTarget = (target: unknown): boolean => {
  const t = target as KeyTarget | null;
  if (!t || typeof t !== "object") {
    return false;
  }
  if (t.isContentEditable) {
    return true;
  }
  const tag = t.tagName?.toLowerCase();
  if (tag === "textarea" || tag === "select") {
    return true;
  }
  if (tag === "input") {
    return !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(
      (t.type ?? "text").toLowerCase(),
    );
  }
  return Boolean(t.closest?.('[contenteditable=""], [contenteditable="true"]'));
};

const asList = (keys: string | string[]) => (Array.isArray(keys) ? keys : [keys]);

/**
 * Registers keyboard shortcuts while the component is mounted. Pass a new array every render if
 * you like: handlers are read when a key is pressed, and listeners only change when the keys do.
 * A key whose event was already `preventDefault()`ed (an open menu's Escape, a tablist's arrows)
 * is left alone.
 *
 * ```tsx
 * useHotkeys([
 *   { keys: "mod+k", handler: openSearch, description: "Search", allowInInputs: true },
 *   { keys: "g i", handler: goInbox, description: "Go to inbox", group: "Navigation" },
 * ]);
 * ```
 */
export const useHotkeys = (bindings: readonly HotkeyBinding[], options: UseHotkeysOptions = {}) => {
  const { enabled = true, scope, sequenceTimeout = 1000 } = options;
  const nearest = useHotkeyRegistry();
  const registry = options.registry ?? nearest;
  const latest = useRef(bindings);
  latest.current = bindings;
  const id = useId();
  // What the listener and the registry depend on: the keys, and whether each is on.
  const signature = bindings
    .map(
      (b) =>
        `${asList(b.keys).join(",")}|${b.enabled === false ? 0 : 1}|${b.description ?? ""}|${b.group ?? ""}`,
    )
    .join("\n");

  const steps = useMemo(
    () => latest.current.map((b) => ({ steps: asList(b.keys).map(parseHotkey) })),
    // `signature` captures every key that `steps` is built from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature],
  );

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const target = (scope ? scope.current : host().document) as Listenable | null | undefined;
    if (!target) {
      return undefined;
    }
    const matcher = createHotkeyMatcher(steps, { apple: isApple(), timeout: sequenceTimeout });
    const onKey = (e: HotkeyEvent) => {
      if (e.isComposing || e.repeat) {
        return;
      }
      // A widget (a menu, tabs, a listbox) already used this key: it isn't a shortcut, and it
      // breaks any sequence in progress.
      if (e.defaultPrevented) {
        matcher.reset();
        return;
      }
      const typing = isTypingTarget(e.target);
      const i = matcher.press(e, e.timeStamp);
      if (i === -1) {
        return;
      }
      const b = latest.current[i];
      if (!b || b.enabled === false || (typing && !b.allowInInputs)) {
        matcher.reset();
        return;
      }
      if (b.preventDefault !== false) {
        e.preventDefault();
      }
      b.handler(e);
    };
    target.addEventListener("keydown", onKey);
    return () => target.removeEventListener("keydown", onKey);
  }, [enabled, scope, steps, sequenceTimeout]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    const offs = latest.current.flatMap((b, i) =>
      b.description && b.enabled !== false
        ? [
            registry.register({
              id: `${id}-${i}`,
              keys: asList(b.keys),
              description: b.description,
              group: b.group,
            }),
          ]
        : [],
    );
    return () => offs.forEach((off) => off());
  }, [enabled, registry, id, signature]);
};
