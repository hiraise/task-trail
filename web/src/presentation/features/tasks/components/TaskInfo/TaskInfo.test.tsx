import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProjectDetails } from "@/domain/models/Project";
import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { TaskInfo } from "./TaskInfo";

const showEditTask = vi.fn();
const actions = {
  changeStatus: vi.fn(),
  changePriority: vi.fn(),
  changeDueDate: vi.fn(),
  selectAssignee: vi.fn(),
  selectLabels: vi.fn(),
  selectProject: vi.fn(),
};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a>,
}));

vi.mock("@/presentation/shared/hooks/useGlobalModals", () => ({
  useGlobalModals: () => ({ showEditTask, closeAllModals: vi.fn() }),
}));

vi.mock("../../hooks", () => ({
  useTask: () => ({ data: undefined }),
  useTaskActions: () => actions,
}));

const open: TaskStatus = { id: "open", name: "Открыта", isDefault: true, isResolved: false };
const done: TaskStatus = { id: "done", name: "Готово", isDefault: false, isResolved: true };

const task = (fields: Partial<Task> = {}): Task => ({
  id: "task",
  projectId: "project",
  number: 42,
  key: "DS-42",
  name: "Проверить экран задачи",
  statusId: "open",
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

const project: ProjectDetails = {
  id: "project",
  name: "Дизайн-система",
  key: "DS",
  tasksCount: 1,
  role: "member",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

function renderInfo(status: TaskStatus = open, fields: Partial<Task> = {}) {
  const currentTask = task({ statusId: status.id, ...fields });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  queryClient.setQueryData(QUERY_KEYS.task.statuses, [open, done]);
  const result = render(
    <QueryClientProvider client={queryClient}>
      <TaskInfo task={currentTask} project={project} status={status} menuItems={[]} />
    </QueryClientProvider>,
  );

  return { ...result, currentTask };
}

describe("TaskInfo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens title and description editing with the pencil and keeps active fields clickable", async () => {
    const user = userEvent.setup();
    const { currentTask } = renderInfo();

    const pencil = screen.getByRole("button", { name: "Редактировать задачу" });

    expect(pencil).toBeEnabled();
    await user.click(pencil);

    expect(showEditTask).toHaveBeenCalledWith(currentTask);
    expect(screen.getByRole("button", { name: "Ответственный: Не назначен" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Проект: Дизайн-система" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Приоритет: Обычный" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Срок: Без срока" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Метки: Добавить" })).toBeInTheDocument();
  });

  it("keeps the resolved detail title unstruck, disables content editing and leaves status reopening available", async () => {
    const user = userEvent.setup();

    renderInfo(done);

    expect(screen.getByRole("heading", { name: "Проверить экран задачи" }).className).not.toMatch(/resolved/);
    expect(screen.getByRole("button", { name: "Редактировать задачу" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Ответственный: Не назначен" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Проект: Дизайн-система" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Приоритет: Обычный" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Срок: Без срока" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Метки: Добавить" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Готово" }));
    expect(actions.changeStatus).toHaveBeenCalledTimes(1);
    expect(showEditTask).not.toHaveBeenCalled();
  });

  it("keeps an archived task read-only", () => {
    renderInfo(open, { archivedAt: "2026-12-09T11:00:00Z" });

    expect(screen.getByRole("button", { name: "Редактировать задачу" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Проект: Дизайн-система" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Открыта" })).not.toBeInTheDocument();
  });
});
