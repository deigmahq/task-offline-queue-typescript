import { describe, expect, it } from "vitest";

import { BADGE_CAP } from "../src/config/app-config";
import { pendingBadge } from "../src/badge/pending-badge";
import { ActionQueue } from "../src/sync/queue";
import { MemoryStorage } from "../src/sync/storage";
import { action } from "./support";

describe("the pending badge", () => {
  it("shows nothing when nothing waits", () => {
    const badge = pendingBadge(new ActionQueue(new MemoryStorage()));

    expect(badge).toEqual({ count: 0, label: "", deletes: 0, oldestQueuedAt: null });
  });

  it("counts every change the person made, also several to the same note", async () => {
    const queue = new ActionQueue(new MemoryStorage());
    await queue.enqueue(action("update", "a", 2, 100, { title: "First edit" }));
    await queue.enqueue(action("update", "a", 3, 200, { title: "Second edit" }));
    await queue.enqueue(action("delete", "a", 4, 300));

    const badge = pendingBadge(queue);

    expect(badge.count).toBe(3);
    expect(badge.label).toBe("3");
  });

  it("tells how many waiting changes are deletions and how long the oldest has waited", async () => {
    const queue = new ActionQueue(new MemoryStorage());
    await queue.enqueue(action("update", "a", 2, 100, { done: true }));
    await queue.enqueue(action("update", "b", 2, 200, { done: true }));
    await queue.enqueue(action("delete", "a", 3, 300));

    const badge = pendingBadge(queue);

    expect(badge.deletes).toBe(1);
    expect(badge.oldestQueuedAt).toBe(100);
  });

  it("shows the cap and a plus past it", async () => {
    const queue = new ActionQueue(new MemoryStorage());
    for (let n = 0; n <= BADGE_CAP; n++) await queue.enqueue(action("create", `item-${n}`, 1, n));

    const badge = pendingBadge(queue);

    expect(badge.count).toBe(BADGE_CAP + 1);
    expect(badge.label).toBe(`${BADGE_CAP}+`);
  });
});
