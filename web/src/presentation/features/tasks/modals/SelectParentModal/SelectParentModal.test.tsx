import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { InputHTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Task } from "@/domain/models/Task";
import type { TaskStatus } from "@/domain/models/TaskStatus";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { SelectParentModal } from "./SelectParentModal";

let candidates: Task[] = [];
let selectedTask: Task;

vi.mock("@/presentation/shared", () => ({
  BaseModal: ({ children, title }: { children: ReactNode; title: string }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
  SearchField: (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  SubmitButton: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock("@/presentation/shared/hooks", () => ({ useDevice: () => "desktop" }));
vi.mock("@/presentation/shared/hooks/useGlobalModalProps", () => ({
  useGlobalModalProps: () => ({ projectId: "project", taskId: "current" }),
}));
vi.mock("../../hooks", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useProjectTasks: () => ({ data: candidates }),
  useTask: () => ({ data: selectedTask }),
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

function renderModal() {
  const queryClient = new QueryClient();
  const onClose = vi.fn();

  queryClient.setQueryData(QUERY_KEYS.task.statuses, statuses);
  render(
    <QueryClientProvider client={queryClient}>
      <SelectParentModal isOpen onClose={onClose} />
    </QueryClientProvider>,
  );

  return onClose;
}

describe("SelectParentModal", () => {
  beforeEach(() => {
    selectedTask = task("current");
    candidates = [
      selectedTask,
      task("active", { name: "Активный родитель" }),
      task("resolved", { name: "Решённый родитель", statusId: "done" }),
    ];
  });

  it("keeps resolved candidates readable and struck but disables their selection", async () => {
    const user = userEvent.setup();
    const onClose = renderModal();
    const activeName = screen.getByText("Активный родитель");
    const resolvedName = screen.getByText("Решённый родитель");
    const resolvedRow = resolvedName.closest("button")!;

    expect(activeName.className).not.toMatch(/resolved/);
    expect(resolvedName.className).toMatch(/resolved/);
    expect(resolvedRow).toBeDisabled();

    await user.click(resolvedRow);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(activeName);
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ id: "active" }));
  });
});
