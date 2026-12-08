# 10 — Server board SSE stream and bounded hub

## Read first

- [ADR-0005](../../adr/0005-monorepo-api-contract.md), [ADR-0007](../../adr/0007-server-architecture.md),
  [ADR-0018](../../adr/0018-api-conventions.md), [ADR-0029](../../adr/0029-boards-over-projects.md) and
  [ADR-0047](../../adr/0047-board-sse.md).
- `server/internal/presentation/http/v1/board.go`, `router.go`, `server/internal/app/app.go`,
  `server/internal/application/service/board/board.go` and `transaction.TxManager.DoWithTx`.

## Stack

Go standard library, Gin streaming/flushing, existing session middleware and board authorization,
PostgreSQL only for existing board reads, OpenAPI and `httptest`. No SSE library, broker, migration or
multi-instance transport. Step 11 adds comprehensive publication; this step proves one rename event.

## Domain contracts and hub

1. Add `server/internal/domain/service/board_events.go` *(new)* with `BoardEventKind` (`changed`,
   `deleted`), `BoardEvent { Kind, BoardID }`, `BoardEventPublisher.Publish(event)` and
   `DisconnectMember(boardID, userID)`, and `BoardEventSubscriber.Subscribe(boardID, userID)` returning a
   receive-only channel and idempotent cancel function *(all new)*. Delivery has no error result and must
   never fail a mutation.
2. Add `server/internal/infrastructure/service/boardevent/hub.go` *(new)* with `Hub` and `NewHub()` *(new)* implementing
   both interfaces. Use a mutex, board/subscription IDs, stored user IDs and buffered channels of
   capacity 16. A full queue closes/removes that subscriber; publication never blocks or spawns a goroutine
   per event. Cancellation is safe under concurrent publication.
3. `deleted` queues the event for healthy board subscribers and then closes/removes them, allowing the
   buffered frame to be read before EOF. `DisconnectMember` closes only matching board/user subscriptions.

## HTTP stream

1. Add `server/internal/presentation/http/v1/board_events.go` *(new)*. Extend `boardRoutes` and `NewBoardRouter` with
   `service.BoardEventSubscriber`, and register `GET /:boardId/events` inside the existing authenticated
   board group.
2. The handler parses existing `pathID` and `userID`. Subscribe first, then call
   `services.Get.Execute` to authorize; cancel without writing a frame and return the ordinary JSON error
   on failure. Subscribe-first closes the deletion/check race without exposing task data.
3. On success set `Content-Type: text/event-stream`, `Cache-Control: no-cache` and
   `X-Accel-Buffering: no`; flush headers and `retry: 3000\n\n`. Loop over request context, events, a
   20-second heartbeat ticker (`: keep-alive`) and a 10-minute lifetime timer. Write named `changed` or
   `deleted` frames with compact `{"boardId":"…"}`, flush every frame and return after deletion, close,
   disconnect, write error or lifetime expiry. Do not call JSON error middleware after status 200 and do
   not emit SSE IDs or read `Last-Event-ID`.
4. Add `BoardEvents service.BoardEventSubscriber` *(new)* to `v1.Modules` and pass it in `router.go`.
   Construct one hub in `app.New`, pass it to `board.Deps.Events` *(new)* and `v1.Modules.BoardEvents`.
   Move `boardRepo` construction beside the other repositories so step 11 can reuse it.

## Contract and proof publication

1. Add `GET /v1/boards/{boardId}/events` to `api/openapi.yaml` with `401`, `404` and `500`, and a `200`
   body explicitly declared as `text/event-stream` with `schema: { type: string }`. Add a `BoardEvent`
   schema *(new)* with required UUID `boardId` and `additionalProperties: false`. Document named event
   kinds, retry, heartbeat, 10-minute reconnect and no replay. Regenerate web API types.
2. Add `Events service.BoardEventPublisher` to `board.Deps` and the rename service. In
   `RenameBoardService.Execute`, publish `changed` only after `DoWithTx` returns nil and before returning
   the view. No other production publication belongs to this step.
3. Update `server/Makefile` mock generation for `board_events.go` and generated mocks used by tests.

## Tests

- Add `hub_test.go` *(new)*: boards/users isolation, full-queue disconnect, idempotent cancel,
  deleted-then-EOF and targeted member disconnect; run concurrent cases under the server race-capable test
  command where available.
- In `server/test/contract/contract.go`, centrally register `text/event-stream` with
  `openapi3filter.PlainBodyDecoder`. Add `Validator.CheckStream` *(new)* accepting status, headers and a
  finite captured byte slice and calling the same `validate` method; kin-openapi validates only the plain
  stream body, so frame/data assertions remain separate.
- Add `server/test/apitest/stream.go` *(new)* using `httptest.NewTLSServer(s.engine)` and `ts.Client()`.
  Build the request with the caller’s context, explicitly copy cookies obtained from `s.Jar.Cookies()` for
  the existing `BaseURL` via `req.AddCookie` (the jar’s host-only cookies do not transfer automatically to
  `127.0.0.1`), and close the test server with `t.Cleanup`. Keep ordinary `s.Do` for `401/404` checks.
- Add `board_events_test.go` *(new)*: guest `401`, non-member `404`, bounded initial retry and rename
  `changed`, cancellation and no JSON middleware corruption. Capture finite bytes for `CheckStream`, parse
  frames separately, and assert `data:` contains only `boardId`. Test heartbeat formatting with a frame
  writer/unit hook rather than waiting 20 seconds. Service tests prove rollback publishes nothing and
  success publishes once after commit.
- Run `scripts/dev.sh check`.

## Done when

An authorized member receives standards-compliant flushed SSE frames, unauthorized users receive ordinary
API errors before streaming, slow subscribers cannot block mutations, the only domain event is the rename
proof, generated types agree and all tests pass.

## Show the customer

Swagger’s new endpoint, a bounded real-stream read showing retry and rename `changed`, rollback/disconnect
test results and `scripts/dev.sh check`. Explain that comprehensive change routing follows in step 11.
