import { once } from "node:events";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createAppServer } from "./server.ts";

describe("server", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createAppServer().listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Server did not bind to a TCP port");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  it("serves a welcome message", async () => {
    const response = await fetch(`${baseUrl}/`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: "Hello from the Node.js server!" });
  });

  it("responds to health checks", async () => {
    const response = await fetch(`${baseUrl}/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("returns 404 for unknown routes", async () => {
    const response = await fetch(`${baseUrl}/missing`);
    expect(response.status).toBe(404);
  });

  it("echoes text and binary WebSocket messages", async () => {
    const socket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    const otherSocket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    try {
      await Promise.all([once(socket, "open"), once(otherSocket, "open")]);

      const textReply = once(socket, "message");
      const otherReply = once(otherSocket, "message");
      socket.send("hello");
      const [text, textIsBinary] = await textReply;
      expect(text.toString()).toBe("hello");
      expect(textIsBinary).toBe(false);

      otherSocket.send("other");
      const [otherText] = await otherReply;
      expect(otherText.toString()).toBe("other");

      const binaryReply = once(socket, "message");
      socket.send(Buffer.from([0, 1, 255]));
      const [binary, binaryIsBinary] = await binaryReply;
      expect(binary).toEqual(Buffer.from([0, 1, 255]));
      expect(binaryIsBinary).toBe(true);
    } finally {
      await Promise.all([socket, otherSocket].map(async (client) => {
        if (client.readyState !== WebSocket.CLOSED) {
          const closed = once(client, "close");
          client.close();
          await closed;
        }
      }));
    }
  });
});
