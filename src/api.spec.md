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
