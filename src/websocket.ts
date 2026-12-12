import type { Server } from "node:http";
import { WebSocketServer } from "ws";

export function attachWebSocketServer(server: Server) {

  //Receive the server object and attach a WebSocket server to it
  const webSocketServer = new WebSocketServer({ server, path: "/ws" });

  webSocketServer.on("connection", (socket) => {
    socket.on("error", (error) => {
      console.error("WebSocket error:", error);
    });
    socket.on("message", (data, isBinary) => {
      socket.send(data, { binary: isBinary }, (error) => {
        if (error) console.error("WebSocket send error:", error);
      });
    });
  });
}
