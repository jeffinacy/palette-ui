# palette-ui

Headless command palette primitives for React. No markup, no CSS, no portal: you own every
element, `palette-ui` owns the boring parts that are easy to get wrong — focus containment,
roving selection, ARIA wiring and scored filtering.

## Why

A command palette is a dialog with a text field, a listbox and a very specific keyboard
contract. Rebuilding that per product means re-breaking it per product: focus escaping to the
page behind, `Enter` firing on a stale index, `Escape` closing without returning focus to the
trigger, screen readers announcing nothing because the input never got
`aria-activedescendant`. This package is that contract, minus the design opinions.

## Install

```sh
npm install palette-ui react react-dom
```

React 18+ is a peer dependency. The package ships ESM and types; there is no CSS to import.

## Usage

```tsx
import { useCommandPalette, useFocusTrap } from "palette-ui";
import { useRef } from "react";

const commands = [
  { id: "new-doc", label: "New document", keywords: ["create"] },
  { id: "toggle-sidebar", label: "Toggle sidebar" },
];

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, open);

  const palette = useCommandPalette({
    items: commands,
    open,
    onOpenChange: (next) => !next && onClose(),
    onSelect: (item) => console.log("run", item.id),
  });

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Commands">
      <input {...palette.getInputProps()} placeholder="Type a command" />
      <ul {...palette.getListProps()}>
        {palette.results.map((item, index) => (
          <li key={item.id} {...palette.getItemProps(item, index)}>
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

`useCommandPalette` is controlled through `open`/`onOpenChange` or uncontrolled via
`defaultOpen`. Selection state is derived from `results`, so a filtering query can never leave
`activeIndex` pointing at a row that is no longer rendered.

## Options

| Option          | Type                        | Default | Description                                     |
| --------------- | --------------------------- | ------- | ----------------------------------------------- |
| `items`         | `readonly CommandItem[]`    | —       | Commands to filter. `id` and `label` required.  |
| `open`          | `boolean`                   | —       | Controlled visibility.                          |
| `defaultOpen`   | `boolean`                   | `false` | Uncontrolled initial visibility.                |
| `onOpenChange`  | `(open: boolean) => void`   | —       | Called on every visibility change.              |
| `onSelect`      | `(item: CommandItem) => void` | —     | Called on `Enter` or click, never for disabled. |
| `limit`         | `number`                    | `50`    | Maximum rendered results.                       |
| `loop`          | `boolean`                   | `true`  | Wrap selection at list ends.                    |

A `CommandItem` is `{ id, label, keywords?, group?, disabled? }`. `keywords` are scored
alongside the label, which keeps `"toggle sidebar"` reachable by typing `tgb`.

## Keyboard

| Key                | Behaviour                                  |
| ------------------ | ------------------------------------------ |
| `ArrowDown`/`Up`   | Move selection, skipping disabled rows      |
| `Home`/`End`       | Jump to first/last enabled row              |
| `Enter`            | Select the active row                       |
| `Escape`           | Close without selecting                     |

## Recent commands

`useRecentCommands` persists the last eight selections in `localStorage` and hands them back in
order, so a palette can pin them above the ranked list:

```tsx
const recents = useRecentCommands(commands, { limit: 5 });
const palette = useCommandPalette({
  items: [...recents.recentItems, ...commands.filter((c) => !recents.isRecent(c))],
  onSelect: (item) => {
    recents.record(item);
    run(item);
  },
});
```

Storage reads happen inside a `useState` initializer, so SSR renders an empty list and the
client hydrates without a mismatch. Private-mode and quota errors resolve to an empty list
instead of throwing.

## Accessibility notes

- The input is a `combobox` with `aria-expanded`, `aria-controls` and
  `aria-activedescendant`; focus stays in the field while the listbox roves.
- `useFocusTrap` cycles `Tab`, contains stray focus from portal-less dialogs and restores the
  previously focused element on teardown.
- Disabled commands stay in the list with `aria-disabled` instead of disappearing, so the
  reading order does not shuffle mid-search.
- No animation is shipped, so `prefers-reduced-motion` cannot regress; heavy blur effects are
  left to the consumer.

## Layout

```
src/
  filterItems.ts        scored subsequence filter, stable on ties
  useCommandPalette.ts  visibility and selection state, prop getters
  useFocusTrap.ts       focus containment plus focus restore
  recent/storage.ts     localStorage reads and writes, failure tolerant
  recent/useRecentCommands.ts  recent ids resolved back to items
  index.ts              public entry
```

## Development

```sh
npm install
npm run typecheck
```

TODO: virtualized rendering for palettes past roughly a thousand commands.

## License

MIT © 2026 Sofia Dubois
