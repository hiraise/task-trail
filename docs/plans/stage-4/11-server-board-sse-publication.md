# 11 — Server board-visible change publication

## Read first

- [ADR-0029](../../adr/0029-boards-over-projects.md), [ADR-0047](../../adr/0047-board-sse.md), step 10 and
  the stage code map.
- `editor.edit`, create/archive/delete task services, board mutation services, project/member services,
  label update/delete and user rename/avatar services.
- `domain/repository/board.go`, `persistent/board.go`, `persistent/repository.go` and `tx_manager.go`.

## Stack

Go, PostgreSQL, existing repositories/transactions and the step 10 in-process hub. Publication is an
invalidation hint after commit; it never changes mutation success. No new event table, outbox or broker.
Update `server/Makefile` with mock generation for `board_changes.go` into
`test/mocks/mock_board_changes.go`; regenerate `mock_board_events.go` and `mock_board.go` after adding the
repository methods.

## Affected-board resolver

1. Add `domain/service/board_changes.go` *(new)* with
   `BoardChangePublisher.ProjectsChanged(ctx, projectIDs...)` and
   `MemberProfileChanged(ctx, userID)` *(new)*.
2. Add application `service/boardchange/publisher.go` *(new)* implementing it through
   `BoardRepository` and `BoardEventPublisher`. Deduplicate IDs, resolve boards after commit, log resolver
   errors without returning them to mutations, and publish one `changed` per affected board.
3. Add repository methods *(new)* and PostgreSQL implementations:
   - `ListIDsByProjects(ctx, projectIDs)` →
     `SELECT DISTINCT board_id FROM board_projects WHERE project_id = ANY($1::uuid[]) ORDER BY board_id`;
     return immediately for empty input;
   - `ListIDsByMember(ctx, userID)` →
     `SELECT board_id FROM board_members WHERE user_id = $1 ORDER BY board_id`.
4. Construct `boardchange.NewPublisher(boardRepo, boardEvents, logger)` *(new)* in `app.New` and inject it
   into task, project, label and user dependency structs. Use the outer context so repository calls run on
   the pool, not the completed transaction. Update mocks and module fixtures.

## Publication points

1. **Tasks:** store `BoardChanges` on the shared `editor`. In `editor.edit`, capture the old project ID,
   append the final one after `apply`, and publish after successful `DoWithTx`; this covers every field,
   status, parent, labels and old/new project moves. Also publish project IDs after successful
   `CreateTaskService`, `SetTaskArchivedService` and `DeleteTaskService`; capture delete’s project inside
   its transaction. Do not instrument `commentChange` or attachments.
2. **Boards:** publish `changed` after `SetBoardProjectsService` and `AddBoardMembersService`. After
   `RemoveBoardMemberService` and `LeaveBoardService`, call `DisconnectMember` for the removed user before
   publishing `changed` to remaining subscribers. After `DeleteBoardService`, publish `deleted`, which also
   closes subscriptions. Rename already works from step 10. Create needs no open-board event.
3. **Projects:** publish after `UpdateProjectService`, `SetProjectArchivedService`,
   `DeleteProjectService`, member removal and leave. After `AddMembersService`, publish once before slow
   invitation mail only if at least one result is `dto.InvitationAdded`; already-member and not-yet-user
   invitations need none. Create, role changes and invitation acceptance need none under current queries.
4. **Labels:** publish the project after `UpdateLabelService` and `DeleteLabelService`; create alone does
   not change a card. **Users:** publish `MemberProfileChanged` after `RenameService` and
   `UploadAvatarService`, because board member/assignee views include names and avatars.
5. Old/new project moves resolve through `board_projects`, not the task’s final project alone. A board
   containing both projects receives one deduplicated hint. Concurrent board changes emit their own hints,
   and clients always refetch current authorized data.

## Tests

- Add repository tests for shared projects, deduplication, empty input and member boards; resolver tests
  assert the post-commit context is outside a transaction and resolver failure does not fail a mutation.
- Add focused service tests for commit ordering/rollback: one representative `editor.edit` operation plus
  old/new project move, then create/archive/delete separately. Add one publication/rollback test per other
  module rather than near-duplicate tests for every shared-helper caller; broad fixtures may use an
  `AnyTimes()` publisher mock. Cover project remove/leave, label update/delete and profile rename/avatar.
- Extend real stream integration: member removal/leave closes only that member, remaining members receive
  `changed`; deletion delivers `deleted` then EOF and reconnect returns `404`.
- Run `scripts/dev.sh check`.

## Done when

Every mutation that can change board detail/tasks emits the correct post-commit hint, removed users cannot
continue listening, old/new move boards are covered without payload leakage, resolver/delivery failures do
not roll back work and all tests pass.

## Show the customer

The focused publisher/stream tests and a real stream receiving events for task move, project/member and
profile changes, followed by member-removal and deletion disconnects. Show `scripts/dev.sh check`.
