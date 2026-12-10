import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";
import { tasksTexts } from "@/shared/locales/tasks";
import { TEXTS } from "@/shared/locales/texts";

import { useTaskMenuItems } from "./useTaskMenuItems";

vi.mock("@/presentation/shared/hooks/useGlobalModals", () => ({
  useGlobalModals: () => ({
    showMoveToArchive: vi.fn(),
    showDeleteItem: vi.fn(),
    showSelectParent: vi.fn(),
  }),
}));
vi.mock("./useDeleteTask", () => ({ useDeleteTask: () => ({ mutate: vi.fn() }) }));
vi.mock("./useSetTaskArchived", () => ({ useSetTaskArchived: () => ({ mutate: vi.fn() }) }));
vi.mock("./useChangeTaskParent", () => ({ useChangeTaskParent: () => ({ mutate: vi.fn() }) }));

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

function menu(currentTask?: Task) {
  const queryClient = new QueryClient();

  queryClient.setQueryData(QUERY_KEYS.task.statuses, statuses);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  const { result } = renderHook(() => useTaskMenuItems(currentTask), { wrapper });

  return result.current.menuItems.map((item) => item.label);
}

describe("useTaskMenuItems", () => {
  it("moves editing to the pencil and keeps ordinary active-task actions", () => {
    expect(menu(task())).toEqual([
      tasksTexts.makeSubtask,
      TEXTS.tasks.moveToArchive,
      TEXTS.tasks.delete,
    ]);
    expect(menu(task())).not.toContain(TEXTS.tasks.edit);
  });

  it("hides parent changes for a resolved task but keeps archive and delete", () => {
    expect(menu(task({ statusId: "done", parentId: "parent" }))).toEqual([
      TEXTS.tasks.moveToArchive,
      TEXTS.tasks.delete,
    ]);
  });

  it("keeps restore and delete available for an archived resolved task", () => {
    expect(menu(task({ statusId: "done", archivedAt: "2026-12-09T11:00:00Z" }))).toEqual([
      tasksTexts.restore,
      TEXTS.tasks.delete,
    ]);
  });
});
