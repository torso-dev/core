import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { createAnnouncer, type Announce, type Politeness } from "../a11y/announce";
import type { A11yLive } from "../a11y/types";

const noop: Announce = () => undefined;

const AnnouncerContext = createContext<Announce | null>(null);

/**
 * Makes `announce` what `useAnnounce()` returns below it: `useAnnouncer().announce` on the web,
 * `nativeAnnounce` on React Native, or your own (a test spy, a native module).
 */
export const AnnouncerProvider = ({
  announce,
  children,
}: {
  announce: Announce;
  children?: ReactNode;
}) => createElement(AnnouncerContext.Provider, { value: announce }, children);

/**
 * The nearest announcer: `announce("Saved")`, `announce("Upload failed", "assertive")`. Without an
 * `AnnouncerProvider` above, `fallback` (such as `nativeAnnounce`), else a no-op.
 */
export const useAnnounce = (fallback?: Announce): Announce =>
  useContext(AnnouncerContext) ?? fallback ?? noop;

/** The two live regions an announcer renders, and the announcer that fills them. */
export interface AnnouncerApi {
  /** Stable for the life of the component. */
  announce: Announce;
  /** Empties one region, or both. */
  clear: (politeness?: Politeness) => void;
  /** The polite region: render it with `toDomLive(polite)` and `polite.text` inside. */
  polite: A11yLive;
  /** The assertive region, for errors. */
  assertive: A11yLive;
}

/**
 * Owns a polite and an assertive live region for an app. Render both, visually
 * hidden, as soon as the app mounts (a region added with its text already in it is often not
 * read), and pass `announce` to an `AnnouncerProvider`. Repeating the same words re-announces
 * them; each message is cleared after `clearAfter` ms.
 */
export const useAnnouncer = ({ clearAfter }: { clearAfter?: number } = {}): AnnouncerApi => {
  const [store] = useState(() => createAnnouncer({ clearAfter }));
  useEffect(() => () => store.dispose(), [store]);
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  const id = useId();
  return useMemo(
    () => ({
      announce: store.announce,
      clear: store.clear,
      polite: { id: `${id}-polite`, text: state.polite, politeness: "polite" },
      assertive: { id: `${id}-assertive`, text: state.assertive, politeness: "assertive" },
    }),
    [store, state, id],
  );
};
