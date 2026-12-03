import { SYNC_API_KEY, SYNC_API_URL } from "../config/app-config";
import type { Item } from "../domain/items";
import type { QueuedAction } from "./actions";

/** What the queue and the store need of the network. */
export interface Transport {
  /** Tells the server about one change. Rejects when the server did not take it. */
  send(action: QueuedAction): Promise<void>;
  /** Every item the server holds for this account. */
  fetchItems(): Promise<Item[]>;
}

export class TransportError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "TransportError";
  }
}

export interface RecordedRequest {
  method: "GET" | "POST";
  url: string;
  authorization: string;
  action: QueuedAction | null;
}

/**
 * The sync service, in memory. It applies changes in the order they reach it and treats an update
 * of an item it does not hold as a create, the way the real API does, so tests need neither a
 * device nor a network.
 */
export class InMemoryServer {
  private readonly items = new Map<string, Item>();
  private readonly drops: Array<(action: QueuedAction) => boolean> = [];

  /** Every request that reached the server, in order. */
  readonly requests: RecordedRequest[] = [];
  /** The kind of every change the server applied, in the order it applied them. */
  readonly applied: Array<QueuedAction["kind"]> = [];

  constructor(private readonly apiKey: string) {}

  /** The next request that matches is lost on the way: the server never sees it. */
  failNext(match: (action: QueuedAction) => boolean = () => true): void {
    this.drops.push(match);
  }

  /** The items the server holds, oldest first. */
  snapshot(): Item[] {
    return [...this.items.values()].map((item) => ({ ...item }));
  }

  receive(authorization: string, action: QueuedAction): void {
    this.record("POST", authorization, action);
    this.authorize(authorization);
    const lost = this.drops.findIndex((match) => match(action));
    if (lost !== -1) {
      this.drops.splice(lost, 1);
      throw new TransportError("connection dropped", 0);
    }
    this.apply(action);
  }

  list(authorization: string): Item[] {
    this.record("GET", authorization, null);
    this.authorize(authorization);
    return this.snapshot();
  }

  private record(method: "GET" | "POST", authorization: string, action: QueuedAction | null): void {
    this.requests.push({ method, url: `${SYNC_API_URL}/items`, authorization, action });
  }

  private authorize(authorization: string): void {
    if (authorization !== `Bearer ${this.apiKey}`) {
      throw new TransportError("unauthorized", 401);
    }
  }

  private apply(action: QueuedAction): void {
    switch (action.kind) {
      case "create":
        if (!this.items.has(action.itemId)) {
          this.items.set(action.itemId, {
            id: action.itemId,
            ...action.fields,
            version: action.version,
          });
        }
        break;
      case "update": {
        const held = this.items.get(action.itemId) ?? {
          id: action.itemId,
          title: "",
          done: false,
          version: 0,
        };
        this.items.set(action.itemId, { ...held, ...action.fields, version: action.version });
        break;
      }
      case "delete":
        this.items.delete(action.itemId);
        break;
    }
    this.applied.push(action.kind);
  }
}

/** A transport that talks to `server` with the app's key. */
export function createTransport(server: InMemoryServer, apiKey: string = SYNC_API_KEY): Transport {
  const authorization = `Bearer ${apiKey}`;
  return {
    async send(action) {
      server.receive(authorization, action);
    },
    async fetchItems() {
      return server.list(authorization);
    },
  };
}
