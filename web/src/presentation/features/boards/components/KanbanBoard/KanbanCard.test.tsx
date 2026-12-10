import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { KanbanCard } from "./KanbanCard";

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

const task = (fields: Partial<Task> = {}): Task => ({
  id: "task",
  projectId: "project",
  number: 42,
  key: "DS-42",
  name: "Проверить карточку на доске",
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

function renderCard(fields: Partial<Task> = {}, lifted = false) {
  const queryClient = new QueryClient();

  queryClient.setQueryData(QUERY_KEYS.task.statuses, statuses);

  return render(
    <QueryClientProvider client={queryClient}>
      <KanbanCard task={task(fields)} lifted={lifted} />
    </QueryClientProvider>,
  );
}

describe("KanbanCard", () => {
  it("keeps an active task name unstruck", () => {
    renderCard();

    expect(screen.getByText("Проверить карточку на доске").className).not.toMatch(/resolved/);
  });

  it("strikes a resolved task name, including the lifted drag-overlay card", () => {
    renderCard({ statusId: "done" }, true);

    expect(screen.getByText("Проверить карточку на доске").className).toMatch(/resolved/);
  });
});
