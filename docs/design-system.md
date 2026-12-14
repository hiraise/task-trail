# TaskTrail design system

For agents: what the web UI looks like, what it is built from and how to draw a new screen.
The decision that new screens use repository HTML mockups for approval, not Figma —
[ADR-0048](adr/0048-html-design-mockups.md). Web code structure — [ADR-0008](adr/0008-web-architecture.md).

Values live in code; this file says what to use when. Changing a design token or component — update
this file in the same PR if a rule changed.

## New screen

1. Find a similar screen in the web client and take its layout: profile, project page, members.
2. Draw a standalone HTML mockup at 393, 768 and 1200 px in `docs/mockups/`; add wider artboards when
   the shell needs them and native HTML controls for browser behavior. Only design tokens and components
   from here; a new component, color or asset variant — a separate line in the message to the customer.
3. States — separate artboards: empty, loading, errors by `ApiError` codes, modals, notifications.
4. Code — after the customer's "yes". A new shared component or design token goes here too.

Mockups of stage 3 screens (priority, due date, labels, subtasks, attachments, notifications,
mentions) — the canvas [«TaskTrail — этап 3»](https://claude.ai/artifact/HxcqoKqupKL65NSs5nTPMC);
artboard titles start with a letter, «the stage 3 canvas, artboard B» below refers to them.

Existing screens are drawn in Figma (the file is in [AGENTS.md](../AGENTS.md)). It is a reference
for them, not a place for new mockups.

## Approved stage 4 canvas

The customer approved the [«TaskTrail — этап 4» HTML canvas](mockups/stage-4.html) on 2026-12-09 and
its resolved-name adjustment on 2026-12-10 ([ADR-0049](adr/0049-resolved-task-name-styling.md)).
Its artboards are:

- **A:** A1 «Active task», A2 «Resolved task», A3 «Archived task», A4/A5 «Resolved board modal» at
  768/1200 px.
- **B:** B1 «Create with labels», B2 «Full-screen label picker», B3 «No project selected», B4 desktop
  «Create with labels».
- **C:** C1 «Expanded drawer», C2 «Collapsed drawer», C3 «Centered wide shell», C4 «Board internal
  overflow».
- **D:** D1/D2 «Password + appearance» in light/dark, D3 «Profile desktop».
- **E:** E1/E2 «Auth» in light/dark, E3 dark «Board», E4 dark «Task dialog», E5/E6 «Notifications»
  in light/dark, E7/E8 «Empty state» in light/dark.
- **F:** F1/F2 «Native inputs + scrollbars» in light/dark, F3 «Dialog + menu + toast», F4 «Bottom
  sheet + menu + toast».
- **G:** G1 «Dark semantic tokens», G2 «Labels, statuses, accents».

The approved dark values and contrast measurements are in G1/G2: surfaces, text, icons, borders,
shadows, overlays, priorities, all eight label pairs and the shared semantic component tokens.
`LogoMark.svg` is a new 24 × 24 icon-only service mark for the collapsed drawer. There are no new
shared components or dark illustration variants: `task.png`, `project.png`, `board.png`, `search.png`,
`nothing-found.svg`, `hero.png`, `password-recovery-image.png` and `notifications-empty.svg` keep the
same artwork in both themes.

## Color theme

- Profile → «Оформление» → «Тема интерфейса» is a `ThemeSelector` radiogroup of three existing
  `RadioButton` rows named `colorTheme`: «Как в системе», «Светлая» and «Тёмная». It sits after the
  personal/password forms and before notifications on phone and wide layouts. The choice applies
  immediately through `setPreference`, with no loading state or account API.
- `ThemeProvider` stores the preference only in this browser under `tasktrail.theme`. Missing, invalid or
  unavailable storage falls back to `system`; the stored `system` value stays `system`. System mode resolves
  through `matchMedia("(prefers-color-scheme: dark)")` and follows its changes; explicit light and dark do not.
- The plain inline script in `web/index.html` resolves and applies the theme before the application module.
  The provider applies later changes in a layout effect. Both set `document.documentElement.dataset.theme`
  and its inline `color-scheme` to resolved `light` or `dark`; `ThemeProvider` passes that value to Sonner.
- Light values are the base `:root`; one `:root[data-theme="dark"]` block in `globals.css` overrides all
  semantic colors from global and text styles, including native-control `color-scheme`. Components stay free
  of fixed dark values and `[data-theme]` branches. `styles/labels.test.ts` checks every one of the eight
  label text/background pairs in both themes for contrast of at least 5:1.
- The approved asset list above is exhaustive: illustrations and URL images keep the same artwork in both
  themes, with no dark variants. Recolorable interface SVGs use `currentColor`; avatars and attachment
  content need no variants.

## Tokens

Variables only, do not repeat values — `scripts/rules.mjs` checks this (ADR-0008).

| What | Where | Key points |
| --- | --- | --- |
| Backgrounds, icons, borders, shadows | `web/src/styles/globals.css` | page — `--bg-secondary`, card — `--bg-card` and `--shade-01`, field and the «Отменить» button — `--bg-secondary`, form block in a card — `--bg-primary`, dark button — `--bg-primary-contrast`, fixed profile artwork — `--hero-bg` and `--hero-text` in both themes |
| Shared overlays and states | `web/src/styles/globals.css` | bottom sheet — `--overlay-bg-sheet`, dialog — `--overlay-bg-dialog`, small kanban shadow — `--shade-03`, critical icon hover — `--icon-critical-hover`, avatar placeholder — `--avatar-placeholder-bg`, transparent animated background — `--bg-transparent` |
| Text and font | `web/src/styles/text.css` | font — `var(--font-family)` (Manrope); text `--text-primary`, label and explanation — `--text-secondary`, description in a modal — `--text-tertiary`, error — `--text-critical` |
| Badges | `--bg-accent-yellow` — admin, `--bg-accent-blue` — member, `--bg-accent-green` — on, `--bg-secondary` — off and «Архив» (`ArchiveTag`) | |
| Accent | `--icon-accent` | selected radio button, link |
| Priority | `--priority-urgent`, `--priority-high`, `--priority-low`; `normal` — `--icon-secondary` | `PriorityIcon` (ADR-0033) |
| Labels | `--label-<color>-bg` and `--label-<color>-text` for `gray`, `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple` | `LabelChip`, `ColorSwatches` (ADR-0035); text contrast 5:1 and more |

Text classes (`text.css`): `h2` — page and modal title, `h4` — card title,
`body-med` — name, menu item, button on a phone, `body-reg-2` — field labels in a card and explanations,
`caption-reg`/`caption-med` — hints and badges, `btn-font-s`/`btn-font-m` — button text.
A bare element without a class does not get Manrope (global `*` in `globals.css`) — set a class
or `font-family: var(--font-family)`.

## Layout

Breakpoints — `presentation/shared/hooks/useDevice.ts`: phone up to 767 px, tablet 768–1024,
desktop from 1025 px.

- **Phone.** A section screen — bottom navigation `BottomNavBar`; a nested page —
  `PagesMobileTemplate` with a top "back" bar. Items leading to nested pages — `MenuButton`
  (a gray "pill" with an icon in a white circle). The main form button — at the bottom of the page,
  full width.
- **Tablet and desktop.** `DesktopTemplate`: the `Drawer` sidebar and a column of cards with a 16 px
  gap. The body backdrop is `--bg-secondary`, the drawer does not shrink and the content can shrink
  without overflowing. Card: `--bg-card`, radius 12, shadow `--shade-01`, padding 20–24 px. Do not cap
  individual pages or use `TasksDesktopTemplate`.
- **Content width.** Profile → «Интерфейс» → «Ширина интерфейса» has two `RadioButton` options:
  «Вся ширина» (the previous full-screen shell, the default) and «Фиксированная — 1280 px» (the shared
  shell is centered at `max-width: 1280px`). The choice applies immediately to `DesktopTemplate`, is
  stored only in this browser under `tasktrail.contentWidth` and follows storage events from other tabs;
  invalid or unavailable storage falls back to full width. There is no account API field.
- **Board overflow.** Kanban keeps its 220 px columns and its own `overflow: auto`: at 1200 px the board
  scrolls internally, while at 1280 px and wider the expanded shell fits all four columns. The document
  does not scroll horizontally.
- **The bell** (ADR-0038, artboard F of the stage 3 canvas). On a phone — a round 48 px link with
  `ICONS.bell` between search and the menu pill of `BottomNavBar`; on `/notifications` it is
  `--bg-card` with an `--icon-primary` icon inside a 6 px ring of `--bg-primary-contrast`.
  In `Drawer` — «Уведомления» after «Поиск» under the divider. The counter is `UnreadBadge`: in
  `BottomNavBar` and the collapsed `Drawer` on the icon corner with a 2 px ring of the background, in
  the expanded `Drawer` at the right end of the item. The layout reads the count with
  `useUnreadNotifications` (polled every 60 s while the tab is visible) and passes it as a prop.
- **One component per screen** (ADR-0008): phone items and cards are in one component,
  CSS switches between them (`@media (min-width: 768px)`), like `ProfilePage` and `AdminPage`.

## Forms

- Fields — `InputFieldMobile` (label above the field, error — `FormFieldError` below it), limits —
  `presentation/shared/forms/fields.ts`, schema — zod.
- A password suffix is one `IconButton` with the accessible labels «Показать пароль»/«Скрыть пароль».
  `InputMobile` reserves 44 px on the right and centers the button in a 32 × 32 px suffix wrapper. Keep
  `type="button"`, mouse-down focus preservation and the caller's `autoComplete`; hide only the native
  MS reveal/clear controls, never password-manager or autofill UI. The separate auth password field
  reserves 64 px on the right for its 32 px toggle positioned 16 px from the edge.
- Layout — `presentation/shared/forms/FormLayout`: `inline` — a form block in a card,
  two columns from 1025 px, «Отменить» and «Сохранить» appear when the form is changed;
  `page` — a separate phone page with the button at the bottom.
- An error that belongs to a field (`SECRET_REQUIRED`, `details` of `VALIDATION_FAILED`) — under
  the field; the rest — as a notification (ADR-0024).
- A request longer than a couple of seconds — disable the fields, put «Проверяем…» on the button,
  and next to it — how long to wait.

## Buttons

`SubmitButton`: `primary` — dark, the main action; `secondary` — gray, «Отменить», «Готово»;
`text` — an icon without a background, a minor action. A dangerous action — `text` colored
`--text-critical`, with a confirmation. In a modal — two equal buttons: cancel on the left, action
on the right.

## Modals, menus and notifications

- Modal — `BaseModal` via `useGlobalModals`: a bottom sheet on a phone, a dialog on wider screens.
  A whole entity over a page — `Dialog` with `wide` (880 px, the content scrolls inside) and
  `onDismiss` (a click on the background or Escape closes it), like the task over the kanban
  (`TaskModal`).
  Confirmation — `showConfirm` (`ConfirmModal`): a question as the title, what will happen, a button
  with a verb.
- Actions on a list row: wider than a phone — the «…» menu (`DropdownMenu`); on a phone — tapping
  the row opens the `ActionsMenu` sheet. One hook builds the items for both
  (`useMembersMenuItems`, `useAdminUserMenuItems`).
- Notifications — `sonner` (`toast`, `toastError`), bottom right: success — what was done and to
  whom, error — what is wrong and what to do.

## Lists: tabs, sorting, empty state

- «Активные / Архивные» — `TabPanel` inside `TabPanelProvider` (one provider per list): a segmented
  control on a phone, underlined tabs from 768 px. Next to it — the sort button; the choice is kept per
  list by `useListSort(listId)`, the list is sorted with `sortItems` (`shared/utils/sortItems.ts`).
  The sort modal applies an option on tap and closes. Task lists pass `useListSort(listId, { tasks: true })`:
  the modal then also shows `TASK_SORT_OPTIONS` («По приоритету»).
- An archived task or project shows `ArchiveTag` («Архив», `caption-med` on `--bg-secondary`) in place
  of the status or next to the name; its fields are not clickable (ADR-0027).
- An empty list — `EmptyListState`: a picture, a text and, when there is something to create, a button.
  The archive has no button.
- Project, board and task cards use `--bg-secondary-2` normally and `--bg-secondary` on hover in both
  themes. Project cards do not invert their background or text; member-avatar outlines follow the same
  `--card-background` transition.
- A search query in names — `HighlightedText`: case-insensitive occurrences in `--text-accent`.
  Cards take it as a `highlight` prop (`ProjectCard`, `BoardListItem`, `ProjectTask`). Another
  feature shows these cards through `presentation/shared/components/domainComponents.ts`.

## Task detail

Task detail follows ADR-0044, the naming rule in ADR-0049 and artboards A1–A5 of the stage 4 canvas.

- `TaskInfo` derives `contentReadOnly = archived || resolved`. Assignee, project, priority, due date
  and labels have no click handler in this state. A resolved task keeps `TaskStatusBadge` clickable
  for reopening; an archived one shows `ArchiveTag` instead.
- The resolved `<h2>` name stays unstruck (ADR-0049). The `ICONS.edit` `IconButton` with the
  «Редактировать задачу» label sits beside the name on every width, outside the «…» menu that is
  hidden on phones. It opens `EditTaskModal` for an active task and is disabled for archived and
  resolved tasks. The modal keeps its existing right padding for the close button.
- The task menu has no edit item. Making or detaching a subtask is hidden for a resolved task;
  archive, restore and delete keep their existing visibility.
- `TaskActivity.readOnly` remains archive-only: a resolved task accepts new comments and keeps the
  ordinary comment edit/delete menus. Reopening is the existing `done → open` `status_changed`
  event, rendered by `EventItem` with actor and timestamp.
- `CommentInput` filters the current user out of project members before `useMentionSuggestions`, for
  both new and edited comments. Existing self tokens stay in the text; the server still prevents
  self-notifications (ADR-0039).

## Task cards

- A resolved task name is struck through on every card and row: `ProjectTask`, the «Мои задачи»
  `TaskList`, `KanbanCard` including the drag overlay, `TaskSubtasks` and `SelectParentModal`; the status
  comes from the cached `useTaskStatuses` query. The open task title and notification captions stay
  unstruck (ADR-0049).
- `canDropTask` accepts the whole kanban drop before optimistic movement or either request. A resolved
  card cannot change only its lane, and entering a resolved column with an assignee change is rejected;
  entering it with the same assignee and reopening with a lane change are allowed. Reopening commits
  status before assignee, and the project lane-membership rules stay unchanged (ADR-0044).
- The three task cards — the project, board and search row (`ProjectTask`), the «Мои задачи» card
  (`TaskList`) and the kanban card (`KanbanCard`) — show `TaskMeta` under the name: a `caption-reg`
  line of badges in `--text-secondary`, gap 8 px, wrapping: the priority icon, the due date chip,
  subtasks «2/5» (`ICONS.subtasks` 16 px, gap 2 px, only when the task has subtasks) and at most
  3 `LabelChip`s, then «+N». A card with nothing to show has no meta line.
- The due date chip — `ICONS.calendar` 16 px and the date, gap 2 px: «Сегодня», «Завтра», «30 окт»,
  another year «30 окт 2027» (`formatDueDate` in `shared/utils/dueDate.ts`). Overdue — the date is before
  today and the status is not resolved — the chip is `--text-critical` (ADR-0034).
- `PriorityIcon` — the icon of a priority level colored by its token, with the name as `aria-label`
  and `title`. Cards show it for `low`, `high` and `urgent` only (16 px); the «Приоритет» field on the
  task page (24 px), the new task form (18 px) and the picker show it for every level.
- A field with the icon of its current value — `TaskField` and `SelectionField` take `iconNode` in place
  of `icon`.
- `TaskField` with `tone="critical"` draws its value in `--text-critical`: the overdue «Срок» row.
- The due date picker `ChangeDueDateModal` — the native `<input type="date">` styled like `Input`
  (`body-reg` size), «Убрать срок» (`SubmitButton variant="text"`, only when a date is set) and
  `DialogButtons` with «Применить» on every width (artboard C).
- `TaskField` with `children` draws them in place of the value text — a wrapping row, gap 4 px, no
  line clamp; from 768 px the row takes the full width and grows in height — and takes `ariaValue`
  for its `aria-label`: the «Метки» row with chips, «Добавить» when
  empty.
- `TaskStatusBadge` without `onClick` is a caption, not a button: `caption-med`, height 20, padding
  `2px 8px`, radius 6, the status color — the subtask rows.

## Subtasks

Subtasks (ADR-0036), artboards B and C of the stage 3 canvas.

- `TaskSubtasks` — the «Подзадачи» block between the task info and the feed on the task page (its own
  section card) and in `TaskModal`: `h4` and the progress «2 из 5» (`body-reg-2`, `--text-secondary`),
  rows, «Добавить подзадачу» (`SubmitButton variant="text"` with `ICONS.plus`). A row is a link on
  `--bg-secondary-2`, radius 12, padding `10px 12px`: the status caption (`ArchiveTag` for an archived
  subtask), the key, the name, the assignee avatar; on a phone the name is under the status and key,
  from 768 px — one line with «…». Quick adding — `Input` and «Создать» in a row; the field clears after
  each subtask, Escape closes it. Hidden for a subtask; an archived or resolved task has no add button.
- A subtask shows «Подзадача DS-12 · Название» (`caption-reg`, `--text-secondary`) as a link above
  its key.
- `SelectParentModal` — «Выберите родительскую задачу»: a search field «Ключ или название» and a list on
  `--bg-secondary` (radius 8), rows of a `caption-reg` key over a `body-reg-2` name; a tap chooses, on
  768+ only «Отменить» below. Resolved candidates stay visible and readable but are disabled.

## Attachments

Attachments (ADR-0037), artboard B of the stage 3 canvas.

- `TaskAttachments` — the «Вложения» block after «Подзадачи» on the task page (its own section card) and
  in `TaskModal`: `h4` and «Добавить файл» (`SubmitButton variant="text"` with `ICONS.paperclip`) on the
  right; it opens a file dialog with several files. One column; two when the block is 640 px wide or
  more (a container query: the 1200 page and the kanban modal). Empty — «Файлов пока нет»; an archived
  or resolved task has no add button and its menu keeps only «Скачать».
- A row — padding 8, radius 12, `--bg-secondary-2` on hover: a 48 px preview (`object-fit: cover`,
  radius 8) for JPEG, PNG and WebP, otherwise `ICONS.file` (`--icon-secondary`) on a 48 px
  `--bg-secondary` square; the name (`body-med-2`, one line with «…») over «2,4 МБ · Автор ·
  27.10.2026» (`caption-reg`, `--text-secondary`). A click on the row downloads; the «…» menu —
  «Скачать» (`ICONS.download`) and «Удалить» for the uploader, the owner and admins (with a confirmation).
- While uploading the button reads «Загружаем…» and is disabled; each waiting file has a row at 60 %
  opacity with `ICONS.file` and «Загружаем…»; a file over 25 MB is not sent — a toast names it.

- A radio row with an icon — `RadioButton` with `icon` (before the label, gap 8 px), like the priority
  picker `TaskPriorityList`.

## Labels

Labels of a project (ADR-0035), artboards C and I of the stage 3 canvas; creation — B1–B4 of the
stage 4 canvas (ADR-0045).

- `LabelChip` (`presentation/shared/components/LabelChip`) — a pill `caption-med`, height 20, padding
  `2px 8px`, radius 8, colors `--label-<color>-bg`/`-text`; a name longer than 160 px ends with «…»
  and shows in full in `title`.
- `ColorSwatches` (`presentation/shared/components/ColorSwatches`) — 8 round 24 px swatches in the
  palette order, gap 12; the selected one has `outline: 2px solid var(--border-accent)`,
  `outline-offset: 2px`. A `radiogroup` of `radio` buttons named by the color.
- The picker `SelectLabelsModal` (`features/labels`) — a search field «Найти или создать метку», rows
  `CheckBox` + `LabelChip` (min height 36, padding `6px 4px`, gap 12), the whole row toggles; at 10
  selected the other rows are disabled — the checkbox and the chip at opacity 0.4 — and «Не больше 10 меток»
  shows under the list. No exact name
  match — the block «Создать метку «…»» on `--bg-secondary-2` (radius 8): it opens the caption «Цвет»,
  `ColorSwatches` and the preview chip with «Создать». `DialogButtons` with «Применить» on every width,
  full screen on a phone.
- The create-task form uses `SelectionField` with `ICONS.label`: selected labels are existing
  `LabelChip`s in a wrapping row with a 4 px gap. The field always opens `SelectLabelsModal`; without
  a project it shows «Сначала выберите проект, затем выберите метки» in `--text-secondary` instead of
  the options. Apply updates the Zustand draft even after the form unmounts. A manual or automatic
  project change clears IDs that belong to the previous project. Submit sends `labelIds` in the same
  create request, including an explicitly empty array — never a second label request (ADR-0045).
- `CheckBox` takes `disabled` (opacity 0.4, no change, `aria-disabled`) and `aria-label`.

## Notifications

Notifications (ADR-0038), artboard F of the stage 3 canvas.

- `UnreadBadge` (`presentation/shared/components/UnreadBadge`) — props `{ count, className }`;
  nothing for 0, «99+» above 99, `aria-label` «N непрочитанных». A pill: height 18, min width 18,
  padding `0 5px`, radius 9, `--icon-accent` background, `--text-primary-contrast` text 10/12 at
  weight 600 (`caption-2-med` at 600). No new tokens.
- `NotificationsPage` (`features/notifications`) — the title «Уведомления» and «Прочитать все»
  (`SubmitButton variant="text"`, opacity 0.6 when there is nothing unread); on a phone the button is
  at the top of the list on the right. A row `NotificationItem` — padding 12, radius 12, gap 12: the
  actor's `UserAvatar` or, for reminders, `ICONS.calendar` in a 32 px `--bg-secondary` circle
  (`--icon-critical` for overdue); the sentence 14/18 with the actor at weight 500; the comment start
  in `body-reg-2` gray; «DS-12 · Название» and the time in `caption-reg` gray, one line with «…»;
  unread — `--bg-secondary-2` and an 8 px `--icon-accent` dot. Opening `/notifications` reads nothing;
  a click marks only that row read and opens the task. Reading one/all updates the list and unread badge
  optimistically, restores both exact cache snapshots on error and invalidates on settlement. «Прочитать
  все» is enabled from the total unread count, with the loaded-list check only as a loading fallback, so
  older unread rows beyond the newest 100 do not disable it.
- Empty — `EmptyListState` with our picture (a bell in a light blue circle,
  `assets/elements/notifications-empty.svg`); loading — six `aria-busy` placeholder rows on
  `--bg-secondary`.
- The profile switch «Письма об уведомлениях» — `CheckBox` and the text (the text toggles too), under it
  the hint about 5 minutes or, without mail, «Почта не подключена администратором…» in
  `--text-secondary`. On a phone above sign-out; wider — the third block of the profile card with `h4`
  «Уведомления».

## People lists

Row — `UserAvatar` (photo or initials), name `body-med`, email `body-reg-2` in gray; no name —
email only. Badges next to the name: «вы», role. One column on a phone, wider — a grid
`repeat(auto-fill, minmax(320px, 1fr))`.

## Icons

SVG in `web/src/assets/icons/`, `currentColor` stroke 1.1–1.4 thick on a 24 px grid; registration —
`shared/config/icons.ts`, rendering — `Icon`. A new icon — in the same style, our own, no third-party
icon sets. Recolorable interface SVGs use `currentColor` for strokes and visible paths, never a fixed
color as a fallback. Their consumers set a semantic color explicitly: `color="var(--…)"` on `Icon` or
`style={{ color: "var(--…)" }}` on `IconButton`; the avatar placeholder fills with
`--avatar-placeholder-bg`, and the logo service mark uses `--border-accent`.

The expanded drawer uses `LogoMedium.svg` at 210 × 32 px; the collapsed drawer uses the separate
`LogoMark.svg` at 24 × 24 px, never a scaled or clipped wordmark. Both recolor through `currentColor`
with `--text-primary`, while the service mark keeps its accent rectangle.
