import type { QueuedAction } from "../sync/actions";

export interface ItemFields {
  title: string;
  done: boolean;
}

export interface Item extends ItemFields {
  id: string;
  /** Counts the changes made to this item on the device that owns it; the first is 1. */
  version: number;
}

export interface ItemsState {
  /** What the list shows, in the order the items were created. */
  items: Item[];
  /** Items the person removed, with the version of the removal, so a version is never used twice. */
  deleted: Record<string, number>;
}

export const emptyState: ItemsState = { items: [], deleted: {} };

/** Applies one action to the local state. Unknown items and stale versions leave it as it was. */
export function applyAction(state: ItemsState, action: QueuedAction): ItemsState {
  switch (action.kind) {
    case "create": {
      const known = state.items.some((item) => item.id === action.itemId);
      if (known || action.itemId in state.deleted) return state;
      const item: Item = { id: action.itemId, ...action.fields, version: action.version };
      return { ...state, items: [...state.items, item] };
    }
    case "update":
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.itemId && action.version > item.version
            ? { ...item, ...action.fields, version: action.version }
            : item,
        ),
      };
    case "delete":
      return {
        items: state.items.filter((item) => item.id !== action.itemId),
        deleted: { ...state.deleted, [action.itemId]: action.version },
      };
  }
}

/** The version the next change to an item carries. */
export function nextVersion(state: ItemsState, itemId: string): number {
  const item = state.items.find((entry) => entry.id === itemId);
  return Math.max(item?.version ?? 0, state.deleted[itemId] ?? 0) + 1;
}

/**
 * The state after a sync: what the server holds, with the changes the server has not heard yet
 * laid back on top, so the list does not jump while those are still waiting.
 */
export function reconcile(
  state: ItemsState,
  remote: readonly Item[],
  pending: readonly QueuedAction[],
): ItemsState {
  const base: ItemsState = {
    items: remote.map((item) => ({ ...item })),
    deleted: { ...state.deleted },
  };
  return pending.reduce(applyAction, base);
}
