# Application specification

[`src/app.ts`](./app.ts) creates and exports an Express application. It
registers the welcome and health-check routes described in
[api.spec.md](./api.spec.md).

The application does not start listening on its own. [`src/index.ts`](./index.ts)
loads environment variables, validates the port, and starts the server.
During local development, Nodemon restarts the server when TypeScript files
change.
