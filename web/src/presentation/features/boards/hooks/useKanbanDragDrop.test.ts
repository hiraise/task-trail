import type { DragEndEvent, DragOverEvent, DragStartEvent } from "@dnd-kit/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";

import type { Cell } from "../components/KanbanBoard/kanban";
import { useKanbanDragDrop } from "./useKanbanDragDrop";

const changeStatus = vi.fn();
const changeAssignee = vi.fn();

vi.mock("../../tasks/hooks", () => ({
  useChangeTaskStatus: () => ({ mutateAsync: changeStatus }),
  useChangeTaskAssignee: () => ({ mutateAsync: changeAssignee }),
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
  name: "Карточка",
  statusId: "open",
  assigneeId: "anna",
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

type Handlers = ReturnType<typeof useKanbanDragDrop>["handlers"];

const startEvent = (id: string) => ({ active: { id } }) as unknown as DragStartEvent;
const endEvent = (id: string) => ({ active: { id } }) as unknown as DragEndEvent;
const overEvent = (cell: Cell) =>
  ({ over: { data: { current: { cell } } } }) as unknown as DragOverEvent;

function hover(getHandlers: () => Handlers, id: string, cell: Cell) {
  act(() => getHandlers().onDragStart(startEvent(id)));
  act(() => getHandlers().onDragOver(overEvent(cell)));
}

async function drop(getHandlers: () => Handlers, id: string) {
  await act(async () => {
    getHandlers().onDragEnd(endEvent(id));
    await Promise.resolve();
  });
}

function renderDnd(currentTask: Task, memberIds = ["anna", "ivan"]) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  const membersByProject = new Map([["project", new Set(memberIds)]]);

  return renderHook(
    () =>
      useKanbanDragDrop({
        boardId: "board",
        tasks: [currentTask],
        statuses,
        membersByProject,
      }),
    { wrapper },
  );
}

describe("useKanbanDragDrop resolved drops", () => {
  beforeEach(() => {
    changeStatus.mockReset();
    changeAssignee.mockReset();
    changeStatus.mockImplementation(async ({ statusId }) => task({ statusId }));
    changeAssignee.mockImplementation(async ({ assigneeId }) => task({ assigneeId: assigneeId ?? undefined }));
  });

  it("rejects a resolved same-status lane change without optimistic movement or requests", async () => {
    const { result } = renderDnd(task({ statusId: "done" }));
    const getHandlers = () => result.current.handlers;

    hover(getHandlers, "task", { statusId: "done", laneKey: "ivan" });
    expect(result.current.tasks[0]).toMatchObject({ statusId: "done", assigneeId: "anna" });

    await drop(getHandlers, "task");
    expect(changeStatus).not.toHaveBeenCalled();
    expect(changeAssignee).not.toHaveBeenCalled();
  });

  it("rejects entering done with a lane change without either request", async () => {
    const { result } = renderDnd(task());
    const getHandlers = () => result.current.handlers;

    hover(getHandlers, "task", { statusId: "done", laneKey: "ivan" });
    expect(result.current.tasks[0]).toMatchObject({ statusId: "open", assigneeId: "anna" });

    await drop(getHandlers, "task");
    expect(changeStatus).not.toHaveBeenCalled();
    expect(changeAssignee).not.toHaveBeenCalled();
  });

  it("reopens with a lane change and commits status before assignee", async () => {
    const order: string[] = [];
    const { result } = renderDnd(task({ statusId: "done" }));
    const getHandlers = () => result.current.handlers;

    changeStatus.mockImplementation(async () => {
      order.push("status");

      return task({ statusId: "open" });
    });
    changeAssignee.mockImplementation(async () => {
      order.push("assignee");

      return task({ statusId: "open", assigneeId: "ivan" });
    });

    hover(getHandlers, "task", { statusId: "open", laneKey: "ivan" });
    expect(result.current.tasks[0]).toMatchObject({ statusId: "open", assigneeId: "ivan" });

    await drop(getHandlers, "task");
    await waitFor(() => expect(result.current.pending.size).toBe(0));

    expect(order).toEqual(["status", "assignee"]);
    expect(changeStatus).toHaveBeenCalledWith({ taskId: "task", statusId: "open" });
    expect(changeAssignee).toHaveBeenCalledWith({ taskId: "task", assigneeId: "ivan" });
  });

  it("allows entering done without an assignee change", async () => {
    const { result } = renderDnd(task());
    const getHandlers = () => result.current.handlers;

    hover(getHandlers, "task", { statusId: "done", laneKey: "anna" });
    await drop(getHandlers, "task");
    await waitFor(() => expect(result.current.pending.size).toBe(0));

    expect(changeStatus).toHaveBeenCalledWith({ taskId: "task", statusId: "done" });
    expect(changeAssignee).not.toHaveBeenCalled();
  });

  it("preserves project lane-membership eligibility", async () => {
    const { result } = renderDnd(task(), ["anna"]);
    const getHandlers = () => result.current.handlers;

    hover(getHandlers, "task", { statusId: "open", laneKey: "ivan" });
    await drop(getHandlers, "task");

    expect(changeStatus).not.toHaveBeenCalled();
    expect(changeAssignee).not.toHaveBeenCalled();
  });
});
