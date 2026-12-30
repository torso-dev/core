import { useCallback, useEffect, useRef, useState } from "react";

import type { Announce } from "../a11y/announce";
import { useAnnounce } from "./announce";

/** Where an incrementally loaded list stands. */
export type LoadMoreStatus = "idle" | "loading" | "error" | "done";

/** The words `useLoadMore` announces. */
export interface LoadMoreMessages {
  /** After a load adds `n` items. @default (n) => `${n} more loaded` */
  loaded?: (n: number) => string;
  /** When there is nothing more to load, after a load. @default "End of list" */
  end?: string;
  /** While loading, said politely when a load starts. Empty says nothing. @default "Loading more" */
  loading?: string;
}

export interface UseLoadMoreOptions {
  /** How many items are loaded now. The difference after a load is what is announced. */
  count: number;
  /** Whether there are more to load. With `false`, the status is `done`. */
  hasMore: boolean;
  /**
   * Loads the next page. Return a promise and the hook tracks it: busy until it settles, and a
   * rejection becomes `error`. Or return nothing and pass `loading` and `error` yourself.
   */
  onLoadMore: () => void | Promise<unknown>;
  /** A load in flight, when you track it yourself. */
  loading?: boolean;
  /** Why the last load failed, when you track it yourself. */
  error?: string | null;
  /** The words announced. */
  messages?: LoadMoreMessages;
  /** Where announcements go. Defaults to the nearest `AnnouncerProvider`'s. */
  announce?: Announce;
  /**
   * Announce a failed load's error, assertively. Turn it off when the error shows in an element
   * that speaks for itself (an alert).
   * @default true
   */
  announceErrors?: boolean;
}

export interface LoadMoreApi {
  /** `loading`, `error`, `done` (nothing more to load) or `idle` (ready to load more). */
  status: LoadMoreStatus;
  /** A load is in flight: show it busy and don't start another. */
  loading: boolean;
  /** Why the last load failed, or `null`. */
  error: string | null;
  /** Whether `load` would start a load now. */
  canLoad: boolean;
  /**
   * Loads the next page, unless one is in flight, the list is complete, or (for an automatic
   * trigger such as a scroll sentinel, `{ auto: true }`) the last one failed: after an error only
   * a person's retry loads again.
   */
  load: (options?: { auto?: boolean }) => void;
}

const message = (e: unknown) =>
  e instanceof Error ? e.message : typeof e === "string" ? e : "Couldn't load more";

/**
 * The state behind a "Load more" list: one load at a time, its busy and error states, and the
 * announcements ("20 more loaded", "End of list", the error) a screen reader needs because new
 * items appear silently. The trigger is yours: a button, a scroll sentinel, `onEndReached`.
 */
export const useLoadMore = ({
  count,
  hasMore,
  onLoadMore,
  loading: loadingProp,
  error: errorProp,
  messages = {},
  announce: announceProp,
  announceErrors = true,
}: UseLoadMoreOptions): LoadMoreApi => {
  const contextAnnounce = useAnnounce();
  const announce = announceProp ?? contextAnnounce;
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const loading = loadingProp ?? pending;
  const error = errorProp !== undefined ? errorProp : failed;
  // The count when the last load started, until its items arrive.
  const startedAt = useRef<number | null>(null);
  const busy = useRef(false);
  busy.current = loading;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const { loaded = (n: number) => `${n} more loaded`, end = "End of list" } = messages;
  const loadingText = messages.loading ?? "Loading more";

  // Announce once a load has finished and its items are in.
  useEffect(() => {
    if (loading || startedAt.current === null) {
      return;
    }
    const added = count - startedAt.current;
    if (error) {
      startedAt.current = null;
      if (announceErrors) {
        announce(error, "assertive");
      }
      return;
    }
    startedAt.current = null;
    const parts = [added > 0 ? loaded(added) : "", hasMore ? "" : end].filter(Boolean);
    if (parts.length) {
      announce(parts.join(". "));
    }
    // `loaded` and `end` are words; a new function each render mustn't re-announce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, count, error, hasMore, announce, announceErrors]);

  const load = useCallback(
    ({ auto = false }: { auto?: boolean } = {}) => {
      if (busy.current || !hasMore || (auto && error)) {
        return;
      }
      busy.current = true;
      startedAt.current = count;
      setFailed(null);
      if (loadingText) {
        announce(loadingText);
      }
      let result: void | Promise<unknown>;
      try {
        result = onLoadMore();
      } catch (e) {
        busy.current = false;
        setFailed(message(e));
        return;
      }
      if (result && typeof (result as Promise<unknown>).then === "function") {
        setPending(true);
        (result as Promise<unknown>).then(
          () => {
            if (alive.current) {
              setPending(false);
            }
          },
          (e: unknown) => {
            if (!alive.current) {
              return;
            }
            setFailed(message(e));
            setPending(false);
          },
        );
      }
    },
    [hasMore, error, count, onLoadMore, announce, loadingText],
  );

  const status: LoadMoreStatus = loading ? "loading" : error ? "error" : hasMore ? "idle" : "done";
  return { status, loading, error, canLoad: hasMore && !loading, load };
};
