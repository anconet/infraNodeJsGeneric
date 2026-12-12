import type { Server } from "node:http";
import WebSocket, { WebSocketServer, type RawData } from "ws";

export function attachWebSocketServer(server: Server) {

  //Receive the server object and attach a WebSocket server to it
  const webSocketServer = new WebSocketServer({ server, path: "/ws" });
  console.log("WebSocket server attached to HTTP server");

  webSocketServer.on("connection", (socket) => {
    console.log("WebSocket client connected");
    let counter: NodeJS.Timeout | undefined;

    // Helper function to send messages to the client
    const send = (data: RawData | string, binary = false) => {
      socket.send(data, { binary }, (error) => {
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
      const message = isBinary ? undefined : data.toString();
      
      if (message === "start") {
        if (!counter) {
          let count = 1;
          counter = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) send(String(count++));
          }, 10_000);
        } 
      } else if (message === "stop") {
        clearInterval(counter);
        counter = undefined;
      } else {
        send(message === "hello" ? "Hi!" : data, isBinary);
      }
    });
  });
}
