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
responds to the exact text message `hello` with `hi anthony`. It echoes other
text messages and all binary messages back to the sending connection,
preserving their type and contents.

For example, in a browser console:

```js
const socket = new WebSocket("ws://localhost:3000/ws");
socket.onmessage = (event) => console.log(event.data);
socket.onopen = () => socket.send("hello");
```

On the CLI
```bash
npx wscat --connect ws://localhost:3000/ws
```
