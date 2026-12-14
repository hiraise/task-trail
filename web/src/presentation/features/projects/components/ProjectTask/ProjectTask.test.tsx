import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { ProjectTask } from "./ProjectTask";

const statuses: TaskStatus[] = [
  { id: "open", name: "Открыта", isDefault: true, isResolved: false },
  { id: "done", name: "Готово", isDefault: false, isResolved: true },
];

const task = (fields: Partial<Task> = {}): Task => ({
  id: "task",
  projectId: "project",
  number: 42,
  key: "DS-42",
  name: "Проверить строку задачи",
  statusId: "open",
  priority: "normal",
  authorId: "anna",
  projectArchived: false,
  labels: [],
  subtasksTotal: 0,
  subtasksDone: 0,
  createdAt: "2026-12-10T08:00:00Z",
  updatedAt: "2026-12-10T08:00:00Z",
  ...fields,
});

function renderTask(fields: Partial<Task> = {}) {
  const currentTask = task(fields);
  const queryClient = new QueryClient();

  queryClient.setQueryData(QUERY_KEYS.task.statuses, statuses);

  return render(
    <QueryClientProvider client={queryClient}>
      <ProjectTask taskKey={currentTask.key} title={currentTask.name} task={currentTask} />
    </QueryClientProvider>,
  );
}

describe("ProjectTask", () => {
  it("keeps an active task name unstruck", () => {
    renderTask();

    expect(screen.getByText("Проверить строку задачи").className).not.toMatch(/resolved/);
  });

  it("strikes a resolved task name", () => {
    renderTask({ statusId: "done" });

    expect(screen.getByText("Проверить строку задачи").className).toMatch(/resolved/);
  });
});
