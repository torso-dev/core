/**
 * @torso/core: the shared accessibility vocabulary. A hook describes a control with a
 * platform-neutral `A11yProps` (its name, role, state, error and a focus ref) and live text with
 * an `A11yLive`. An `A11yPlatform` says how to focus and speak. This entry holds the types, the
 * roving focus maths (`nextRovingIndex` and the type-ahead helpers) and `idPart`. The hooks are in
 * `@torso/core/react`, and the adapters that turn descriptors into props are in `/react-dom` and
 * `/react-native`.
 */
export type * from "./a11y/types";
export type * from "./a11y/announce";
export type * from "./a11y/hotkeys";
export * from "./a11y/roving";
export { idPart } from "./a11y/ids";
