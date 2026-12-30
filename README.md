# @torso/core

Accessibility building blocks for headless React and React Native components: a platform-neutral
descriptor with DOM and React Native adapters, focus management, roving focus, an announcer,
keyboard shortcuts and a few small React helpers. MIT licensed.

Nothing here knows about any one component. A hook says what a control is, and an adapter turns
that into the platform's props.

## Install

```sh
npm install @torso/core
```

`react` (18 or later) and `react-native` (0.79 or later) are optional peer dependencies. Install the
one your app renders with.

## Entry points

| Entry                      | What it holds                                                                                                                                                  | Needs     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `@torso/core`              | The types (`A11yProps`, `A11yLive`, `A11yPlatform`, the announcer and hotkey types), the roving focus maths and `idPart`.                                      | nothing   |
| `@torso/core/react`        | Everything in the main entry, the React helpers, the announcer, the hotkey model and registry, `ErrorBoundary` and `useLoadMore`.                              | React     |
| `@torso/core/react-dom`    | Everything in `/react`, plus `toDomProps`, `toDomLive`, `domPlatform`, `focusElement`, `useHotkeys`, and `useRovingFocus` with web focus.                      | React     |
| `@torso/core/react-native` | Everything in `/react`, plus `toNativeProps`, `toNativeLive`, `nativePlatform`, `focusNative`, `nativeAnnounce`, and `useRovingFocus` with React Native focus. | React, RN |

The plain functions that don't need React (`createAnnouncer`, `parseHotkey`, `createHotkeyMatcher`
and the rest) are exported from `/react` and the two adapter entries, not the main entry.

## Descriptors

An `A11yProps` describes a control: its id, accessible name, role, state, error, and a `ref` that
registers it as a focus target. An adapter turns it into props to spread on any element.

```tsx
import { toDomProps } from "@torso/core/react-dom";

<input {...toDomProps(descriptor)} />;
```

```tsx
import { toNativeProps } from "@torso/core/react-native";
import { TextInput } from "react-native";

<TextInput {...toNativeProps(descriptor)} />;
```

`id`, `label` and `ref` are required. Every other field is optional.

| Field                                                 | Meaning                                                        | Web (`toDomProps`)                  | React Native (`toNativeProps`)                             |
| ----------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------- |
| `id`                                                  | Stable and unique on the page.                                 | `id`                                | `nativeID`                                                 |
| `label`                                               | The accessible name. An empty label sets no name.              | `aria-label`, unless `labelledBy`   | `accessibilityLabel`                                       |
| `labelledBy`                                          | The id of a visible element that names it.                     | `aria-labelledby`                   | Ignored: `label` is read                                   |
| `role`                                                | The role, when the element doesn't have the right one.         | `role`                              | `role`, with four mapped (below)                           |
| `error`, `errorId`                                    | A validation message, and the id of the element showing it.    | `aria-invalid`, `aria-describedby`  | `accessibilityHint`                                        |
| `invalid`                                             | Wrong, with or without a message.                              | `aria-invalid`                      | "Invalid" as the hint when there is no `error`             |
| `describedBy`                                         | Ids of help text, read after the name.                         | `aria-describedby`, after `errorId` | Ignored                                                    |
| `hint`                                                | How to use it.                                                 | Ignored                             | `accessibilityHint`, after any error                       |
| `hidden`                                              | Decorative.                                                    | `aria-hidden`                       | `accessibilityElementsHidden`, `importantForAccessibility` |
| `combined`                                            | Read as one element named by `label`, children skipped.        | Ignored                             | `accessible`                                               |
| `expanded`, `selected`, `checked`, `disabled`, `busy` | State. `checked` may be `"mixed"`. `disabled` stays focusable. | `aria-expanded` and the rest        | `accessibilityState`                                       |
| `required`                                            | Must be filled in.                                             | `aria-required`                     | ", required" added to the label                            |
| `modal`                                               | A modal dialog.                                                | `aria-modal`                        | `accessibilityViewIsModal`                                 |
| `valueNow`, `valueMin`, `valueMax`, `valueText`       | A slider's or spin button's value.                             | `aria-valuenow` and the rest        | `accessibilityValue`                                       |
| `tabStop`                                             | In the Tab sequence, or reached by arrows only.                | `tabIndex` 0 or -1                  | Ignored                                                    |
| `ref`                                                 | Registers the element as a focus target.                       | `ref`                               | `ref`                                                      |

These fields are web only, and become the `aria-*` attribute of the same name: `controls`,
`activeDescendant`, `autocomplete`, `multiselectable`, `orientation`, `pressed`,
`roleDescription`, `current`, `hasPopup`, `rowCount`, `colCount`, `rowIndex`, `colIndex`,
`colSpan`, `sort` and `readOnly`.

React Native has fewer roles, so `toNativeProps` maps `listbox` to `list`, `gridcell` to `cell`,
`menuitemcheckbox` to `checkbox` and `menuitemradio` to `radio`. Other roles pass through.

`idPart(key)` turns any string into text that is safe in a DOM id and in an id list such as
`aria-labelledby`. Distinct keys give distinct ids: `"a b"` is `"a_20_b"`, `"a_b"` is `"a__b"`.

### Live regions

Text that should be read when it changes, without moving focus, is an `A11yLive`:
`{ id, text, politeness }`. `toDomLive(live)` gives `id`, `aria-live` and `aria-atomic`; put
`live.text` inside the element. `toNativeLive(live)` gives a View's `nativeID`, `accessible`,
`accessibilityLabel` (the text) and `accessibilityLiveRegion`.

```tsx
<p {...toDomLive(status)}>{status.text}</p>
```

## Platforms

An `A11yPlatform` says how a platform moves focus and speaks.

| Member          | What it is                                                                             |
| --------------- | -------------------------------------------------------------------------------------- |
| `focus`         | Moves focus to a registered element.                                                   |
| `announce`      | Optional. Speaks a message without a live region.                                      |
| `liveRegions`   | Whether live regions work. Where they don't, speak live text with `announce` instead.  |
| `activeElement` | Optional. The focused element, or `null`. Lets the focus registry drop stale requests. |

`domPlatform` focuses with `focusElement`, which calls `.focus()` on the element, or on its first
focusable descendant if the element takes no focus. So you can register a container (a row, a
field's wrapper) and focus still lands on a control. It has no `announce`, and `liveRegions` is
true.

`nativePlatform` focuses with `focusNative`: a TextInput takes keyboard focus, and any host element
gets the screen reader's cursor. It announces with `AccessibilityInfo.announceForAccessibility`.
`liveRegions` is false on iOS, which has none.

## Focus registry

`useFocusRegistry(platform, commit)` keeps elements by string key. Pass the state your actions edit
as `commit`. An action asks for focus on the first of several keys, in order of preference, and the
request runs once `commit` changes and the new elements exist.

```tsx
const registry = useFocusRegistry(domPlatform, rows);

const remove = (i: number) => {
  setRows(rows.filter((_, j) => j !== i));
  // The next row's Remove, else the previous row's, else Add.
  registry.request([`${rows[i + 1]?.id}:remove`, `${rows[i - 1]?.id}:remove`, "add"]);
};

// For each row: <button ref={registry.refFor(`${row.id}:remove`)}>Remove</button>
<button ref={registry.refFor("add")}>Add</button>;
```

| Member          | What it does                                                         |
| --------------- | -------------------------------------------------------------------- |
| `refFor(key)`   | A stable callback ref that registers its element under `key`.        |
| `request(keys)` | Focuses the first registered key once `commit` next changes.         |
| `focus(keys)`   | Focuses the first registered key now. False when none is registered. |
| `has(key)`      | Whether an element is registered under `key`.                        |

The fallback list means a UI that leaves out a control (no remove buttons, say) still gets focus
somewhere sensible. If the platform has `activeElement` and the user moves focus elsewhere before
the commit, the request is dropped. The registry object is stable, so it is safe in an effect's
dependencies.

## Roving focus

`useRovingFocus` keeps one item of a set in the Tab sequence and moves it, and focus, with the
arrow keys. Use it for a toolbar, a radio group, a list, or a grid. Only the active item has
`tabIndex={0}`, so Tab enters and leaves the set in one stop. Import it from `/react-dom` or
`/react-native` to get that platform's focus.

```tsx
import { toDomProps, useRovingFocus } from "@torso/core/react-dom";

const TOOLS = ["bold", "italic", "underline"];

const FormatBar = ({ canUnderline }: { canUnderline: boolean }) => {
  const roving = useRovingFocus({ keys: TOOLS, disabled: canUnderline ? [] : ["underline"] });
  return (
    <div
      role="toolbar"
      aria-label="Format"
      onKeyDown={(e) => {
        if (roving.keyDown(e.key, e)) e.preventDefault();
      }}
    >
      {TOOLS.map((t) => (
        <button
          key={t}
          {...toDomProps(roving.getItemProps(t))}
          onFocus={() => roving.setActive(t)}
          onClick={() => format(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
};
```

Pass the event as the second argument to `keyDown`: it reads Ctrl and ⌘ for a grid's Ctrl+Home,
and type-ahead ignores keys pressed with Ctrl, ⌘ or Alt. Calling `setActive` from `onFocus` keeps
the Tab stop on an item that was clicked.

`getItemProps(key, props?)` returns the item's descriptor: its id, `tabStop`, `disabled` and the
focus `ref`. Its label is empty, for an item named by its content. Fields in `props` (a label, a
role) are merged in, and the roving fields win.

```tsx
const roving = useRovingFocus({ keys: photos.map((p) => p.id), orientation: "both", columns: 4 });

<ul
  role="grid"
  aria-label="Photos"
  onKeyDown={(e) => roving.keyDown(e.key, e) && e.preventDefault()}
>
  {photos.map((p) => (
    <li
      key={p.id}
      {...toDomProps(roving.getItemProps(p.id, { label: p.caption, role: "gridcell" }))}
    >
      <img src={p.thumb} alt="" />
    </li>
  ))}
</ul>;
```

Keep `columns` in step with the layout, for example from a resize observer.

On React Native the hook moves the screen reader's cursor (a TextInput also takes keyboard focus),
and the arrows come from a hardware keyboard. `tabStop` has no effect there.

```tsx
import { toNativeProps, useRovingFocus } from "@torso/core/react-native";
import { Pressable, Text, View } from "react-native";

const Sizes = ({ sizes }: { sizes: string[] }) => {
  const roving = useRovingFocus({ keys: sizes });
  return (
    <View role="radiogroup" accessibilityLabel="Size">
      {sizes.map((s) => (
        <Pressable
          key={s}
          {...toNativeProps(
            roving.getItemProps(s, { label: s, role: "radio", checked: roving.active === s }),
          )}
          onPress={() => roving.setActive(s)}
        >
          <Text>{s}</Text>
        </Pressable>
      ))}
    </View>
  );
};
```

### Keys

| Key                      | Orientation              | Moves to                                                 |
| ------------------------ | ------------------------ | -------------------------------------------------------- |
| Right, Left              | `horizontal`, `both`     | The next or previous item (swapped with `rtl`)           |
| Down, Up                 | `vertical`               | The next or previous item                                |
| Down, Up                 | `both`                   | The item a row below or above                            |
| Home, End                | `horizontal`, `vertical` | The first or last enabled item                           |
| Home, End                | `both`                   | The first or last enabled item in the row                |
| Ctrl or ⌘ with Home, End | `both`                   | The first or last enabled item in the grid               |
| A letter                 | With `textOf`            | The next item whose text starts with what has been typed |

Disabled keys are skipped. With `wrap` (the default), moving past the last item goes round to the
first. In a grid, Right from a row's end goes on to the next row, and Down from the bottom goes to
the top of the column. Without `wrap`, both stop at the edge.

Type-ahead needs `textOf`. Typing the same letter again cycles through the items that start with
it, and a pause longer than `typeaheadTimeout` starts a new search. A typed letter that matches
nothing is still reported as handled, so it doesn't type somewhere else.

### Options

| Option             | Type                                   | Default        | What it does                                      |
| ------------------ | -------------------------------------- | -------------- | ------------------------------------------------- |
| `keys`             | `readonly string[]`                    | Required       | The items, in order                               |
| `active`           | `string`                               |                | The active key, when you control it               |
| `defaultActive`    | `string`                               | First enabled  | The active key at first, when uncontrolled        |
| `onActiveChange`   | `(key: string) => void`                |                | Called with each new active key                   |
| `orientation`      | `"horizontal" \| "vertical" \| "both"` | `"horizontal"` | Which arrows move                                 |
| `columns`          | `number`                               | `1`            | Items per row, with `orientation: "both"`         |
| `wrap`             | `boolean`                              | `true`         | Goes round past the ends                          |
| `rtl`              | `boolean`                              | `false`        | Swaps Left and Right                              |
| `disabled`         | `readonly string[]`                    | `[]`           | Keys the arrows skip                              |
| `textOf`           | `(key: string) => string`              |                | Each item's text. Turns on type-ahead             |
| `typeaheadTimeout` | `number`                               | `500`          | Milliseconds of pause that start a new search     |
| `id`               | `string`                               | `useId()`      | The prefix of the items' ids                      |
| `platform`         | `A11yPlatform`                         | The entry's    | How to focus, for tests or to wrap the platform's |

If the active key is removed or disabled, the first enabled key takes its place, so the set never
drops out of the Tab sequence. `active` is empty only when every item is disabled.

### Result

| Member                      | What it is                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `active`                    | The active key                                                                              |
| `setActive(key, options?)`  | Makes a key active. `{ focus: true }` focuses it too. Unknown and disabled keys are ignored |
| `keyDown(key, options?)`    | Handles a key. True when it used it, so prevent the default. Takes `from` and the modifiers |
| `focus(key)`                | Focuses an item now. False when no element is registered for it                             |
| `isDisabled(key)`           | Whether a key is disabled                                                                   |
| `getItemProps(key, props?)` | The item's descriptor                                                                       |

### Without the hook

`nextRovingIndex(key, index, count, options)` is the same maths as a plain function, for a widget
that keeps its own state. It returns the index a key moves to, or `null` for a key it doesn't use.
It takes `orientation`, `columns`, `rtl`, `wrap`, `disabled` (a function of the index) and
`modifiers`.

```ts
import { nextRovingIndex } from "@torso/core";

nextRovingIndex("ArrowDown", 1, 8, { orientation: "both", columns: 3 }); // 4
nextRovingIndex("ArrowRight", 2, 3, { wrap: false }); // null
```

`rovingTypeaheadQuery` and `rovingTypeaheadIndex` are the type-ahead's buffer and search.

## Announcer

The announcer speaks to the screen reader without a component of its own: "Saved", "Upload
failed".

| Export                            | Entry           | What it does                                                                                      |
| --------------------------------- | --------------- | ------------------------------------------------------------------------------------------------- |
| `useAnnouncer({ clearAfter })`    | `/react`        | Owns a polite and an assertive live region: `{ announce, clear, polite, assertive }`.             |
| `AnnouncerProvider`               | `/react`        | Makes its `announce` prop what `useAnnounce()` returns below it.                                  |
| `useAnnounce(fallback?)`          | `/react`        | The nearest provider's `announce`. Without one, `fallback`, or else a function that does nothing. |
| `createAnnouncer({ clearAfter })` | `/react`        | The store behind `useAnnouncer`: `announce`, `clear`, `get`, `subscribe`, `dispose`.              |
| `nativeAnnounce`                  | `/react-native` | Speaks through `AccessibilityInfo`.                                                               |

`announce(message, politeness?)` takes `"polite"` (the default) or `"assertive"`, or
`{ politeness }`. An empty message does nothing. The same words twice are read twice. Each message
is cleared after `clearAfter` ms (7000 by default, 0 to keep it) so a screen reader browsing later
finds no stale words.

On the web, render both regions, visually hidden, as soon as the app mounts. A region added with
its text already in it is often not read.

```tsx
import { AnnouncerProvider, toDomLive, useAnnouncer } from "@torso/core/react-dom";

const App = ({ children }: { children: React.ReactNode }) => {
  const { announce, polite, assertive } = useAnnouncer();
  return (
    <AnnouncerProvider announce={announce}>
      {children}
      <div className="visually-hidden">
        <div {...toDomLive(polite)}>{polite.text}</div>
        <div {...toDomLive(assertive)}>{assertive.text}</div>
      </div>
    </AnnouncerProvider>
  );
};
```

On React Native there are no regions to render. Give the provider `nativeAnnounce`:

```tsx
import { AnnouncerProvider, nativeAnnounce } from "@torso/core/react-native";

<AnnouncerProvider announce={nativeAnnounce}>{children}</AnnouncerProvider>;
```

`nativeAnnounce` collects the messages sent in one tick, drops repeats, and drops polite messages
sent before an assertive one. On iOS a polite message waits for VoiceOver to finish speaking and an
assertive one interrupts.

## Keyboard shortcuts

A combo is `"mod+k"`, `"shift+?"` or `"escape"`. A sequence is combos separated by spaces: `"g i"`
means g, then i. `mod` is ⌘ on Apple platforms and Ctrl elsewhere. The other modifiers are `meta`
(or `cmd`), `ctrl`, `alt` (or `option`) and `shift`. Keys are named as `KeyboardEvent.key` names
them, plus the short names `esc`, `return`, `space`, `plus`, `up`, `down`, `left`, `right`, `del`
and `ins`.

`useHotkeys(bindings, options?)`, from `/react-dom`, listens on the document while the component is
mounted.

```tsx
import { useHotkeys } from "@torso/core/react-dom";

useHotkeys([
  { keys: "mod+k", handler: openSearch, description: "Search", allowInInputs: true },
  { keys: "g i", handler: goInbox, description: "Go to inbox", group: "Navigation" },
]);
```

You can pass a new array every render: handlers are read when a key is pressed, and the listener
only changes when the keys do. Key repeats, keys pressed while an input method is composing, and
keys whose event was already `preventDefault()`ed (an open menu's Escape) are ignored.

| Binding field    | Meaning                                                                                                              | Default |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- | ------- |
| `keys`           | A combo, a sequence, or a list of them that do the same thing.                                                       |         |
| `handler`        | Called with the key event.                                                                                           |         |
| `description`    | A short verb phrase. With it, the shortcut is listed in the registry.                                                |         |
| `group`          | A heading to list it under.                                                                                          |         |
| `allowInInputs`  | Fire while typing in an input, textarea, select or editable element. Off, so a one-key shortcut never eats a letter. | `false` |
| `preventDefault` | Call `preventDefault()` when it fires.                                                                               | `true`  |
| `enabled`        | Turn this one off.                                                                                                   | `true`  |

| Option            | Meaning                                                                  | Default                                              |
| ----------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- |
| `enabled`         | Turn them all off, for example while a dialog with its own keys is open. | `true`                                               |
| `scope`           | A ref to listen on instead of the document. Focus must be inside it.     | The document                                         |
| `registry`        | Where described shortcuts are listed.                                    | The nearest `HotkeysProvider`'s, or `hotkeyRegistry` |
| `sequenceTimeout` | The most ms between the keys of a sequence.                              | `1000`                                               |

### A help sheet

Shortcuts with a `description` go into a registry. `useRegisteredHotkeys()` returns its entries
(`{ id, keys, description, group }`) and re-renders when they change. Every `useHotkeys` shares
`hotkeyRegistry` unless a `HotkeysProvider` gives its subtree another one from
`createHotkeyRegistry()`. `hotkeyKeycaps(keys, apple)` gives the keycaps to draw (`[["⌘", "K"]]`)
and `hotkeyLabel(keys, apple)` the words for a screen reader ("Command K", "G then I").

### The hotkey model

`parseChord`, `parseHotkey`, `matchesChord`, `createHotkeyMatcher` and `isApplePlatform` work on
anything shaped like a key event, so a renderer without `useHotkeys` can use them.

```ts
import { createHotkeyMatcher, parseHotkey } from "@torso/core/react";

const matcher = createHotkeyMatcher([{ steps: [parseHotkey("g i")] }], { apple: false });
matcher.press(event, Date.now()); // the index of the binding the event completes, or -1
```

A chord for a symbol typed with Shift (`?`) matches with or without Shift. Letters and digits also
match by `code`, so Alt+K still matches on a Mac. `parseChord` throws on an unknown modifier or a
combo with no key. `isApple()` and `isTypingTarget(target)` in `/react-dom` are the checks
`useHotkeys` uses.

## React helpers

These are in `/react` and both adapter entries.

`useControllable(value, defaultValue, onChange?)` returns `[current, set]`. Pass a `value` and the
caller owns the state. Leave it `undefined` and the hook keeps its own, starting at
`defaultValue`. `onChange` is called on every change either way.

`useDebouncedValue(value, delay)` returns `value` once it has held still for `delay` ms. It suits a
live region that reads while someone types.

`useActiveIndex(count)` tracks an index that the keyboard moves across a chart or a list. It
returns `{ active, setActive, onKey }`. `active` is `null` until a key moves it. `onKey(key)`
returns true when it used the key: Right and Left move by one and stop at the ends, Home and End go
to the first and last, and Escape sets it back to `null`.

`useNow(fixed?, every = 30000)` returns the current time in ms, read again every `every` ms so
relative times ("8 minutes ago") stay true. Pass `fixed` to freeze it for tests or a
server-rendered snapshot. No timer runs then.

### ErrorBoundary

`ErrorBoundary` catches errors thrown while rendering its children and renders `fallback` instead.
It says nothing about how the fallback looks.

```tsx
import { ErrorBoundary } from "@torso/core/react";

<ErrorBoundary
  fallback={({ error, reset }) => (
    <div role="alert">
      <p>Something went wrong.</p>
      <button onClick={reset}>Try again</button>
    </div>
  )}
  onError={(error, info) => report(error, info)}
  resetKeys={[recordId]}
>
  <Record id={recordId} />
</ErrorBoundary>;
```

| Prop        | Meaning                                                                                |
| ----------- | -------------------------------------------------------------------------------------- |
| `fallback`  | Rendered after a child throws. Gets `{ error, reset }`.                                |
| `onError`   | Called once per caught error, with React's `ErrorInfo`.                                |
| `onReset`   | Called after `reset`, before the children render again.                                |
| `resetKeys` | Values that clear a caught error when any of them changes (compared with `Object.is`). |

### useLoadMore

`useLoadMore` is the state behind a "Load more" list: one load at a time, its busy and error
states, and the announcements a screen reader needs because new items appear silently ("20 more
loaded", "End of list", the error). The trigger is yours: a button, a scroll sentinel, or
`onEndReached`.

```tsx
import { useLoadMore } from "@torso/core/react";

const more = useLoadMore({ count: rows.length, hasMore, onLoadMore: fetchNextPage });

<button onClick={() => more.load()} disabled={!more.canLoad} aria-busy={more.loading}>
  {more.error ? "Retry" : "Load more"}
</button>;
```

| Option           | Meaning                                                                               | Default         |
| ---------------- | ------------------------------------------------------------------------------------- | --------------- |
| `count`          | How many items are loaded now. The difference after a load is announced.              |                 |
| `hasMore`        | Whether there are more to load.                                                       |                 |
| `onLoadMore`     | Loads the next page. Return a promise and the hook tracks it, or track it yourself.   |                 |
| `loading`        | A load in flight, when you track it yourself.                                         |                 |
| `error`          | Why the last load failed, when you track it yourself.                                 |                 |
| `messages`       | `loaded(n)`, `end` and `loading`. An empty `loading` says nothing when a load starts. | English         |
| `announce`       | Where announcements go.                                                               | `useAnnounce()` |
| `announceErrors` | Announce a failed load's error, assertively.                                          | `true`          |

| Member    | Meaning                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------ |
| `status`  | `idle`, `loading`, `error` or `done`.                                                            |
| `loading` | A load is in flight.                                                                             |
| `error`   | Why the last load failed, or `null`.                                                             |
| `canLoad` | True while there is more to load and no load is in flight.                                       |
| `load`    | Loads the next page. `load({ auto: true })` from a scroll sentinel doesn't retry after an error. |

## Licence

[MIT](LICENSE)
