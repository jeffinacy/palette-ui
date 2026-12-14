import { useCallback, useMemo, useState } from "react";
import type { CommandItem } from "../filterItems.js";
import { readRecent, recordRecent, writeRecent } from "./storage.js";

export interface UseRecentCommandsOptions {
  /** How many ids to keep. Defaults to 8. */
  limit?: number;
}

export interface RecentCommands<T extends CommandItem> {
  /** Items from `items` that the user picked recently, newest first. */
  recentItems: T[];
  isRecent: (item: CommandItem) => boolean;
  /** Call from `onSelect`; drops ids that are no longer present in `items`. */
  record: (item: CommandItem) => void;
}

/**
 * Keeps a small persisted list of recently selected command ids so a palette can surface them
 * above the full list. Hydration-safe: the first render reads storage inside a state
 * initializer, and storage failures degrade to an empty list rather than throwing.
 */
export function useRecentCommands<T extends CommandItem>(
  items: readonly T[],
  options: UseRecentCommandsOptions = {},
): RecentCommands<T> {
  const { limit = 8 } = options;
  const [ids, setIds] = useState<readonly string[]>(() => readRecent());

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const recentItems = useMemo(
    () =>
      ids
        .map((id) => byId.get(id))
        .filter((item): item is T => item !== undefined),
    [byId, ids],
  );

  const record = useCallback(
    (item: CommandItem) => {
      setIds((previous) => {
        const next = recordRecent(item.id, previous, limit);
        writeRecent(next, undefined, limit);
        return next;
      });
    },
    [limit],
  );

  const isRecent = useCallback((item: CommandItem) => ids.includes(item.id), [ids]);

  return { recentItems, isRecent, record };
}
