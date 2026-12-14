import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TaskEvent } from "@/domain/models/TaskEvent";
import { formatDate } from "@/shared/utils/formatters";

import { EventItem } from "./EventItem";

const createdAt = "2026-12-09T11:32:00Z";
const event: TaskEvent = {
  id: "reopen",
  taskId: "task",
  kind: "status_changed",
  actor: { id: "anna", email: "anna@example.com", username: "Анна Иванова" },
  fromStatusId: "done",
  toStatusId: "open",
  createdAt,
};

describe("EventItem", () => {
  it("shows the reopen transition with its actor and timestamp", () => {
    const names: Record<string, string> = { done: "Готово", open: "Открыта" };

    render(<EventItem event={event} statusName={(id) => names[id]} />);

    expect(screen.getByText("Готово → Открыта")).toBeInTheDocument();
    expect(screen.getByText("Анна Иванова")).toBeInTheDocument();

    const time = screen.getByRole("time");

    expect(time).toHaveAttribute("datetime", createdAt);
    expect(time).toHaveTextContent(formatDate(createdAt));
  });
});
