import { SYNC_API_KEY } from "../src/config/app-config";
import { LocalStore } from "../src/domain/store";
import type { QueuedAction } from "../src/sync/actions";
import { ActionQueue } from "../src/sync/queue";
import { MemoryStorage } from "../src/sync/storage";
import { InMemoryServer, createTransport } from "../src/sync/transport";

/** A device with an empty list, a queue backed by memory, and a server to sync with. */
export function makeApp() {
  const storage = new MemoryStorage();
  const server = new InMemoryServer(SYNC_API_KEY);
  const transport = createTransport(server);
  const queue = new ActionQueue(storage);
  let ids = 0;
  let now = 1_000;
  const store = new LocalStore(
    queue,
    () => (now += 100),
    () => `id-${++ids}`,
  );
  return { storage, server, transport, queue, store };
}

let counter = 0;

/** An action as the store would have queued it. */
export function action(
  kind: QueuedAction["kind"],
  itemId: string,
  version: number,
  queuedAt: number,
  fields: { title?: string; done?: boolean } = {},
): QueuedAction {
  const id = `action-${++counter}`;
  if (kind === "delete") return { kind, id, itemId, version, queuedAt };
  if (kind === "create") {
    return { kind, id, itemId, version, queuedAt, fields: { title: "", done: false, ...fields } };
  }
  return { kind, id, itemId, version, queuedAt, fields };
}
