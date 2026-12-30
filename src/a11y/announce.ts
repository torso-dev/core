/**
 * The app-level announcer: "say this to the screen reader" without a component of its own.
 * Platform-neutral: a store holding the text of one polite and one assertive live region, which
 * the web renders (`useAnnouncer` in `/react`) and React Native replaces with
 * `announceForAccessibility` (`nativeAnnounce` in `/react-native`).
 */

// Platform-neutral: no DOM or Node types, so declare the two timers every host has.
declare const setTimeout: (fn: () => void, ms: number) => number;
declare const clearTimeout: (id: number) => void;

/** How urgently a message is read: `polite` waits for a pause, `assertive` interrupts. */
export type Politeness = "polite" | "assertive";

/** Options for one announcement. */
export interface AnnounceOptions {
  /** `assertive` interrupts what the screen reader is saying; keep it for errors. */
  politeness?: Politeness;
}

/**
 * Says `message` to the screen reader. The second argument is the politeness, or options.
 * An empty message does nothing.
 */
export type Announce = (message: string, options?: Politeness | AnnounceOptions) => void;

/** What the two live regions hold right now. */
export interface AnnouncerState {
  polite: string;
  assertive: string;
}

/** The announcer store behind `useAnnouncer`. */
export interface AnnouncerStore {
  announce: Announce;
  /** Empties one region, or both. */
  clear: (politeness?: Politeness) => void;
  /** The regions' current text. A new object after every change. */
  get: () => AnnouncerState;
  /** Calls `listener` after every change; returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void;
  /** Cancels pending clears. */
  dispose: () => void;
}

/** The politeness an `announce` call asked for. */
export const politenessOf = (options?: Politeness | AnnounceOptions): Politeness =>
  (typeof options === "string" ? options : options?.politeness) ?? "polite";

/**
 * Appended to a repeat of the region's current text, alternating on and off, so the same words
 * still change the region's content and are read again.
 */
const REPEAT_MARK = " ";

/**
 * The text a region should hold to say `message`, given what it holds now: `message` itself,
 * or `message` plus a no-break space when it already holds `message` (so it is re-read).
 */
export const nextAnnouncement = (current: string, message: string): string =>
  current === message ? message + REPEAT_MARK : message;

/**
 * A store holding a polite and an assertive region's text. Each announcement replaces its
 * region's text (a repeat is marked so it is read again) and is cleared after `clearAfter` ms,
 * so a screen reader browsing later doesn't find stale words.
 */
export const createAnnouncer = ({ clearAfter = 7000 }: { clearAfter?: number } = {}) => {
  let state: AnnouncerState = { polite: "", assertive: "" };
  const listeners = new Set<() => void>();
  const timers: Partial<Record<Politeness, number>> = {};
  const set = (next: AnnouncerState) => {
    state = next;
    for (const l of listeners) {
      l();
    }
  };
  const cancel = (p: Politeness) => {
    if (timers[p] !== undefined) {
      clearTimeout(timers[p]);
    }
    delete timers[p];
  };
  const store: AnnouncerStore = {
    announce: (message, options) => {
      if (!message) {
        return;
      }
      const p = politenessOf(options);
      cancel(p);
      set({ ...state, [p]: nextAnnouncement(state[p], message) });
      if (clearAfter > 0) {
        timers[p] = setTimeout(() => {
          delete timers[p];
          set({ ...state, [p]: "" });
        }, clearAfter);
      }
    },
    clear: (politeness) => {
      const which: Politeness[] = politeness ? [politeness] : ["polite", "assertive"];
      for (const p of which) {
        cancel(p);
      }
      if (which.some((p) => state[p] !== "")) {
        const next = { ...state };
        for (const p of which) {
          next[p] = "";
        }
        set(next);
      }
    },
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose: () => {
      cancel("polite");
      cancel("assertive");
    },
  };
  return store;
};
