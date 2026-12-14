import { beforeEach, describe, expect, it } from "vitest";

import { useCreateTaskFormStore } from "./createTaskFormStore";

const state = () => useCreateTaskFormStore.getState();

describe("createTaskFormStore labels", () => {
  beforeEach(() => {
    state().reset();
  });

  it("unrelated and same-project updates preserve label IDs", () => {
    state().setProjectId("project-a");
    state().setLabelIds(["label-a", "label-b"]);

    state().setName("Новая задача");
    state().setDescription("Описание");
    state().setProjectId("project-a");
    state().limitProjects(["project-a", "project-b"]);

    expect(state().labelIds).toEqual(["label-a", "label-b"]);
  });

  it("changing the project manually clears label IDs", () => {
    state().setProjectId("project-a");
    state().setLabelIds(["label-a"]);

    state().setProjectId("project-b");

    expect(state().labelIds).toEqual([]);
  });

  it("automatic project selection clears the previous project's label IDs", () => {
    state().setProjectId("project-a");
    state().setLabelIds(["label-a"]);

    state().limitProjects(["project-b"]);

    expect(state().projectId).toBe("project-b");
    expect(state().labelIds).toEqual([]);
  });

  it("removing the project through project limits clears label IDs", () => {
    state().setProjectId("project-a");
    state().setLabelIds(["label-a"]);

    state().limitProjects(["project-b", "project-c"]);

    expect(state().projectId).toBeUndefined();
    expect(state().labelIds).toEqual([]);
  });

  it("reset clears label IDs", () => {
    state().setProjectId("project-a");
    state().setLabelIds(["label-a"]);

    state().reset();

    expect(state().labelIds).toEqual([]);
  });
});
