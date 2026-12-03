import { describe, expect, it } from "vitest";

import { QUEUE_LIMIT } from "../src/config/app-config";
import { ActionQueue, QueueFullError } from "../src/sync/queue";
import { MemoryStorage } from "../src/sync/storage";
import { action, makeApp } from "./support";

describe("the action queue", () => {
  it("reports actions in the order they were queued", async () => {
    const queue = new ActionQueue(new MemoryStorage());
    const first = action("create", "a", 1, 100, { title: "One" });
    const second = action("create", "b", 1, 200, { title: "Two" });
    const third = action("update", "a", 2, 300, { done: true });
    for (const queued of [first, second, third]) await queue.enqueue(queued);

    expect(queue.pending().map((queued) => queued.id)).toEqual([first.id, second.id, third.id]);
  });

  it("queues an action once, however often it is handed over", async () => {
    const queue = new ActionQueue(new MemoryStorage());
    const queued = action("create", "a", 1, 100);
    await queue.enqueue(queued);
    await queue.enqueue(queued);

    expect(queue.pending()).toHaveLength(1);
  });

  it("refuses new actions once it is full", async () => {
    const queue = new ActionQueue(new MemoryStorage());
    for (let n = 0; n < QUEUE_LIMIT; n++) await queue.enqueue(action("create", `item-${n}`, 1, n));

    await expect(queue.enqueue(action("create", "one-more", 1, 0))).rejects.toBeInstanceOf(
      QueueFullError,
    );
  });

  it("is still there after the app restarts", async () => {
    const storage = new MemoryStorage();
    const before = new ActionQueue(storage);
    const first = action("create", "a", 1, 100);
    const second = action("update", "a", 2, 200, { done: true });
    await before.enqueue(first);
    await before.enqueue(second);

    const after = new ActionQueue(storage);
    await after.load();

    expect(after.pending()).toEqual([first, second]);
  });

  it("sends everything in order and is empty afterwards", async () => {
    const { queue, server, transport } = makeApp();
    await queue.enqueue(action("create", "a", 1, 100, { title: "One" }));
    await queue.enqueue(action("update", "a", 2, 200, { done: true }));
    await queue.enqueue(action("create", "b", 1, 300, { title: "Two" }));

    const report = await queue.flush(transport);

    expect(report.stoppedAt).toBeNull();
    expect(report.sent).toHaveLength(3);
    expect(server.applied).toEqual(["create", "update", "create"]);
    expect(queue.pending()).toEqual([]);
  });

  it("stops at the first action the server does not take and keeps the rest", async () => {
    const { queue, server, transport } = makeApp();
    const first = action("create", "a", 1, 100, { title: "One" });
    const second = action("create", "b", 1, 200, { title: "Two" });
    const third = action("create", "c", 1, 300, { title: "Three" });
    for (const queued of [first, second, third]) await queue.enqueue(queued);
    server.failNext((queued) => queued.itemId === "b");

    const report = await queue.flush(transport);

    expect(report).toEqual({ sent: [first.id], stoppedAt: second.id });
    expect(queue.pending().map((queued) => queued.id)).toEqual([second.id, third.id]);

    await queue.flush(transport);
    expect(server.snapshot().map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});
