/**
 * Roving focus as pure index maths: which item a key moves to in a list or a grid. Arrows along
 * the orientation (both ways in a grid of `columns`), Home and End (Ctrl+Home and Ctrl+End in a
 * grid), right-to-left, wrapping and disabled items skipped; and type-ahead over item text.
 */

/**
 * Which arrows move: Left and Right (`horizontal`), Up and Down (`vertical`), or all four in a
 * grid of `columns` (`both`).
 */
export type RovingOrientation = "horizontal" | "vertical" | "both";

/** Modifier keys held with a key press. */
export interface RovingKeyModifiers {
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}

export interface NextRovingOptions {
  /** @default "horizontal" */
  orientation?: RovingOrientation;
  /** Items per row, for `orientation: "both"`. @default 1 */
  columns?: number;
  /** Right-to-left: Left and Right swap. @default false */
  rtl?: boolean;
  /**
   * Past the last item, go round to the first (and back). In a grid, Left and Right go on to
   * the next or previous row and Up and Down to the other end of the column. @default true
   */
  wrap?: boolean;
  /** Items the keys pass over, by index. */
  disabled?: (index: number) => boolean;
  /** Modifiers held: Ctrl or ⌘ with Home and End go to a grid's first and last item. */
  modifiers?: RovingKeyModifiers;
}

/**
 * The index `key` moves to from `index`, among `count` items; `null` for a key roving focus
 * doesn't use (so the caller lets it through), or when there is nowhere to go.
 */
export const nextRovingIndex = (
  key: string,
  index: number,
  count: number,
  {
    orientation = "horizontal",
    columns = 1,
    rtl = false,
    wrap = true,
    disabled,
    modifiers,
  }: NextRovingOptions = {},
): number | null => {
  if (count <= 0) {
    return null;
  }
  const cols = orientation === "both" ? Math.max(1, Math.floor(columns)) : 1;
  const at = Math.max(0, Math.min(count - 1, index));
  const usable = (i: number) => !disabled?.(i);

  /** The first usable item from `from` on, stepping by `step`, wrapping with `around`. */
  const scan = (from: number, step: number, around: ((i: number) => number) | null) => {
    let i = from;
    for (let n = 0; n <= count; n++) {
      if (i < 0 || i >= count) {
        if (!around) {
          return null;
        }
        i = around(i);
      }
      if (usable(i)) {
        return i;
      }
      i += step;
    }
    return null;
  };
  const linear = (i: number) => ((i % count) + count) % count;
  /** A column's item in the first row (going down past the end) or the last row (going up). */
  const column = (i: number) => {
    const col = ((i % cols) + cols) % cols;
    if (i >= count) {
      return col;
    }
    const last = col + cols * Math.floor((count - 1 - col) / cols);
    return last < count ? last : col;
  };

  const grid = orientation === "both" && cols > 1;
  const rowStart = at - (at % cols);
  const rowEnd = Math.min(count, rowStart + cols) - 1;
  /** The first usable item from `from`, stepping by `by` but staying in the row. */
  const scanRow = (from: number, by: 1 | -1) => {
    for (let i = from; i >= rowStart && i <= rowEnd; i += by) {
      if (usable(i)) {
        return i;
      }
    }
    return null;
  };

  const horizontal = orientation !== "vertical";
  const vertical = orientation !== "horizontal";
  const right: 1 | -1 = rtl ? -1 : 1;
  const across = (by: 1 | -1) =>
    // Without wrapping, a grid's Left and Right stop at the row's ends.
    grid && !wrap ? scanRow(at + by, by) : scan(at + by, by, wrap ? linear : null);
  const down = (by: number) => scan(at + by, by, wrap ? column : null);

  if (horizontal && key === "ArrowRight") {
    return across(right);
  }
  if (horizontal && key === "ArrowLeft") {
    return across(rtl ? 1 : -1);
  }
  if (vertical && key === "ArrowDown") {
    return down(cols);
  }
  if (vertical && key === "ArrowUp") {
    return down(-cols);
  }

  // In a grid, Home and End stay in the row; with Ctrl or ⌘ they go to the grid's ends.
  const wholeGrid = !grid || !!(modifiers?.ctrlKey || modifiers?.metaKey);
  if (key === "Home") {
    return wholeGrid ? scan(0, 1, null) : scanRow(rowStart, 1);
  }
  if (key === "End") {
    return wholeGrid ? scan(count - 1, -1, null) : scanRow(rowEnd, -1);
  }
  return null;
};

/** How long a pause in typing starts a new type-ahead query, in ms. */
export const ROVING_TYPEAHEAD_TIMEOUT_MS = 500;

/** A type-ahead buffer: what has been typed, and when the last key came. */
export interface RovingTypeahead {
  query: string;
  at: number;
}

/**
 * The type-ahead query after `key` at time `now`, or `null` for a key that isn't type-ahead (not
 * one character, or Space with nothing typed yet). A pause longer than `timeout` starts afresh.
 */
export const rovingTypeaheadQuery = (
  buffer: RovingTypeahead,
  key: string,
  now: number,
  timeout = ROVING_TYPEAHEAD_TIMEOUT_MS,
): RovingTypeahead | null => {
  if (key.length !== 1) {
    return null;
  }
  const query = now - buffer.at > timeout ? "" : buffer.query;
  if (key === " " && !query) {
    return null;
  }
  return { query: query + key, at: now };
};

/**
 * The first item after `from` (going round) whose text starts with `query`, ignoring case; -1
 * if none. Typing one letter again ("ss") cycles through the items starting with it.
 */
export const rovingTypeaheadIndex = (
  texts: readonly string[],
  from: number,
  query: string,
  disabled?: (index: number) => boolean,
): number => {
  const q = query.toLowerCase();
  const n = texts.length;
  if (!q || !n) {
    return -1;
  }
  const repeat = [...q].every((c) => c === q[0]);
  const needle = repeat ? q.slice(0, 1) : q;
  const first = repeat ? 1 : 0;
  for (let k = first; k < n + first; k++) {
    const i = (((from + k) % n) + n) % n;
    if (disabled?.(i)) {
      continue;
    }
    if ((texts[i] ?? "").trimStart().toLowerCase().startsWith(needle)) {
      return i;
    }
  }
  return -1;
};
