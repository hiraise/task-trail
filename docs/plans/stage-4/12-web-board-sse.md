# 12 — Web board synchronization and session recovery

## Read first

- [ADR-0020](../../adr/0020-web-api-types.md), [ADR-0024](../../adr/0024-web-api-mapping-and-errors.md),
  [ADR-0047](../../adr/0047-board-sse.md) and steps 10–11.
- `BoardPage`, `useBoards`, `useBoardMutations`, board query keys/repositories, `AxiosHttpClient`,
  `apiRoutes`, `API_URL`, `useLogout` and `web/src/shared/errors/types.ts`.

## Stack

Native `EventSource`, TanStack Query, existing Axios session refresh/repositories and Vitest. Steps 10–11
must be merged. No SSE npm package, URL token or task-payload rendering. Proxy and two-user smoke are step 13.

## Repository and cache

1. Add `web/src/domain/models/BoardEvent.ts` *(new)* with `changed | deleted` and `boardId`, and
   `web/src/domain/repositories/BoardEventRepository.ts` *(new)* whose `subscribe(boardId, handlers)`
   accepts open/event/error callbacks and returns an idempotent unsubscribe.
2. Add `web/src/infrastructure/repositories/apiBoardEventRepository.ts` *(new)* using `API_URL`, new
   `API_ROUTES.BOARD_EVENTS(id)` *(new)* and `new EventSource(url, { withCredentials: true })`. Register
   `onopen`, `onerror` and named `changed`/`deleted` listeners, parse the small DTO into the domain event,
   remove listeners on close and export through the repository index. Never append credentials to the URL.
3. Add `boards/hooks/boardCache.ts` *(new)* with `invalidateBoard(queryClient, boardId)` for board detail,
   tasks and list, and move/extend existing `forgetBoard` to remove detail/tasks and invalidate the list.
   Reuse these helpers from existing deletion/leave mutations.

## `useBoardEvents`

1. Add `boards/hooks/useBoardEvents.ts` *(new)*. Call it unconditionally from `BoardScreen` as
   `useBoardEvents(boardId, { enabled: board !== undefined })` *(new signature)*, or render a child only
   when the board exists. Never place the hook itself behind an `if`. Enable only after the board has
   loaded, preserving the initial not-found screen and avoiding an invalid-board reconnect loop.
2. On open reset backoff and invalidate immediately. Coalesce `changed` invalidations for 100 ms to merge
   drag/drop’s status+assignee burst. On `deleted`, stop recovery, close, clear timers, forget the board and
   navigate with `useNavigate` to `ROUTES.boards`.
3. On error close the native source so it cannot reconnect concurrently with manual recovery. Call
   `userRepository.getCurrentUser()` so Axios can perform its ordinary refresh, then
   `boardRepository.findById(boardId)` to distinguish access loss from a transient stream failure. Do not
   use `checkAuthStatusUseCase`, which converts offline/network errors into logged-out state.
4. On success reconnect immediately. On `AppErrorType.NOT_FOUND`, run the forget/navigation path. On
   `AppErrorType.UNAUTHORIZED`, use `queryClient.clear()` as explicit logout does and navigate with
   `replace: true` to `ROUTES.login` with `search: { from: location.href }` from `useLocation`; do not call
   `useLogout` or send an unnecessary logout request.
5. On network/timeout/server failures reconnect with 3-second exponential backoff capped at 30 seconds.
   Use a generation/disposed flag so late async recovery cannot act after board change or unmount; cleanup
   closes the source and every timer.

## Tests and verification

- Add `apiBoardEventRepository.test.ts` *(new)* for URL, credentials, named parsing and idempotent close.
- Add `useBoardEvents.test.ts` *(new)* with fake timers/mocked repositories for open invalidation,
  coalescing, deletion, transient reconnect, refresh, member `NOT_FOUND`, `UNAUTHORIZED` logout and no late
  async work after cleanup. Include offline recovery without an erroneous logout and hook-order-safe
  enabled transitions.
- Run `scripts/dev.sh check`. Unit tests must exercise actual query-cache effects and navigation, not only
  that an `EventSource` was constructed.

## Done when

The repository and hook synchronize board queries, coalesce bursts, recover session/network failures and
clean up deletion/access loss without tokens or sensitive payloads, all unit/type/lint/build checks pass.
End-to-end nginx and two-user acceptance remains explicitly assigned to step 13.

## Show the customer

The real `QueryClient` hook tests for changed/deleted/reconnect/auth scenarios and `scripts/dev.sh check`.
Explain that the browser-to-browser demonstration follows after the proxy/smoke step.
