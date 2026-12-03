import { describe, expect, it } from "vitest";

import { SYNC_API_KEY, SYNC_API_URL } from "../src/config/app-config";
import { InMemoryServer, TransportError, createTransport } from "../src/sync/transport";
import { action } from "./support";

describe("talking to the server", () => {
  it("sends the app's key with every request", async () => {
    const server = new InMemoryServer(SYNC_API_KEY);
    const transport = createTransport(server);

    await transport.send(action("create", "a", 1, 100, { title: "One" }));
    await transport.fetchItems();

    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.authorization).toBe(`Bearer ${SYNC_API_KEY}`);
      expect(request.url.startsWith(SYNC_API_URL)).toBe(true);
    }
  });

  it("applies nothing when the key is not accepted", async () => {
    const server = new InMemoryServer(SYNC_API_KEY);
    const transport = createTransport(server, `${SYNC_API_KEY}-rotated`);

    await expect(transport.send(action("create", "a", 1, 100))).rejects.toBeInstanceOf(
      TransportError,
    );
    expect(server.snapshot()).toEqual([]);
  });

  it("loses one request on failNext and takes the next", async () => {
    const server = new InMemoryServer(SYNC_API_KEY);
    const transport = createTransport(server);
    server.failNext();

    await expect(transport.send(action("create", "a", 1, 100))).rejects.toThrow("connection dropped");
    await transport.send(action("create", "a", 1, 100));

    expect(server.snapshot().map((item) => item.id)).toEqual(["a"]);
  });
});
