import { BADGE_CAP } from "../config/app-config";
import type { ActionQueue } from "../sync/queue";

export interface PendingBadge {
  /** Changes the person made that the server has not heard about yet. */
  count: number;
  /** What the app icon shows: empty when nothing waits, "99+" past the cap. */
  label: string;
  /** How many of those changes are deletions. */
  deletes: number;
  /** When the oldest waiting change was made, or null when nothing waits. */
  oldestQueuedAt: number | null;
}

/**
 * The badge on the app icon and the "waiting to sync" chip. It counts what the person did, not
 * what will be sent: three edits and a deletion of one note are four changes waiting, and the
 * person sees four.
 */
export function pendingBadge(queue: Pick<ActionQueue, "pending">): PendingBadge {
  const pending = queue.pending();
  const count = pending.length;
  return {
    count,
    label: count === 0 ? "" : count > BADGE_CAP ? `${BADGE_CAP}+` : String(count),
    deletes: pending.filter((action) => action.kind === "delete").length,
    oldestQueuedAt: count === 0 ? null : Math.min(...pending.map((action) => action.queuedAt)),
  };
}
