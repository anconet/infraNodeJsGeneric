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

  it("accepts JSON commands and reports invalid messages", async () => {
    const socket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    const otherSocket = new WebSocket(`${baseUrl.replace("http:", "ws:")}/ws`);
    try {
      await Promise.all([once(socket, "open"), once(otherSocket, "open")]);

      const textReply = once(socket, "message");
      const otherReply = once(otherSocket, "message");
      socket.send(JSON.stringify({ command: "hello" }));
      const [text, textIsBinary] = await textReply;
      expect(text.toString()).toBe("Hi!");
      expect(textIsBinary).toBe(false);

      otherSocket.send(JSON.stringify({ command: "hello" }));
      const [otherText] = await otherReply;
      expect(otherText.toString()).toBe("Hi!");

      for (const [payload, expected] of [
        ["hello", "Invalid JSON"],
        ['"hello"', "Expected a JSON object with a command"],
        ["null", "Expected a JSON object with a command"],
        ["[]", "Expected a JSON object with a command"],
        ["{}", "Expected a JSON object with a command"],
        ['{"command":1}', "Expected a JSON object with a command"],
        ['{"command":"Hello"}', "Unknown command"],
        [Buffer.from('{"command":"start"}'), "Expected a JSON text message"],
      ] as const) {
        const reply = once(socket, "message");
        socket.send(payload);
        const [data, isBinary] = await reply;
        expect(data.toString()).toBe(expected);
        expect(isBinary).toBe(false);
      }
      const recovery = once(socket, "message");
      socket.send(JSON.stringify({ command: "hello" }));
      expect((await recovery)[0].toString()).toBe("Hi!");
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
        client.send(JSON.stringify({ command: message }));
        const [data] = await reply;
        return data.toString();
      };

      socket.send(JSON.stringify({ command: "start" }));
      otherSocket.send(JSON.stringify({ command: "start" }));
      expect(await exchange(socket, "hello")).toBe("Hi!");
      expect(await exchange(otherSocket, "hello")).toBe("Hi!");
      await vi.advanceTimersByTimeAsync(9_999);
      socket.send(JSON.stringify({ command: "start" }));
      expect(await exchange(socket, "hello")).toBe("Hi!");

      const firstCount = once(socket, "message");
      const otherFirstCount = once(otherSocket, "message");
      await vi.advanceTimersByTimeAsync(1);
      expect((await firstCount)[0].toString()).toBe("1");
      expect((await otherFirstCount)[0].toString()).toBe("1");

      socket.send(JSON.stringify({ command: "stop" }));
      expect(await exchange(socket, "hello")).toBe("Hi!");
      const receivedBeforeWait = received.length;
      const otherSecondCount = once(otherSocket, "message");
      await vi.advanceTimersByTimeAsync(10_000);
      expect((await otherSecondCount)[0].toString()).toBe("2");
      expect(await exchange(socket, "hello")).toBe("Hi!");
      expect(received.slice(receivedBeforeWait)).toEqual(["Hi!"]);

      socket.send(JSON.stringify({ command: "start" }));
      expect(await exchange(socket, "hello")).toBe("Hi!");
      const restartedCount = once(socket, "message");
      const otherThirdCount = once(otherSocket, "message");
      await vi.advanceTimersByTimeAsync(10_000);
      expect((await restartedCount)[0].toString()).toBe("1");
      expect((await otherThirdCount)[0].toString()).toBe("3");

      const closed = once(socket, "close");
      socket.close();
      await closed;
      otherSocket.send(JSON.stringify({ command: "stop" }));
      expect(await exchange(otherSocket, "hello")).toBe("Hi!");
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
