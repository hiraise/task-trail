# 13 — Board SSE proxy, deployment docs and two-user smoke

## Read first

- [ADR-0010](../../adr/0010-local-development.md), [ADR-0042](../../adr/0042-release-images-and-compose.md),
  [ADR-0047](../../adr/0047-board-sse.md) and steps 10–12.
- `web/docker/nginx.conf.template`, `scripts/stand-api.mjs`, `scripts/stand-smoke.mjs`, root `README.md`,
  `server/README.md` and `web/README.md`.

## Stack

nginx, Node built-in `fetch`/`TextDecoder`, the existing stand sessions and local Docker stack. No npm
package or Compose service. Step 12 must be merged.

## nginx streaming route

Add a dedicated regex location before generic `/api/` in `web/docker/nginx.conf.template`:

```nginx
location ~ ^/api/v1/boards/[^/]+/events$ {
    rewrite ^/api/(.*)$ /$1 break;
    proxy_pass http://server:8080;

    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Prefix /api;

    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 15m;
    proxy_send_timeout 15m;
}
```

The rewrite preserves `/api` stripping; a regex location must not use `proxy_pass http://server:8080/;`
with a URI part. The 20-second heartbeat keeps the stream active and the server reconnects after 10 minutes.

## Stand stream helper and smoke

1. Extend `scripts/stand-api.mjs` with `stream(path, { signal })` *(new)* on a session. Reuse the exact
   request URL normalization `path.startsWith("/api/") ? path : `/api${path}``, call `remember(response)`,
   forward `signal` to `fetch` and return the live response instead of reading its body.
2. Add `scripts/stand-sse.mjs` *(new)* with incremental `TextDecoder`, an SSE parser and bounded abortable
   `nextEvent`. Reject non-200 statuses and wrong content types before parsing; handle chunk boundaries,
   CRLF, heartbeat comments and multi-line `data:` without dependencies.
3. Extend `scripts/stand-smoke.mjs` with a separate `sseBoard` *(new fixture)*; keep the existing board’s
   self-leave/deletion scenario unchanged:
   - admin creates the shared board and invited member opens its stream through nginx;
   - admin rename produces `changed` whose JSON contains only `boardId`, and refetch sees the new name;
   - admin removes the member, whose stream closes and whose reconnect returns `404`;
   - admin opens its own stream before deleting the board and receives `deleted`, then EOF.
   Abort all readers in `finally` and retain existing project cleanup.
4. Update root `README.md` with live open-board updates and external HTTPS-proxy requirements: allow SSE,
   disable buffering/caching and use a read timeout safely above the 20-second heartbeat. Update
   `server/README.md` with the endpoint, one-instance limitation and reconnect behavior, and `web/README.md`
   with same-origin EventSource and session recovery without URL credentials.

## Verification

- Run `scripts/dev.sh check`, `scripts/dev.sh up` and the expanded `scripts/dev.sh smoke`.
- Manually verify two browser users through nginx: task and board changes, drag/drop bursts, offline and
  background reconnect, session refresh, removed-member disconnect and board deletion. Run
  `/skill:ui-check` for board rendering regressions; SSE correctness comes from real events, not screenshots.
- Confirm generic `/api/` requests still work and the new location emits no nginx configuration error.

## Done when

Two users see board changes without reload through nginx, reconnect resynchronizes missed state, session
refresh/access loss follow the web rules, existing smoke coverage is preserved, no sensitive payloads or URL
tokens appear, deployment docs are accurate and every check/smoke passes.

## Show the customer

Two browser sessions making task/board/profile changes, offline/reconnect recovery, member removal and
board deletion. Show expanded smoke, nginx configuration success and `scripts/dev.sh check` output.
