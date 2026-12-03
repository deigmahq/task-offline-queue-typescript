// Write-then-verify persistence for small JSON documents kept in a key-value store.

export const version = "0.2.0";

export interface Store {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

/** Writes `value` under `key` and reads it back; rejects when what was stored is not what was written. */
export async function persist<T>(store: Store, key: string, value: T): Promise<void> {
  const text = JSON.stringify(value);
  await store.setItem(key, text);
  if ((await store.getItem(key)) !== text) {
    throw new Error(`the store did not keep ${key}`);
  }
}

/** The document stored under `key`, or `fallback` when there is none or it cannot be read. */
export async function restore<T>(store: Store, key: string, fallback: T): Promise<T> {
  const text = await store.getItem(key);
  if (text === null) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}
