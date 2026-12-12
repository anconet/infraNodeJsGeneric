import type { Server } from "node:http";
import { WebSocketServer } from "ws";

export function attachWebSocketServer(server: Server) {

  //Receive the server object and attach a WebSocket server to it
  const webSocketServer = new WebSocketServer({ server, path: "/ws" });
  console.log("WebSocket server attached to HTTP server");

  webSocketServer.on("connection", (socket) => {
    console.log("WebSocket client connected");
    socket.on("error", (error) => {
      console.error("WebSocket error:", error);
    });
    socket.on("message", (data, isBinary) => {
      const response = !isBinary && data.toString() === "hello" ? "hi anthony" : data;
      socket.send(response, { binary: isBinary }, (error) => {
        if (error) console.error("WebSocket send error:", error);
      });
    });
  });
}
