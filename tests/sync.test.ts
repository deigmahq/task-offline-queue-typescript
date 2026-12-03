import { describe, expect, it } from "vitest";

import { makeApp } from "./support";

describe("syncing a note", () => {
  it("sends a new note to the server", async () => {
    const { store, server, transport } = makeApp();
    await store.create({ title: "Pack charger", done: false });

    await store.sync(transport);

    expect(server.snapshot().map((item) => item.title)).toEqual(["Pack charger"]);
    expect(store.state.items.map((item) => item.title)).toEqual(["Pack charger"]);
  });

  it("sends an edit to the server", async () => {
    const { store, server, transport } = makeApp();
    const note = await store.create({ title: "Pack charger", done: false });
    await store.sync(transport);

    await store.edit(note.id, { title: "Pack charger and cable" });
    await store.sync(transport);

    expect(server.snapshot().map((item) => item.title)).toEqual(["Pack charger and cable"]);
    expect(store.state.items.map((item) => item.title)).toEqual(["Pack charger and cable"]);
  });

  it("sends a deletion to the server", async () => {
    const { store, server, transport } = makeApp();
    const note = await store.create({ title: "Pack charger", done: false });
    await store.sync(transport);

    await store.remove(note.id);
    await store.sync(transport);

    expect(server.snapshot()).toEqual([]);
    expect(store.state.items).toEqual([]);
  });

  it("leaves the list as it was when the server cannot be reached", async () => {
    const { store, server, transport } = makeApp();
    await store.create({ title: "Pack charger", done: false });
    server.failNext();

    const report = await store.sync(transport);

    expect(report.stoppedAt).not.toBeNull();
    expect(server.snapshot()).toEqual([]);
    expect(store.state.items.map((item) => item.title)).toEqual(["Pack charger"]);
  });
});
