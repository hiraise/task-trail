import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { TaskList } from "./TaskList";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a href="#" className={className}>
      {children}
    </a>
  ),
}));

const statuses: TaskStatus[] = [
  { id: "open", name: "Открыта", isDefault: true, isResolved: false },
  { id: "done", name: "Готово", isDefault: false, isResolved: true },
];

const task = (id: string, fields: Partial<Task> = {}): Task => ({
  id,
  projectId: "project",
  number: 1,
  key: `DS-${id}`,
  name: `Задача ${id}`,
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

describe("TaskList", () => {
  it("strikes only resolved task names", () => {
    const queryClient = new QueryClient();

    queryClient.setQueryData(QUERY_KEYS.task.statuses, statuses);
    render(
      <QueryClientProvider client={queryClient}>
        <TaskList
          tasks={[task("active", { name: "Активная задача" }), task("resolved", { name: "Решённая задача", statusId: "done" })]}
          projectNames={new Map([["project", "Дизайн-система"]])}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText("Активная задача").className).not.toMatch(/resolved/);
    expect(screen.getByText("Решённая задача").className).toMatch(/resolved/);
  });
});
