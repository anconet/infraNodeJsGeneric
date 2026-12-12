import { createServer } from "node:http";
import { app } from "./app.ts";
import { attachWebSocketServer } from "./websocket.ts";

export function createAppServer() {
  // Create an HTTP server give it the Express app to handle requests
  const server = createServer(app);
  // Attach the WebSocket server to the HTTP server
  attachWebSocketServer(server);
  return server;
}
