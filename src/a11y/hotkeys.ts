/**
 * Keyboard shortcuts, as data. A combo is `"mod+k"`, `"shift+?"`, `"escape"`; a sequence is
 * combos separated by spaces, `"g i"` (press g, then i). `mod` is ⌘ on Apple platforms and Ctrl
 * elsewhere. Platform-neutral: events are anything shaped like a `KeyboardEvent` (the web's, or
 * React Native's `KeyEvent` where a platform sends one), so this works off the DOM too.
 */

/** The parts of a key event the matcher reads: a DOM `KeyboardEvent` has them all. */
export interface HotkeyKeyEvent {
  key: string;
  code?: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}

/** One key and its modifiers. */
export interface HotkeyChord {
  /** The key, lower case, as `KeyboardEvent.key` names it (`k`, `?`, `escape`, `arrowup`). */
  key: string;
  /** ⌘ on Apple platforms, Ctrl elsewhere. */
  mod: boolean;
  meta: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}

/** Short names you can write in a combo, mapped to `KeyboardEvent.key`. */
const ALIASES: Record<string, string> = {
  esc: "escape",
  return: "enter",
  space: " ",
  spacebar: " ",
  plus: "+",
  up: "arrowup",
  down: "arrowdown",
  left: "arrowleft",
  right: "arrowright",
  del: "delete",
  ins: "insert",
};

const MODIFIERS = new Set([
  "mod",
  "cmd",
  "command",
  "meta",
  "ctrl",
  "control",
  "alt",
  "option",
  "shift",
]);

/** Parses one combo (`"mod+shift+k"`) into a chord. Throws on an empty key. */
export const parseChord = (combo: string): HotkeyChord => {
  const parts = combo.trim().toLowerCase().split("+");
  // `"mod++"` and `"+"` mean the plus key: an empty last part after a `+`.
  const raw = parts.length > 1 && parts[parts.length - 1] === "" ? "+" : parts[parts.length - 1];
  const mods = parts.slice(0, raw === "+" && parts.length > 1 ? -2 : -1);
  const chord: HotkeyChord = {
    key: "",
    mod: false,
    meta: false,
    ctrl: false,
    alt: false,
    shift: false,
  };
  for (const m of mods) {
    if (m === "mod") {
      chord.mod = true;
    } else if (m === "cmd" || m === "command" || m === "meta") {
      chord.meta = true;
    } else if (m === "ctrl" || m === "control") {
      chord.ctrl = true;
    } else if (m === "alt" || m === "option") {
      chord.alt = true;
    } else if (m === "shift") {
      chord.shift = true;
    } else {
      throw new Error(`Unknown modifier "${m}" in hotkey "${combo}"`);
    }
  }
  const key = ALIASES[raw ?? ""] ?? raw ?? "";
  if (!key || MODIFIERS.has(key)) {
    throw new Error(`Hotkey "${combo}" has no key`);
  }
  chord.key = key;
  return chord;
};

/** Parses a combo or a sequence (`"g i"`) into its steps. */
export const parseHotkey = (keys: string): HotkeyChord[] =>
  keys.trim().split(/\s+/).filter(Boolean).map(parseChord);

/** Whether `platform` (`navigator.platform` or `navigator.userAgent`) is an Apple one. */
export const isApplePlatform = (platform: string | undefined): boolean =>
  /mac|iphone|ipad|ipod/i.test(platform ?? "");

/** A key that a modifier can't change: letters and digits, whose `code` is stable. */
const codeFor = (key: string) =>
  /^[a-z]$/.test(key) ? `Key${key.toUpperCase()}` : /^[0-9]$/.test(key) ? `Digit${key}` : null;

/**
 * Whether `event` presses `chord`. Modifiers must match exactly, except Shift on a symbol that
 * Shift types (`?` is Shift+/ on many layouts): a chord for `?` matches with or without it.
 * Letters and digits also match by `code`, so Alt+K still matches on a Mac (where it types ˚).
 */
export const matchesChord = (chord: HotkeyChord, event: HotkeyKeyEvent, apple: boolean) => {
  const meta = chord.meta || (chord.mod && apple);
  const ctrl = chord.ctrl || (chord.mod && !apple);
  if (event.metaKey !== meta || event.ctrlKey !== ctrl || event.altKey !== chord.alt) {
    return false;
  }
  const key = event.key.toLowerCase();
  const code = codeFor(chord.key);
  const keyMatches = key === chord.key || (code !== null && event.code === code);
  if (!keyMatches) {
    return false;
  }
  // A symbol typed with Shift: don't make the author spell Shift out.
  const symbol = chord.key.length === 1 && code === null && chord.key !== " ";
  return symbol && !chord.shift ? true : event.shiftKey === chord.shift;
};

/** A registered shortcut, as the help sheet lists it. */
export interface HotkeyEntry {
  /** Unique while registered. */
  id: string;
  /** The combos that trigger it; the first is the one to show. */
  keys: string[];
  /** What it does, as a short verb phrase: "Open search". */
  description: string;
  /** A heading to group it under in the help sheet ("Navigation"). */
  group?: string;
}

/** The shortcuts currently registered, for a help sheet. */
export interface HotkeyRegistry {
  /** Adds an entry; returns the function that removes it. */
  register: (entry: HotkeyEntry) => () => void;
  /** The entries in registration order. A new array after every change. */
  list: () => readonly HotkeyEntry[];
  /** Calls `listener` after every change; returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void;
}

/** A registry. Apps usually share the default one (`hotkeyRegistry`). */
export const createHotkeyRegistry = (): HotkeyRegistry => {
  let entries: readonly HotkeyEntry[] = [];
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const l of listeners) {
      l();
    }
  };
  return {
    register: (entry) => {
      entries = [...entries.filter((e) => e.id !== entry.id), entry];
      emit();
      return () => {
        const before = entries.length;
        entries = entries.filter((e) => e !== entry);
        if (entries.length !== before) {
          emit();
        }
      };
    },
    list: () => entries,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

/** The registry `useHotkeys` registers into when no `HotkeysProvider` gives another. */
export const hotkeyRegistry: HotkeyRegistry = createHotkeyRegistry();

/** How a key is printed on its cap. */
const KEYCAPS: Record<string, [apple: string, other: string]> = {
  mod: ["⌘", "Ctrl"],
  meta: ["⌘", "Win"],
  ctrl: ["⌃", "Ctrl"],
  alt: ["⌥", "Alt"],
  shift: ["⇧", "Shift"],
  escape: ["Esc", "Esc"],
  enter: ["↩", "Enter"],
  " ": ["Space", "Space"],
  arrowup: ["↑", "↑"],
  arrowdown: ["↓", "↓"],
  arrowleft: ["←", "←"],
  arrowright: ["→", "→"],
  backspace: ["⌫", "Backspace"],
  delete: ["⌦", "Delete"],
  tab: ["⇥", "Tab"],
};

/** One key as printed on its cap. */
const keycap = (k: string, apple: boolean) =>
  KEYCAPS[k]?.[apple ? 0 : 1] ?? k.charAt(0).toUpperCase() + k.slice(1);

/** Each step of a combo or sequence as the keycaps to print: `[["⌘", "K"]]`, `[["G"], ["I"]]`. */
export const hotkeyKeycaps = (keys: string, apple: boolean): string[][] =>
  parseHotkey(keys).map((c) => {
    const out: string[] = [];
    if (c.ctrl) {
      out.push(keycap("ctrl", apple));
    }
    if (c.alt) {
      out.push(keycap("alt", apple));
    }
    if (c.shift) {
      out.push(keycap("shift", apple));
    }
    if (c.mod) {
      out.push(keycap("mod", apple));
    }
    if (c.meta) {
      out.push(keycap("meta", apple));
    }
    out.push(keycap(c.key, apple));
    return out;
  });

/** Spoken names for keycap symbols, for an accessible label ("Command K"). */
const SPOKEN: Record<string, string> = {
  "⌘": "Command",
  "⌃": "Control",
  "⌥": "Option",
  "⇧": "Shift",
  "↩": "Return",
  "↑": "Up arrow",
  "↓": "Down arrow",
  "←": "Left arrow",
  "→": "Right arrow",
  "⌫": "Delete",
  "⌦": "Forward delete",
  "⇥": "Tab",
  Ctrl: "Control",
  Esc: "Escape",
  "?": "Question mark",
  "/": "Slash",
};

/** A combo or sequence as words for a screen reader: "Command K", "G then I". */
export const hotkeyLabel = (keys: string, apple: boolean): string =>
  hotkeyKeycaps(keys, apple)
    .map((step) => step.map((k) => SPOKEN[k] ?? k).join(" "))
    .join(" then ");

/** A shortcut the matcher listens for. */
export interface HotkeyMatcherBinding {
  /** Its combos and sequences. */
  steps: HotkeyChord[][];
}

/** A press of Shift, Ctrl and so on alone: part of a combo, not a step of a sequence. */
const modifierOnly = (e: HotkeyKeyEvent) =>
  ["shift", "control", "alt", "meta", "os"].includes(e.key.toLowerCase());

/**
 * Tracks sequences across key presses. `press(event, now)` returns the index of the binding the
 * event completes, or -1. A sequence must be typed with no more than `timeout` ms between keys.
 */
export const createHotkeyMatcher = (
  bindings: readonly HotkeyMatcherBinding[],
  { apple, timeout = 1000 }: { apple: boolean; timeout?: number },
) => {
  // For each binding and each of its sequences, how many steps are already typed.
  let progress = bindings.map((b) => b.steps.map(() => 0));
  let last = -Infinity;
  return {
    press: (event: HotkeyKeyEvent, now: number): number => {
      if (modifierOnly(event)) {
        return -1;
      }
      if (now - last > timeout) {
        progress = progress.map((p) => p.map(() => 0));
      }
      last = now;
      let hit = -1;
      progress = bindings.map((b, i) =>
        b.steps.map((seq, j) => {
          const at = progress[i]![j]!;
          const step = matchesChord(seq[at]!, event, apple)
            ? at + 1
            : matchesChord(seq[0]!, event, apple)
              ? 1
              : 0;
          if (step === seq.length) {
            if (hit === -1) {
              hit = i;
            }
            return 0;
          }
          return step;
        }),
      );
      // A completed shortcut starts every sequence afresh.
      if (hit !== -1) {
        progress = progress.map((p) => p.map(() => 0));
      }
      return hit;
    },
    reset: () => {
      progress = progress.map((p) => p.map(() => 0));
    },
  };
};
