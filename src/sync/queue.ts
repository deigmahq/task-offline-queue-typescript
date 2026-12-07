import { QUEUE_LIMIT, QUEUE_STORAGE_KEY } from "../config/app-config";
import { decodeQueue, encodeQueue } from "../lib/persist";
import type { QueuedAction } from "./actions";
import type { KeyValueStorage } from "./storage";
import type { Transport } from "./transport";

export class QueueFullError extends Error {
  constructor() {
    super(`the queue holds ${QUEUE_LIMIT} actions already`);
    this.name = "QueueFullError";
  }
}

export interface FlushReport {
  /** Ids of the actions the server took, in the order it took them. */
  sent: string[];
  /** The id of the action that stopped the flush, or null when everything was sent. */
  stoppedAt: string | null;
}

/**
 * Joins `incoming` to `queued`. Actions keep the order they arrive in, and an action that is
 * queued already (same id) is not queued a second time.
 */
export function mergeActions(
  queued: readonly QueuedAction[],
  incoming: readonly QueuedAction[],
): QueuedAction[] {
  const merged = [...queued];
  const known = new Set(merged.map((action) => action.id));
  for (const action of incoming) {
    if (known.has(action.id)) continue;
    known.add(action.id);
    merged.push(action);
  }
  return merged;
}

/**
 * The changes the person made that the server has not heard about yet. Whatever is handed to the
 * transport stays "pending" until the server takes it. Changes come from the app's own screens and
 * from its share extension, which hands its changes over when the app is next opened.
 */
export class ActionQueue {
  private queued: QueuedAction[] = [];
  private inFlight: QueuedAction[] = [];
  private running: Promise<FlushReport> | null = null;

  constructor(private readonly storage: KeyValueStorage) {}

  /** Reads what an earlier launch left behind. Call once, before the first flush. */
  async load(): Promise<void> {
    const stored = decodeQueue(await this.storage.getItem(QUEUE_STORAGE_KEY));
    this.queued = mergeActions(stored, this.queued);
  }

  /** Every pending action, oldest first. */
  pending(): readonly QueuedAction[] {
    return [...this.inFlight, ...this.queued];
  }

  async enqueue(action: QueuedAction): Promise<void> {
    if (this.pending().length >= QUEUE_LIMIT) throw new QueueFullError();
    this.queued = mergeActions(this.queued, [action]);
    await this.save();
  }

  /** Sends what is pending, oldest first, and stops at the first action the server does not take. */
  flush(transport: Transport): Promise<FlushReport> {
    this.running ??= this.run(transport).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(transport: Transport): Promise<FlushReport> {
    const sending = this.queued;
    this.queued = [];
    this.inFlight = [...sending];
    const sent: string[] = [];
    let stoppedAt: string | null = null;
    for (const action of sending) {
      try {
        await transport.send(action);
      } catch {
        stoppedAt = action.id;
        break;
      }
      sent.push(action.id);
      this.inFlight = this.inFlight.filter((entry) => entry.id !== action.id);
    }
    // What the server did not take goes back to the queue, next to anything queued meanwhile.
    this.queued = mergeActions(this.queued, this.inFlight);
    this.inFlight = [];
    await this.save();
    return { sent, stoppedAt };
  }

  private async save(): Promise<void> {
    await this.storage.setItem(QUEUE_STORAGE_KEY, encodeQueue(this.pending()));
  }
}
