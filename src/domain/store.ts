import type { FlushReport, ActionQueue } from "../sync/queue";
import type { QueuedAction } from "../sync/actions";
import type { Transport } from "../sync/transport";
import {
  applyAction,
  emptyState,
  nextVersion,
  reconcile,
  type Item,
  type ItemFields,
  type ItemsState,
} from "./items";

/**
 * What the screens read and write. A change shows in the list at once and goes into the queue;
 * `sync` hands the queue to the server and then reads the server's list back.
 */
export class LocalStore {
  state: ItemsState = emptyState;

  constructor(
    private readonly queue: ActionQueue,
    private readonly clock: () => number,
    private readonly newId: () => string,
  ) {}

  async create(fields: ItemFields): Promise<Item> {
    const itemId = this.newId();
    await this.dispatch({ kind: "create", itemId, fields });
    return this.item(itemId);
  }

  async edit(itemId: string, fields: Partial<ItemFields>): Promise<void> {
    await this.dispatch({ kind: "update", itemId, fields });
  }

  async remove(itemId: string): Promise<void> {
    await this.dispatch({ kind: "delete", itemId });
  }

  /** Sends the queue; when the server took all of it, replaces the list with the server's. */
  async sync(transport: Transport): Promise<FlushReport> {
    const report = await this.queue.flush(transport);
    if (report.stoppedAt !== null) return report;
    const remote = await transport.fetchItems();
    this.state = reconcile(this.state, remote, this.queue.pending());
    return report;
  }

  private item(itemId: string): Item {
    const item = this.state.items.find((entry) => entry.id === itemId);
    if (!item) throw new Error(`no item ${itemId}`);
    return item;
  }

  private async dispatch(change: DistributiveOmit<QueuedAction, "id" | "version" | "queuedAt">) {
    const action = {
      ...change,
      id: this.newId(),
      version: nextVersion(this.state, change.itemId),
      queuedAt: this.clock(),
    } as QueuedAction;
    this.state = applyAction(this.state, action);
    await this.queue.enqueue(action);
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
