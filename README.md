# OrbitBoard

Sleek dark command-center collaborative project management platform inspired by Linear and Trello, featuring a 3D spatial Kanban board, interactive War Room depth overview, spotlight search (`Cmd/Ctrl+K`), board/list/timeline view switching, threaded task drawer, and live WebSocket collaboration.

## One-Command Local Startup

```bash
npm install && npm run dev
```

Open `http://localhost:3000`. On first boot, OrbitBoard automatically seeds its normalized server-side store (`./data/orbitboard.store.json`) with two projects (**OrbitBoard Platform** and **Edge Relay Core**), four team member profiles, columns, tasks, threaded comments, links, and activity logs.

To reset the local store back to seed data:

```bash
npm run db:seed
```

## Production Build

```bash
npm run build && NODE_ENV=production npm start
```

## Relational SQL Schema & Seed Scripts (PostgreSQL)

For PostgreSQL deployments, ready-to-run migrations and seed scripts are included:

- `db/migrations/001_init.sql` — Normalized schema for `workspaces`, `users`, `sessions`, `projects`, `project_members`, `columns`, `tasks`, `comments`, `attachments`, and `activity_logs`.
- `db/seed.sql` — Idempotent seed data matching the default workspace.

Apply against a PostgreSQL 15+ database:

```bash
psql "$DATABASE_URL" -f db/migrations/001_init.sql -f db/seed.sql
```

## Real-Time Architecture

- Express REST API and WebSocket server (`ws`) share port `3000` (`server.ts`).
- Full event schema, presence rooms, and polling fallback rules are documented in [`docs/WEBSOCKET_EVENTS.md`](docs/WEBSOCKET_EVENTS.md).

## Key Safeguards

- Passwords for registered accounts are hashed with Node `crypto.scryptSync` and a per-user random salt, verified with `crypto.timingSafeEqual`.
- Session tokens are generated with 256 bits of entropy, stored hashed (`SHA-256`) on the server, and held exclusively in React memory on the client (`Authorization: Bearer`).
- Every API route validates input with `zod` and enforces workspace/project membership and role checks (`owner`, `admin`, `editor`, `viewer`).
- Attachment URLs are validated strictly to allow only `http:` and `https:` schemes.
