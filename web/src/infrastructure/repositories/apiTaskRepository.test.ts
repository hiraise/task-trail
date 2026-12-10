import { beforeEach, describe, expect, it, vi } from "vitest";

import axiosClient from "../http/axiosClient";

import { taskRepository } from "./apiTaskRepository";

vi.mock("../http/axiosClient", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const http = vi.mocked(axiosClient);

const createdTask = {
  id: "task-a",
  projectId: "project-a",
  number: 1,
  key: "PA-1",
  name: "Новая задача",
  description: null,
  statusId: "open",
  priority: "normal",
  dueDate: null,
  authorId: "anna",
  assigneeId: null,
  archivedAt: null,
  projectArchived: false,
  labels: [],
  parentId: null,
  subtasksTotal: 0,
  subtasksDone: 0,
  createdAt: "2026-12-10T08:00:00Z",
  updatedAt: "2026-12-10T08:00:00Z",
};

describe("apiTaskRepository.create", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    http.post.mockResolvedValue(createdTask);
  });

  it("sends label IDs in the create POST without a follow-up label PUT", async () => {
    await taskRepository.create({
      projectId: "project-a",
      name: "Новая задача",
      labelIds: ["label-a", "label-b"],
    });

    expect(http.post).toHaveBeenCalledTimes(1);
    expect(http.post).toHaveBeenCalledWith("/v1/tasks", {
      projectId: "project-a",
      name: "Новая задача",
      description: null,
      assigneeId: null,
      labelIds: ["label-a", "label-b"],
    });
    expect(http.put).not.toHaveBeenCalled();
  });

  it("keeps an explicitly empty label ID array in the POST body", async () => {
    await taskRepository.create({ projectId: "project-a", name: "Новая задача", labelIds: [] });

    expect(http.post).toHaveBeenCalledWith("/v1/tasks", expect.objectContaining({ labelIds: [] }));
    expect(http.put).not.toHaveBeenCalled();
  });
});
