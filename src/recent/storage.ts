const KEY = "palette-ui:recent-commands";
const DEFAULT_LIMIT = 8;

export interface KeyValueStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function browserStorage(): KeyValueStore | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    // Storage access throws in some sandboxed iframes and in Safari private mode.
    return null;
  }
}

/** Reads previously selected ids, ignoring anything malformed. Never throws. */
export function readRecent(store: KeyValueStore | null = browserStorage()): string[] {
  if (store === null) return [];

  try {
    const raw = store.getItem(KEY);
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

/** Persists ids newest-first. Quota errors are swallowed: recents are a convenience. */
export function writeRecent(
  ids: readonly string[],
  store: KeyValueStore | null = browserStorage(),
  limit = DEFAULT_LIMIT,
): void {
  if (store === null) return;

  try {
    store.setItem(KEY, JSON.stringify(ids.slice(0, Math.max(limit, 1))));
  } catch {
    // Ignore quota and serialization failures.
  }
}

/** Moves `id` to the front, de-duplicates it and trims the tail. */
export function recordRecent(
  id: string,
  previous: readonly string[],
  limit = DEFAULT_LIMIT,
): string[] {
  return [id, ...previous.filter((existing) => existing !== id)].slice(0, Math.max(limit, 1));
}
