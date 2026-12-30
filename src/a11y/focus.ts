/**
 * A focus registry: elements register under string keys through stable callback refs, and an
 * action asks for focus to land on the first of several keys once the next render commits. With
 * a fallback list, a UI that leaves out a control (no remove buttons, say) still gets focus
 * somewhere sensible.
 */
import { useCallback, useEffect, useMemo, useRef } from "react";

import type { A11yPlatform } from "./types";

export interface FocusRegistry {
  /** A stable callback ref that registers its element under `key`. */
  refFor: (key: string) => (element: unknown) => void;
  /**
   * Asks for focus on the first registered key once `commit` next changes, however late (a
   * controlled owner may commit the change in a later render). Dropped if by then the user has
   * moved focus to another element: the commit is then not the one the request was for (the
   * owner rejected the change), and focus is theirs. That check needs the platform's
   * `activeElement`.
   */
  request: (keys: readonly string[]) => void;
  /** Focuses the first registered key now. False when none is registered. */
  focus: (keys: readonly string[]) => boolean;
  /** Whether an element is registered under `key`. */
  has: (key: string) => boolean;
}

/**
 * Keeps the registry, and applies a pending request when `commit` changes (pass the state the
 * actions edit, so the request runs once the new elements have mounted). The registry object is
 * stable, so it is safe in an effect's dependencies.
 */
export const useFocusRegistry = (platform: A11yPlatform, commit: unknown): FocusRegistry => {
  const elements = useRef(new Map<string, unknown>());
  const refs = useRef(new Map<string, (element: unknown) => void>());
  // The keys asked for, and what had focus when they were.
  const pending = useRef<{ keys: readonly string[]; from: unknown } | null>(null);
  const latestPlatform = useRef(platform);
  latestPlatform.current = platform;
  // Focus as this render starts, before its commit can move it (an autofocus, a removed element):
  // whether the user moved on is judged from here.
  const focusedBefore = platform.activeElement?.();

  const refFor = useCallback((key: string) => {
    let ref = refs.current.get(key);
    if (!ref) {
      // No cleanup function, which React 18 ignores: React calls the ref with `null` when the
      // element unmounts, and does so before it attaches any replacement in the same commit.
      ref = (element: unknown) => {
        if (element) {
          elements.current.set(key, element);
        } else {
          elements.current.delete(key);
        }
      };
      refs.current.set(key, ref);
    }
    return ref;
  }, []);

  const focus = useCallback((keys: readonly string[]) => {
    for (const key of keys) {
      const element = elements.current.get(key);
      if (element) {
        latestPlatform.current.focus(element);
        return true;
      }
    }
    return false;
  }, []);

  const request = useCallback((keys: readonly string[]) => {
    pending.current = { keys, from: latestPlatform.current.activeElement?.() ?? null };
  }, []);

  const has = useCallback((key: string) => elements.current.has(key), []);

  useEffect(() => {
    const p = pending.current;
    if (!p) {
      return;
    }
    pending.current = null;
    // Focus went to another element while the request waited: the user moved on.
    const movedOn = focusedBefore != null && focusedBefore !== p.from;
    if (!movedOn) {
      focus(p.keys);
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs per commit; reads this render's focus
  }, [commit, focus]);

  return useMemo(() => ({ refFor, request, focus, has }), [refFor, request, focus, has]);
};
