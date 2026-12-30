/** The DOM adapter: descriptors become `aria-*` props, and focus lands on real elements. */
import type { A11yLive, A11yPlatform, A11yProps } from "./types";

/** What a keyboard can reach, minus anything taken out of the tab order. */
const FOCUSABLE =
  'button:not([disabled]):not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

interface Focusable {
  focus: () => void;
  matches?: (selector: string) => boolean;
  querySelector?: (selector: string) => Focusable | null;
}

/**
 * Focuses `element` if it takes focus, or else the first focusable element inside it. So a part
 * can register a wrapper (a row, a field's container) and focus still lands on a control.
 */
export const focusElement = (element: unknown) => {
  const el = element as Focusable | null;
  if (!el || typeof el.focus !== "function") {
    return;
  }
  if (el.matches?.(FOCUSABLE) ?? true) {
    el.focus();
    return;
  }
  (el.querySelector?.(FOCUSABLE) ?? el).focus();
};

// No DOM lib in `src`: the one shape read here.
const doc = () => (globalThis as { document?: { activeElement: unknown; body: unknown } }).document;

/** The focused element, or `null` when focus is on nothing (the `<body>`). */
export const activeDomElement = (): unknown => {
  const d = doc();
  const el = d?.activeElement ?? null;
  return el === d?.body ? null : el;
};

/** The web: focus with `.focus()`, speak through live regions (so no `announce`). */
export const domPlatform: A11yPlatform = {
  focus: focusElement,
  liveRegions: true,
  activeElement: activeDomElement,
};

/** `aria-describedby`: the error first, then any help text. */
const describedBy = (d: A11yProps) =>
  [d.error ? d.errorId : undefined, d.describedBy].filter(Boolean).join(" ") || undefined;

/** The DOM props for a descriptor. Spread them on the element: `<select {...toDomProps(d)}>`. */
export const toDomProps = (d: A11yProps) => ({
  id: d.id,
  ref: d.ref,
  role: d.role,
  // An element named by its content (a grid cell) carries an empty label: no `aria-label`.
  "aria-label": d.labelledBy ? undefined : d.label || undefined,
  "aria-labelledby": d.labelledBy,
  "aria-invalid": d.error || d.invalid ? true : undefined,
  "aria-describedby": describedBy(d),
  "aria-hidden": d.hidden ? true : undefined,
  "aria-expanded": d.expanded,
  "aria-controls": d.controls,
  "aria-activedescendant": d.activeDescendant,
  "aria-autocomplete": d.autocomplete,
  "aria-selected": d.selected,
  "aria-disabled": d.disabled ? true : undefined,
  "aria-busy": d.busy ? true : undefined,
  "aria-multiselectable": d.multiselectable ? true : undefined,
  "aria-orientation": d.orientation,
  tabIndex: d.tabStop === undefined ? undefined : d.tabStop ? 0 : -1,
  "aria-pressed": d.pressed,
  "aria-roledescription": d.roleDescription,
  "aria-rowcount": d.rowCount,
  "aria-colcount": d.colCount,
  "aria-rowindex": d.rowIndex,
  "aria-colindex": d.colIndex,
  "aria-colspan": d.colSpan,
  "aria-sort": d.sort,
  "aria-readonly": d.readOnly ? true : undefined,
  "aria-current": d.current,
  "aria-haspopup": d.hasPopup,
  "aria-checked": d.checked,
  "aria-required": d.required ? true : undefined,
  "aria-modal": d.modal ? true : undefined,
  "aria-valuenow": d.valueNow,
  "aria-valuemin": d.valueMin,
  "aria-valuemax": d.valueMax,
  "aria-valuetext": d.valueText,
});

/** A live region's props. Render `live.text` inside it (visually hidden or not). */
export const toDomLive = (live: A11yLive) => ({
  id: live.id,
  "aria-live": live.politeness,
  "aria-atomic": true as const,
});
