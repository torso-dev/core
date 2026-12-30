/**
 * Platform-neutral accessibility descriptors. A headless hook says what a control *is* (its
 * name, role, error, whether it is hidden, and a ref that registers it as a focus target). An
 * adapter turns that into DOM `aria-*` props (`toDomProps`) or React Native `accessibility*`
 * props (`toNativeProps`). Nothing here knows about any one component.
 */

/** The roles a descriptor can carry. Most controls leave it out: the element says what it is. */
export type A11yRole =
  | "group"
  | "radiogroup"
  | "button"
  | "heading"
  | "list"
  | "listitem"
  | "status"
  | "none"
  | "combobox"
  | "listbox"
  | "option"
  | "searchbox"
  | "tablist"
  | "tab"
  | "tabpanel"
  | "grid"
  | "row"
  | "gridcell"
  | "columnheader"
  | "menu"
  | "menuitem"
  | "menuitemcheckbox"
  | "menuitemradio"
  | "separator"
  | "dialog"
  | "alertdialog"
  | "tooltip"
  | "radio"
  | "switch"
  | "slider"
  | "spinbutton";

/** What a control is, for assistive technology, on any platform. */
export interface A11yProps {
  /** Stable and unique on the page: `id` on the web, `nativeID` on React Native. */
  id: string;
  /** The accessible name ("Delivery date"). */
  label: string;
  /**
   * The id of a visible element that names this one. The DOM adapter prefers it to `label`
   * (`aria-labelledby`); React Native has no equivalent and reads `label`.
   */
  labelledBy?: string;
  /** The role, when the element doesn't already have the right one. */
  role?: A11yRole;
  /** A problem to show and announce (a validation message). */
  error?: string;
  /** The id the element showing `error` should take, so the control can point at it. */
  errorId?: string;
  /** Decorative: hide it from assistive technology. */
  hidden?: boolean;
  /**
   * Read as one element named by `label`, its children skipped (React Native's `accessible`).
   * Only for an element with nothing to use inside it: a screen reader can't reach the
   * children. The web names it by `label` and leaves the children reachable.
   */
  combined?: boolean;
  /**
   * Ids of other elements that describe it (help text), read after the name. The DOM adapter
   * puts them in `aria-describedby` after `errorId`; React Native reads `error` instead.
   */
  describedBy?: string;
  /** Whether the popup it controls is open (a combobox, a disclosure). */
  expanded?: boolean;
  /** The id of the element it controls (a combobox's listbox). */
  controls?: string;
  /**
   * The id of the option that has the keyboard's virtual focus while real focus stays here (a
   * combobox's `aria-activedescendant`). Web only: React Native moves the screen reader instead.
   */
  activeDescendant?: string;
  /** How a combobox completes what is typed: `list` filters the options. */
  autocomplete?: "list" | "both" | "inline" | "none";
  /** Chosen (an option), or `false` for a choosable option that isn't. */
  selected?: boolean;
  /** Shown but not usable. Unlike the `disabled` attribute, it stays focusable and announced. */
  disabled?: boolean;
  /** Loading: its content is about to change (a search in flight). */
  busy?: boolean;
  /** A listbox that takes several choices. */
  multiselectable?: boolean;
  /** Which way a set of items runs (a tablist's `aria-orientation`). */
  orientation?: "horizontal" | "vertical";
  /**
   * In the keyboard's Tab sequence (`true`, `tabIndex` 0) or reached only by the arrows or
   * focused by script (`false`, -1): roving focus. Web only: React Native has no tab order.
   */
  tabStop?: boolean;
  /** A toggle button's state (a sortable grip while its item is picked up). */
  pressed?: boolean;
  /** What the element is, in words, when its role undersells it ("sortable"). Web only. */
  roleDescription?: string;
  /**
   * How to use it, read after the name. React Native's `accessibilityHint` (after any
   * `error`); the web leaves it to visible instructions.
   */
  hint?: string;
  /** A grid or table's total rows (`aria-rowcount`), when only some are rendered. */
  rowCount?: number;
  /** A grid or table's total columns (`aria-colcount`). */
  colCount?: number;
  /** A row's 1-based position among `rowCount` (`aria-rowindex`). */
  rowIndex?: number;
  /** A cell's 1-based column among `colCount` (`aria-colindex`). */
  colIndex?: number;
  /** How many columns a cell spans (`aria-colspan`). */
  colSpan?: number;
  /** A column header's sort (`aria-sort`). Leave it out for a column that isn't the sort. */
  sort?: "ascending" | "descending" | "none";
  /** A cell that can't be edited, in a grid whose cells can be (`aria-readonly`). */
  readOnly?: boolean;
  /** The current item in a set: `date` marks today in a calendar. */
  current?: "date" | "page" | "step" | "location" | "time" | true;
  /** The kind of popup it opens (a date field's calendar is a `dialog`). */
  hasPopup?: "dialog" | "listbox" | "menu" | "grid" | "tree";
  /**
   * Ticked: a `menuitemcheckbox` or `menuitemradio`, or a checkbox (`false` for one that can be
   * but isn't). `"mixed"` for a "select all" whose options are partly checked.
   */
  checked?: boolean | "mixed";
  /**
   * Must be filled in before the form submits. The DOM adapter sets `aria-required`; React
   * Native has no required state, so its adapter adds ", required" to the spoken name.
   */
  required?: boolean;
  /**
   * A modal dialog: what is outside it is inert while it is open. The DOM adapter sets
   * `aria-modal`; React Native's `accessibilityViewIsModal` (iOS), and the renderer hides the
   * siblings from TalkBack (`importantForAccessibility`).
   */
  modal?: boolean;
  /**
   * Its value is wrong, whether or not there is a message to show (`aria-invalid`). An `error`
   * implies it. React Native has no invalid state; its adapter reads "Invalid" as the hint when
   * there is no `error` to read.
   */
  invalid?: boolean;
  /** A range's current value: a slider's or a spin button's (`aria-valuenow`). */
  valueNow?: number;
  /** A range's lowest value (`aria-valuemin`). */
  valueMin?: number;
  /** A range's highest value (`aria-valuemax`). */
  valueMax?: number;
  /** The current value in words, when the number alone undersells it ("£12.50", "Medium"). */
  valueText?: string;
  /** Registers the element as a focus target. Pass it as `ref`; it takes any element. */
  ref: (element: unknown) => void;
}

/** A live region: text that is read out when it changes, without moving focus. */
export interface A11yLive {
  /** Stable and unique on the page. */
  id: string;
  /** What to read. Already debounced by the hook, so render it as it is. */
  text: string;
  /** How urgently: `assertive` interrupts, so keep it for errors. */
  politeness: "polite" | "assertive";
}

/**
 * How a platform moves focus and speaks. The hook owns *when* (after an add, a remove, a pause
 * in editing); the platform owns *how*. `@torso/core/react-dom` and `/react-native` export
 * one each (`domPlatform`, `nativePlatform`).
 */
export interface A11yPlatform {
  /** Moves focus (and the screen reader's cursor) to a registered element. */
  focus: (element: unknown) => void;
  /** Speaks a message without a live region. Optional: the web relies on focus and live regions. */
  announce?: (message: string) => void;
  /**
   * Whether live regions work here (the web, Android). Where they don't (iOS), the hook speaks
   * a live region's new text through `announce` instead.
   */
  liveRegions: boolean;
  /**
   * The element that has focus, or `null` when none does (the web's `<body>`). Optional: with it,
   * a focus request that waits for its change is dropped once the user has moved focus elsewhere.
   */
  activeElement?: () => unknown;
}
