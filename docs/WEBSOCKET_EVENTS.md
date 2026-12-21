# OrbitBoard WebSocket Event Protocol

OrbitBoard attaches a WebSocket server (`ws`) on the same HTTP server port at **`/ws`**.

## Connection & Authentication

1. Client opens `ws://<host>/ws` (or `wss://` behind TLS).
2. Immediately sends an auth frame (so session tokens are never placed in query URLs):
   ```json
   { "type": "auth", "token": "<bearer-session-token>", "projectId": "prj_orbit" }
   ```
3. Server validates the SHA-256 hash of `token` against active sessions. Invalid or unauthenticated connections are closed after 8 seconds with code `4001`.
4. Clients switch rooms by sending:
   ```json
   { "type": "subscribe", "projectId": "prj_relay" }
   ```
5. Heartbeat frames use `{ "type": "ping" }` → `{ "type": "pong", "ts": 1700000000000 }`.

## Server Broadcast Events

| Event `type` | Payload Summary | Client Behavior |
|---|---|---|
| `connected` | `{ userId, activeUsers }` | Marks connection `live` and populates presence avatars. |
| `presence:updated` | `{ projectId, activeUsers }` | Updates avatar stack for the active project room. |
| `project:created` | `{ project, actor, notification }` | Appends project idempotently to sidebar and triggers toast. |
| `column:created` | `{ projectId, column }` | Appends new column idempotently to the board. |
| `member:added` | `{ projectId, member, actor, notification }` | Updates member list and role badge immediately. |
| `task:created` | `{ projectId, task, actor, notification }` | Inserts task if ID does not already exist locally. |
| `task:updated` | `{ projectId, task, actor, notification }` | Merges updated fields and refreshes open task drawer. |
| `task:moved` | `{ projectId, task, fromColumnId, toColumnId, actor, notification }` | Reconciles authoritative column order from server snapshot. |
| `task:deleted` | `{ projectId, taskId, actor, notification }` | Removes task and closes drawer if currently open. |
| `comment:created` | `{ projectId, taskId, comment, actor, notification }` | Increments comment count and refreshes open drawer thread. |
| `attachment:created` | `{ projectId, taskId, attachment, actor }` | Refreshes links list and task attachment counter. |
| `attachment:deleted` | `{ projectId, taskId, attachmentId }` | Removes deleted link and syncs count. |

## Reconnection & Polling Fallback

If the WebSocket drops (network blip or reverse proxy without upgrade headers), `src/lib/ws.ts` automatically:
1. Switches status to `polling` (`Syncing`).
2. Polls `GET /api/projects/:projectId/snapshot` every 10 seconds to keep boards fresh.
3. Attempts WebSocket reconnect with exponential backoff (capped at 8s), stopping polling immediately once `connected` returns.
