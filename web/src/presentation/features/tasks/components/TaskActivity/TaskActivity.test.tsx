import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskComment } from "@/domain/models/TaskComment";
import type { TaskEvent } from "@/domain/models/TaskEvent";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import type { User } from "@/domain/models/User";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { TaskActivity } from "./TaskActivity";

const anna: User = { id: "anna", email: "anna@example.com", username: "Анна Иванова" };

vi.mock("@/presentation/shared/hooks", () => ({
  useGetCurrentUser: () => ({ data: anna }),
}));
vi.mock("@/presentation/shared/hooks/useGlobalModals", () => ({
  useGlobalModals: () => ({ showConfirm: vi.fn() }),
}));
vi.mock("../../../projects/hooks", () => ({
  useProjectMembers: () => ({ data: [{ ...anna, role: "member" }] }),
}));

const statuses: TaskStatus[] = [
  { id: "open", name: "Открыта", isDefault: true, isResolved: false },
  { id: "done", name: "Готово", isDefault: false, isResolved: true },
];

const task = (fields: Partial<Task> = {}): Task => ({
  id: "task",
  projectId: "project",
  number: 42,
  key: "DS-42",
  name: "Проверить экран задачи",
  statusId: "done",
  priority: "normal",
  authorId: "anna",
  projectArchived: false,
  labels: [],
  subtasksTotal: 0,
  subtasksDone: 0,
  createdAt: "2026-12-09T10:00:00Z",
  updatedAt: "2026-12-09T10:00:00Z",
  ...fields,
});

const comment: TaskComment = {
  id: "comment",
  taskId: "task",
  author: anna,
  text: "Комментарий после завершения",
  createdAt: new Date().toISOString(),
};

const reopen: TaskEvent = {
  id: "reopen",
  taskId: "task",
  kind: "status_changed",
  actor: anna,
  fromStatusId: "done",
  toStatusId: "open",
  createdAt: "2026-12-09T11:00:00Z",
};

function renderActivity(fields: Partial<Task> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  queryClient.setQueryData(QUERY_KEYS.task.statuses, statuses);
  queryClient.setQueryData(QUERY_KEYS.task.comments("task"), [comment]);
  queryClient.setQueryData(QUERY_KEYS.task.events("task"), [reopen]);

  return render(
    <QueryClientProvider client={queryClient}>
      <TaskActivity task={task(fields)} role="member" />
    </QueryClientProvider>,
  );
}

describe("TaskActivity", () => {
  it("keeps new comments, ordinary comment menus and reopen history available for a resolved task", async () => {
    const user = userEvent.setup();

    renderActivity();

    expect(screen.getByRole("combobox", { name: "Комментарий" })).toBeInTheDocument();
    expect(screen.getByText("Комментарий после завершения")).toBeInTheDocument();
    expect(screen.getByText("Готово → Открыта")).toBeInTheDocument();

    const buttons = screen.getAllByRole("button");

    expect(buttons).toHaveLength(1);
    await user.click(buttons[0]);

    expect(screen.getByRole("menuitem", { name: "Редактировать" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Удалить" })).toBeInTheDocument();
  });

  it("still disables comment input and menus for an archived task", () => {
    renderActivity({ archivedAt: "2026-12-09T12:00:00Z" });

    expect(screen.queryByRole("combobox", { name: "Комментарий" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Комментарий после завершения")).toBeInTheDocument();
  });
});
