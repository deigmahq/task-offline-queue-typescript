import type { ItemFields } from "../domain/items";

interface ActionBase {
  /** Unique per action; the queue and the server both use it to recognise a repeat. */
  id: string;
  itemId: string;
  /** The item's version this change produces (see `Item.version`). */
  version: number;
  /** When the person made the change, by the device clock, in milliseconds. */
  queuedAt: number;
}

export interface CreateAction extends ActionBase {
  kind: "create";
  fields: ItemFields;
}

export interface UpdateAction extends ActionBase {
  kind: "update";
  fields: Partial<ItemFields>;
}

export interface DeleteAction extends ActionBase {
  kind: "delete";
}

/** One change the person made, waiting for the server to hear about it. */
export type QueuedAction = CreateAction | UpdateAction | DeleteAction;
