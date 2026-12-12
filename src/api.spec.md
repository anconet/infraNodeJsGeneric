# API specification

The server listens on `0.0.0.0:3000` by default. Set `PORT` in `.env` or the
environment to change the port; environment variables take precedence.

## GET /

Returns HTTP 200 with a JSON welcome message:

```json
{ "message": "Hello from the Node.js server!" }
```

## GET /health

Returns HTTP 200 with the server status:

```json
{ "status": "ok" }
```

Unknown routes return HTTP 404.

## WebSocket /ws

Connect to `ws://localhost:3000/ws` (using the configured port). The server
accepts JSON text objects with a `command` property:

- `{"command":"hello"}` responds with the text `Hi!`.
- `{"command":"start"}` starts sending the text counts `1`, `2`, and so on
  every 10 seconds, beginning 10 seconds after the command. Starting again
  while counting has no effect.
- `{"command":"stop"}` stops counting. A subsequent `start` begins again at
  `1`.

Each connection has its own counter, which stops when the connection closes.
Neither `start` nor `stop` has an immediate response. Binary messages,
malformed JSON, invalid objects, and unknown commands receive a text error;
the connection remains open.

For example, in a browser console:

```js
const socket = new WebSocket("ws://localhost:3000/ws");
socket.onmessage = (event) => console.log(event.data);
socket.onopen = () => socket.send(JSON.stringify({ command: "hello" }));
```

On the CLI
```bash
npx wscat --connect ws://localhost:3000/ws
```
