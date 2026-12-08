# 07 — Notification reading and mention suggestions

## Read first

- [ADR-0038](../../adr/0038-notifications.md), [ADR-0039](../../adr/0039-comment-mentions.md),
  `docs/design-system.md` notifications/mentions rules.
- `NotificationsPage`, `useNotifications`, `apiNotificationRepository`, `CommentInput`,
  `useMentionSuggestions` and their current tests.

## Stack

React, TypeScript, TanStack Query real-cache tests and Vitest. No API change: the server already persists
single/all reads and excludes the comment author from mention notifications.

## Notification reading

1. Reproduce opening `/notifications`, opening one unread row and «Прочитать все» on the local stack;
   inspect PATCH/POST responses and the refreshed count. Preserve the approved semantics: visiting the
   page reads nothing, opening an item reads that item, and the button reads all.
2. In `useSetNotificationRead`, add optimistic `onMutate` cache handling: cancel
   `QUERY_KEYS.notification.all`, snapshot list and unread count, update only the target row’s `readAt`,
   and adjust the count only on an actual read/unread transition. On error restore both snapshots and keep
   `toastError`; on success adopt the returned server `Notification`; keep `onSettled` invalidation for
   reconciliation.
3. In `useReadAllNotifications`, cancel/snapshot the same caches, optimistically mark every listed unread
   row and set count to zero. Roll both back on error and retain settled invalidation.
4. In `NotificationsPage`, call existing `useUnreadNotifications` and enable «Прочитать все» when the total
   count is positive, with the loaded-list check as a loading fallback. This fixes the case where the
   newest 100 are read but older unread rows keep the badge nonzero. `UnreadBadge` needs no change.

## Mention suggestions

1. In `CommentInput.tsx`, reuse the current user already returned by `useGetCurrentUser`; derive
   `suggestionMembers` *(new)* by filtering that user’s ID from project members and pass it to
   `useMentionSuggestions`. Memoize the filtered list.
2. Apply the same component behavior to new and edited comments. Do not reject self tokens in the API,
   rewrite comment text or change `ParseMentions`: the server already prevents self-notifications.

## Tests and docs

- Add `useNotifications.test.ts` *(new)* with a real `QueryClientProvider`; mock only
  `notificationRepository`, use deferred promises, and assert immediate read/read-all cache states, count
  updates, server reconciliation and exact rollback on rejection.
- Extend `NotificationsPage.test.tsx`: add `useUnreadNotifications: vi.fn()` to the existing hook mock and
  a default unread-count return in `beforeEach`; then return 101 unread with all 100 loaded rows read and
  assert both responsive Read-all buttons are enabled and invoke `readAll`. Retain disabled/zero coverage.
- Refactor `CommentInput.test.tsx` to a real query client with `staleTime: Infinity` and `retry: false`,
  seeded with `QUERY_KEYS.auth.session` (`{ isAuthenticated: true }`) and `QUERY_KEYS.user.current` (a
  complete `CurrentUser`). Remove the direct `useGetCurrentUser` mock. Include the current user in members,
  search for them and assert they are absent while another matching member remains; a self-only query opens
  no suggestions.
- Update `docs/design-system.md` notification and mention rules. Run `scripts/dev.sh check` and exercise
  the real read/read-all and comment-suggestion flows in the browser.

## Done when

Read state and badges update immediately and roll back on failures, Read all works with more than 100
notifications, opening the page itself still reads nothing, neither new nor edited comments suggest the
current user, and all checks pass.

## Show the customer

The unread badge changing on item open, a failed-request rollback if it can be simulated, Read all with
older unread fixtures, and an `@` suggestion list without the current user. Show checks and any confirmed
runtime cause found during reproduction.
