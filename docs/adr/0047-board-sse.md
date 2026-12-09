# ADR-0047: An open board synchronizes through SSE invalidation events

- **Status:** Accepted
- **Date:** 2026-12-07
- **Affects:** board routes and task, board, project, label and user-profile mutation services in `server/internal/`, boards in `api/openapi.yaml`, board queries in `web/src/`, `web/docker/nginx.conf.template`, local and deployment documentation

## Context

Board data is refetched only on ordinary query triggers, so collaborators see each other's changes
late. The current self-hosted Compose deployment runs one server and needs a small live-update channel,
not a second task API or a durable collaboration protocol.

## Decision

- Add authenticated `GET /v1/boards/{boardId}/events` using `text/event-stream`. Check board
  membership before starting the response with the same `404` behavior as reading the board.
- Scope live updates to the currently open board. Keep notification polling and other pages unchanged.
- Publish `changed` and `deleted` events containing only `boardId`; send no task, comment or user
  payload. A `changed` event invalidates the board detail, tasks and list queries, which refetch data
  under the viewer's current permissions. A `deleted` event also closes the stream and leaves the board.
- Publish only after a successful transaction commit and never make a mutation fail because delivery
  failed. Cover direct board changes and every task, project, membership or label change that can alter
  the visible board, including member name and avatar changes; a task move notifies boards of both the
  old and new projects.
- Use an in-process publisher with bounded, non-blocking subscriber queues for one server instance.
  Disconnect slow subscribers so they resynchronize. Horizontal scaling requires a new ADR and a
  cross-instance transport such as PostgreSQL `LISTEN/NOTIFY`.
- Close a removed member's subscriptions and all subscriptions of a deleted board. Require periodic
  reconnects so stale sessions do not live indefinitely. Native `EventSource` uses same-origin
  credentials; never put access tokens in the URL. On reconnect, run the ordinary session refresh flow
  when needed and resynchronize immediately when the stream opens.
- Send `retry: 3000` and heartbeat comments every 20–25 seconds. Do not send event IDs or support
  `Last-Event-ID`: reconnect means full query invalidation, not replay. Coalesce short bursts of
  invalidations in the web.
- Disable proxy buffering and caching for the stream, flush headers and events, and document heartbeat
  and timeout requirements for the external HTTPS proxy. Comments and attachments alone do not emit
  board events because they do not change board data.

## Verification

Server tests cover authorization, commit versus rollback, affected-board routing, disconnects and real
SSE frames; web tests cover invalidation, refresh, reconnect and cleanup. A two-user smoke test runs
through nginx.
