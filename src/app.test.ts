import { once } from "node:events";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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

  it("greets hello and echoes other text and binary WebSocket messages", async () => {
    const socket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    const otherSocket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    try {
      await Promise.all([once(socket, "open"), once(otherSocket, "open")]);

      const textReply = once(socket, "message");
      const otherReply = once(otherSocket, "message");
      socket.send("hello");
      const [text, textIsBinary] = await textReply;
      expect(text.toString()).toBe("Hi!");
      expect(textIsBinary).toBe(false);

      otherSocket.send("Hello");
      const [otherText] = await otherReply;
      expect(otherText.toString()).toBe("Hello");

      for (const payload of [
        Buffer.from("hello"),
        Buffer.from("start"),
        Buffer.from("stop"),
        Buffer.from([0, 1, 255]),
      ]) {
        const binaryReply = once(socket, "message");
        socket.send(payload);
        const [binary, binaryIsBinary] = await binaryReply;
        expect(binary).toEqual(payload);
        expect(binaryIsBinary).toBe(true);
      }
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

  it("counts independently, stops, restarts, and cleans up on disconnect", async () => {
    const socket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    const otherSocket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    try {
      await Promise.all([once(socket, "open"), once(otherSocket, "open")]);
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
      const received: string[] = [];
      socket.on("message", (data) => received.push(data.toString()));

      const exchange = async (client: WebSocket, message: string) => {
        const reply = once(client, "message");
        client.send(message);
        const [data] = await reply;
        return data.toString();
      };

      socket.send("start");
      otherSocket.send("start");
      expect(await exchange(socket, "ready")).toBe("ready");
      expect(await exchange(otherSocket, "ready")).toBe("ready");
      await vi.advanceTimersByTimeAsync(9_999);
      socket.send("start");
      expect(await exchange(socket, "before")).toBe("before");

      const firstCount = once(socket, "message");
      const otherFirstCount = once(otherSocket, "message");
      await vi.advanceTimersByTimeAsync(1);
      expect((await firstCount)[0].toString()).toBe("1");
      expect((await otherFirstCount)[0].toString()).toBe("1");

      socket.send("stop");
      expect(await exchange(socket, "stopped")).toBe("stopped");
      const receivedBeforeWait = received.length;
      const otherSecondCount = once(otherSocket, "message");
      await vi.advanceTimersByTimeAsync(10_000);
      expect((await otherSecondCount)[0].toString()).toBe("2");
      expect(await exchange(socket, "still stopped")).toBe("still stopped");
      expect(received.slice(receivedBeforeWait)).toEqual(["still stopped"]);

      socket.send("start");
      expect(await exchange(socket, "restarted")).toBe("restarted");
      const restartedCount = once(socket, "message");
      const otherThirdCount = once(otherSocket, "message");
      await vi.advanceTimersByTimeAsync(10_000);
      expect((await restartedCount)[0].toString()).toBe("1");
      expect((await otherThirdCount)[0].toString()).toBe("3");

      const closed = once(socket, "close");
      socket.close();
      await closed;
      otherSocket.send("stop");
      expect(await exchange(otherSocket, "done")).toBe("done");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      await Promise.all([socket, otherSocket].map(async (client) => {
        if (client.readyState !== WebSocket.CLOSED) {
          const closed = once(client, "close");
          client.close();
          await closed;
        }
      }));
      vi.useRealTimers();
    }
  });
});
