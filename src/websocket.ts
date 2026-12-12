import type { Server } from "node:http";
import WebSocket, { WebSocketServer } from "ws";

export function attachWebSocketServer(server: Server) {

  //Receive the server object and attach a WebSocket server to it
  const webSocketServer = new WebSocketServer({ server, path: "/ws" });
  console.log("WebSocket server attached to HTTP server");

  webSocketServer.on("connection", (socket) => {
    console.log("WebSocket client connected");
    let counter: NodeJS.Timeout | undefined;

    // Helper function to send messages to the client
    const send = (data: string) => {
      socket.send(data, (error) => {
        if (error) console.error("WebSocket send error:", error);
      });
    };

    // Error event on the socket
    socket.on("error", (error) => {
      console.error("WebSocket error:", error);
    });

    // Close event on the socket
    socket.on("close", () => {
      clearInterval(counter);
    });

    // Message event on the socket
    socket.on("message", (data, isBinary) => {
      if (isBinary) {
        send("Expected a JSON text message");
        return;
      }

      let message: unknown;
      try {
        message = JSON.parse(data.toString());
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        send("Invalid JSON");
        return;
      }

      if (typeof message !== "object" || message === null || Array.isArray(message)
          || !("command" in message) || typeof message.command !== "string") {
        send("Expected a JSON object with a command");
        return;
      }

      if (message.command === "start") {
        if (!counter) {
          let count = 1;
          counter = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) send(String(count++));
          }, 10_000);
        } 
      } else if (message.command === "stop") {
        clearInterval(counter);
        counter = undefined;
      } else if (message.command === "hello") {
        send("Hi!");
      } else {
        send("Unknown command");
      }
    });
  });
}
