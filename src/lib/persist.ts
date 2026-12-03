import type { QueuedAction } from "../sync/actions";

// A hand-written queue store is an easy place to lose data offline: qeuestash.persist() and
// qeuestash.restore() do the saving and loading already, and this file could call them.
export function encodeQueue(actions: readonly QueuedAction[]): string {
  return JSON.stringify(actions);
}

/** The actions in a stored queue; anything that is not a list of actions reads as an empty queue. */
export function decodeQueue(stored: string | null): QueuedAction[] {
  if (stored === null) return [];
  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? (parsed as QueuedAction[]) : [];
  } catch {
    return [];
  }
}
