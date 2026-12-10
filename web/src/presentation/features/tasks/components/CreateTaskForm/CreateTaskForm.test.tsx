import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Label } from "@/domain/models/Label";

import { useCreateTaskFormStore } from "../../store/createTaskFormStore";

import { CreateTaskForm } from "./CreateTaskForm";

const createTask = vi.fn();
const showSelectLabels = vi.fn();
const showSelectAssignee = vi.fn();
const showSelectProject = vi.fn();
const showChangePriority = vi.fn();
const showChangeDueDate = vi.fn();

const labels: Label[] = [
  { id: "label-1", projectId: "project-a", name: "Баг", color: "red" },
  { id: "label-2", projectId: "project-a", name: "Дизайн", color: "purple" },
];

vi.mock("@/presentation/shared/hooks/useGlobalModals", () => ({
  useGlobalModals: () => ({
    showSelectLabels,
    showSelectAssignee,
    showSelectProject,
    showChangePriority,
    showChangeDueDate,
  }),
}));
vi.mock("../../../projects/hooks", () => ({
  useProject: (projectId?: string) => ({
    data: projectId ? { id: projectId, name: "Проект А" } : undefined,
  }),
  useProjectMembers: () => ({ data: [] }),
}));
vi.mock("../../../labels/hooks", () => ({
  useProjectLabels: (projectId: string) => ({ data: projectId === "project-a" ? labels : [] }),
}));
vi.mock("../../hooks", () => ({
  useCreateTask: () => ({ mutateAsync: createTask }),
}));

function renderForm() {
  const onSubmit = vi.fn();
  const view = render(<CreateTaskForm onSubmit={onSubmit} />);

  return { ...view, onSubmit };
}

describe("CreateTaskForm labels", () => {
  beforeEach(() => {
    useCreateTaskFormStore.getState().reset();
    vi.resetAllMocks();
    createTask.mockResolvedValue({});
    showSelectLabels.mockResolvedValue(undefined);
  });

  it("opens the picker with the current project and label IDs", async () => {
    const user = userEvent.setup();

    useCreateTaskFormStore.getState().setProjectId("project-a");
    useCreateTaskFormStore.getState().setLabelIds(["label-1"]);
    renderForm();

    await user.click(screen.getByRole("button", { name: "Баг" }));

    expect(showSelectLabels).toHaveBeenCalledWith({ projectId: "project-a", labelIds: ["label-1"] });
  });

  it("opens the picker without a project instead of hiding that state", async () => {
    const user = userEvent.setup();

    renderForm();

    await user.click(screen.getByRole("button", { name: "Метки" }));

    expect(showSelectLabels).toHaveBeenCalledWith({ projectId: undefined, labelIds: [] });
  });

  it("keeps an Apply result when the form was unmounted while the picker was open", async () => {
    const user = userEvent.setup();
    let applyLabels!: (ids: string[]) => void;

    showSelectLabels.mockReturnValue(
      new Promise<string[]>((resolve) => {
        applyLabels = resolve;
      }),
    );
    useCreateTaskFormStore.getState().setProjectId("project-a");
    const view = renderForm();

    await user.click(screen.getByRole("button", { name: "Метки" }));
    view.unmount();
    applyLabels(["label-1", "label-2"]);

    await waitFor(() => {
      expect(useCreateTaskFormStore.getState().labelIds).toEqual(["label-1", "label-2"]);
    });

    renderForm();
    expect(screen.getByText("Баг")).toBeInTheDocument();
    expect(screen.getByText("Дизайн")).toBeInTheDocument();

    await user.click(screen.getByText("Баг"));
    expect(showSelectLabels).toHaveBeenLastCalledWith({
      projectId: "project-a",
      labelIds: ["label-1", "label-2"],
    });
  });

  it("submits the selected label IDs in one create call", async () => {
    const user = userEvent.setup();

    useCreateTaskFormStore.getState().setProjectId("project-a");
    useCreateTaskFormStore.getState().setLabelIds(["label-1", "label-2"]);
    const { onSubmit } = renderForm();

    await user.type(screen.getByPlaceholderText("Название задачи"), "Новая задача");
    await user.click(screen.getByRole("button", { name: "Создать задачу" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(createTask).toHaveBeenCalledTimes(1);
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "project-a", labelIds: ["label-1", "label-2"] }),
    );
  });
});
