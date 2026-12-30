import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { hotkeyRegistry, type HotkeyEntry, type HotkeyRegistry } from "../a11y/hotkeys";

const HotkeysContext = createContext<HotkeyRegistry>(hotkeyRegistry);

/**
 * Gives the shortcuts registered below it their own registry, so a help sheet inside lists only
 * them (an embedded editor, a test). Without one, everything shares `hotkeyRegistry`.
 */
export const HotkeysProvider = ({
  registry,
  children,
}: {
  registry: HotkeyRegistry;
  children?: ReactNode;
}) => createElement(HotkeysContext.Provider, { value: registry }, children);

/** The registry `useHotkeys` registers into here. */
export const useHotkeyRegistry = (): HotkeyRegistry => useContext(HotkeysContext);

/** Every shortcut registered with a description, kept current: what a help sheet lists. */
export const useRegisteredHotkeys = (registry?: HotkeyRegistry): readonly HotkeyEntry[] => {
  const nearest = useHotkeyRegistry();
  const r = registry ?? nearest;
  return useSyncExternalStore(r.subscribe, r.list, r.list);
};
