import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ProjectDetails } from "@/domain/models/Project";
import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { TaskPage } from "./TaskPage";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({}),
}));
vi.mock("@/presentation/shared", () => ({ BackButton: () => null }));
vi.mock("@/presentation/shared/components/Layout", () => ({ TopBarBackMobile: () => null }));
vi.mock("@/presentation/shared/hooks/useGlobalModals", () => ({
  useGlobalModals: () => ({ showTaskSettings: vi.fn() }),
}));
vi.mock("../../components", () => ({
  TaskInfo: () => <div data-testid="task-info" />,
  TaskSubtasks: ({ readOnly }: { readOnly: boolean }) => (
    <div data-testid="subtasks" data-read-only={readOnly} />
  ),
  TaskAttachments: ({ readOnly }: { readOnly: boolean }) => (
    <div data-testid="attachments" data-read-only={readOnly} />
  ),
  TaskActivity: () => <div data-testid="activity" />,
}));
vi.mock("../../hooks", () => ({
  useTaskDetail: () => ({ data: detail }),
  useTaskMenuItems: () => ({ menuItems: [] }),
}));

const task: Task = {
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
};

const project: ProjectDetails = {
  id: "project",
  name: "Дизайн-система",
  key: "DS",
  tasksCount: 1,
  role: "member",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

const status: TaskStatus = { id: "done", name: "Готово", isDefault: false, isResolved: true };
const detail = { task, project, status, assignee: undefined };

describe("TaskPage", () => {
  it("passes resolved read-only state to subtasks and attachments without disabling the feed", () => {
    const queryClient = new QueryClient();

    queryClient.setQueryData(QUERY_KEYS.task.statuses, [status]);
    render(
      <QueryClientProvider client={queryClient}>
        <TaskPage taskId="task" />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId("task-info")).toBeInTheDocument();
    expect(screen.getByTestId("subtasks")).toHaveAttribute("data-read-only", "true");
    expect(screen.getByTestId("attachments")).toHaveAttribute("data-read-only", "true");
    expect(screen.getByTestId("activity")).toBeInTheDocument();
  });
});
