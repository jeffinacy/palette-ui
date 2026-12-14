import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { filterItems, type CommandItem } from "./filterItems.js";

export interface UseCommandPaletteOptions {
  /** Commands to filter. Order is preserved for an empty query. */
  items: readonly CommandItem[];
  /** Controlled visibility. */
  open?: boolean;
  /** Uncontrolled initial visibility. */
  defaultOpen?: boolean;
  /** Called on every visibility change, including after a selection. */
  onOpenChange?: (open: boolean) => void;
  /** Called on Enter or click for enabled items. Never called for disabled ones. */
  onSelect?: (item: CommandItem) => void;
  /** Maximum number of rendered results. Defaults to 50. */
  limit?: number;
  /** Wrap selection at the list ends. Defaults to true. */
  loop?: boolean;
}

export interface CommandPaletteApi {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  query: string;
  setQuery: (next: string) => void;
  activeIndex: number;
  activeItem: CommandItem | undefined;
  results: CommandItem[];
  getInputProps: () => InputHTMLAttributes<HTMLInputElement>;
  getListProps: () => HTMLAttributes<HTMLUListElement>;
  getItemProps: (item: CommandItem, index: number) => HTMLAttributes<HTMLLIElement>;
}

function firstEnabled(results: readonly CommandItem[], fromEnd: boolean): number {
  if (fromEnd) {
    for (let index = results.length - 1; index >= 0; index -= 1) {
      if (!results[index]?.disabled) return index;
    }
  } else {
    for (let index = 0; index < results.length; index += 1) {
      if (!results[index]?.disabled) return index;
    }
  }
  return 0;
}

/**
 * Owns palette visibility, the query, the roving selection and the ARIA prop getters.
 * Selection is always derived from the filtered results, so it cannot point at a row that the
 * current query has removed.
 */
export function useCommandPalette(options: UseCommandPaletteOptions): CommandPaletteApi {
  const { items, onOpenChange, onSelect, limit = 50, loop = true } = options;

  const listedId = useId();
  const optionId = useCallback((item: CommandItem) => `${listedId}-${item.id}`, [listedId]);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(options.defaultOpen ?? false);
  const isOpen = options.open ?? uncontrolledOpen;

  const [query, setQueryState] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(
    () => filterItems(items, query).slice(0, Math.max(limit, 1)),
    [items, query, limit],
  );

  const setOpen = useCallback(
    (next: boolean) => {
      setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  const open = useCallback(() => setOpen(true), [setOpen]);

  const close = useCallback(() => {
    setQueryState("");
    setOpen(false);
  }, [setOpen]);

  const toggle = useCallback(() => {
    if (isOpen) setQueryState("");
    setOpen(!isOpen);
  }, [isOpen, setOpen]);

  const setQuery = useCallback((next: string) => {
    setQueryState(next);
    setActiveIndex(0);
  }, []);

  // Keep the selection on an enabled row after the results change.
  useEffect(() => {
    setActiveIndex((current) => {
      if (results.length === 0) return 0;
      const selected = results[current];
      if (selected !== undefined && !selected.disabled) return current;
      return firstEnabled(results, current >= results.length);
    });
  }, [results]);

  // Opening re-anchors the selection to the head of the unfiltered list.
  useEffect(() => {
    if (!isOpen) return;
    setQueryState("");
    setActiveIndex(firstEnabled(results, false));
    // `results` is intentionally read from the render that flipped `isOpen`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const move = useCallback(
    (step: 1 | -1) => {
      setActiveIndex((current) => {
        let index = current;
        for (let hop = 0; hop < results.length; hop += 1) {
          let next = index + step;
          if (next < 0) {
            if (!loop) break;
            next = results.length - 1;
          }
          if (next >= results.length) {
            if (!loop) break;
            next = 0;
          }
          index = next;
          if (!results[index]?.disabled) return index;
        }
        return current;
      });
    },
    [results, loop],
  );

  const select = useCallback(
    (index: number) => {
      const item = results[index];
      if (item === undefined || item.disabled) return;
      setActiveIndex(index);
      onSelect?.(item);
      close();
    },
    [close, onSelect, results],
  );

  const onKeyDown = useCallback((event: ReactKeyboardEvent<HTMLInputElement>): void => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "Home":
        event.preventDefault();
        setActiveIndex(firstEnabled(results, false));
        break;
      case "End":
        event.preventDefault();
        setActiveIndex(firstEnabled(results, true));
        break;
      case "Enter":
        event.preventDefault();
        select(activeIndex);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      default:
        break;
    }
  }, [activeIndex, close, move, results, select]);

  const activeItem = results[activeIndex];

  const getInputProps = useCallback((): InputHTMLAttributes<HTMLInputElement> => {
    const props: InputHTMLAttributes<HTMLInputElement> = {
      type: "search",
      role: "combobox",
      value: query,
      autoComplete: "off",
      spellCheck: false,
      "aria-expanded": isOpen,
      "aria-controls": listedId,
      "aria-autocomplete": "list",
      onChange: (event) => setQuery(event.target.value),
      onKeyDown,
    };
    const active = results[activeIndex];
    if (active !== undefined) props["aria-activedescendant"] = optionId(active);
    return props;
  }, [activeIndex, isOpen, listedId, onKeyDown, optionId, query, results, setQuery]);

  const getListProps = useCallback(
    (): HTMLAttributes<HTMLUListElement> => ({ id: listedId, role: "listbox" }),
    [listedId],
  );

  const getItemProps = useCallback(
    (item: CommandItem, index: number): HTMLAttributes<HTMLLIElement> => {
      const props: HTMLAttributes<HTMLLIElement> = {
        id: optionId(item),
        role: "option",
        "aria-selected": index === activeIndex,
        onMouseMove: () => {
          if (!item.disabled) setActiveIndex(index);
        },
        onClick: () => select(index),
      };
      if (item.disabled) props["aria-disabled"] = true;
      return props;
    },
    [activeIndex, optionId, select],
  );

  return {
    isOpen,
    open,
    close,
    toggle,
    query,
    setQuery,
    activeIndex,
    activeItem,
    results,
    getInputProps,
    getListProps,
    getItemProps,
  };
}
