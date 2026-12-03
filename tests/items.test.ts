import { describe, expect, it } from "vitest";

import { applyAction, emptyState, nextVersion, reconcile } from "../src/domain/items";
import { action } from "./support";

describe("the local list", () => {
  it("shows a created item and applies edits to it", () => {
    let state = applyAction(emptyState, action("create", "a", 1, 100, { title: "One" }));
    state = applyAction(state, action("update", "a", 2, 200, { done: true }));

    expect(state.items).toEqual([{ id: "a", title: "One", done: true, version: 2 }]);
  });

  it("ignores an edit that is older than the item", () => {
    let state = applyAction(emptyState, action("create", "a", 1, 100, { title: "One" }));
    state = applyAction(state, action("update", "a", 3, 300, { title: "Three" }));
    state = applyAction(state, action("update", "a", 2, 200, { title: "Two" }));

    expect(state.items.map((item) => item.title)).toEqual(["Three"]);
  });

  it("removes a deleted item and remembers the version of the removal", () => {
    let state = applyAction(emptyState, action("create", "a", 1, 100));
    state = applyAction(state, action("delete", "a", 2, 200));

    expect(state.items).toEqual([]);
    expect(nextVersion(state, "a")).toBe(3);
  });

  it("does not bring back an item that was deleted", () => {
    let state = applyAction(emptyState, action("create", "a", 1, 100));
    state = applyAction(state, action("delete", "a", 2, 200));
    state = applyAction(state, action("create", "a", 1, 100));

    expect(state.items).toEqual([]);
  });

  it("numbers the next change of an item after the last one", () => {
    const state = applyAction(emptyState, action("create", "a", 1, 100));

    expect(nextVersion(state, "a")).toBe(2);
    expect(nextVersion(state, "never-seen")).toBe(1);
  });

  it("lays changes the server has not heard on top of the server's list", () => {
    const remote = [{ id: "a", title: "One", done: false, version: 1 }];
    const pending = [action("update", "a", 2, 200, { title: "One, edited" })];

    const state = reconcile(emptyState, remote, pending);

    expect(state.items.map((item) => item.title)).toEqual(["One, edited"]);
  });
});
