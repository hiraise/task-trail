import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ProjectMember } from "@/domain/models/ProjectMember";
import type { CurrentUser } from "@/domain/models/User";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

import { CommentInput } from "./CommentInput";

const ME = "33333333-3333-3333-3333-333333333333";
const ANNA = "11111111-1111-1111-1111-111111111111";
const NASTYA = "22222222-2222-2222-2222-222222222222";
const currentUser: CurrentUser = {
  id: ME,
  email: "me@example.com",
  username: "Анна Текущая",
  isAdmin: false,
  emailNotifications: true,
};
const members: ProjectMember[] = [
  { id: ME, username: currentUser.username, email: currentUser.email, role: "member" },
  { id: ANNA, username: "Анна Петрова", email: "anna@example.com", role: "member" },
  { id: NASTYA, username: "Анастасия Кравец", email: "kravets@example.com", role: "member" },
];

function renderInput(props: ComponentProps<typeof CommentInput>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  queryClient.setQueryData(QUERY_KEYS.auth.session, { isAuthenticated: true });
  queryClient.setQueryData(QUERY_KEYS.user.current, currentUser);

  return render(
    <QueryClientProvider client={queryClient}>
      <CommentInput {...props} />
    </QueryClientProvider>,
  );
}

describe("CommentInput mentions", () => {
  it("picks a member with the keyboard and sends the token", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    renderInput({ members, submitText: "Отправить", onSubmit });
    const field = screen.getByRole("combobox");

    await user.type(field, "Посмотри, @Ан");
    expect(screen.getAllByRole("option")).toHaveLength(2);

    await user.keyboard("{ArrowDown}{Enter}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(field).toHaveValue("Посмотри, @Анастасия Кравец ");

    await user.type(field, "и @анна");
    await user.click(screen.getByRole("option", { name: /Анна Петрова/ }));
    expect(field).toHaveValue("Посмотри, @Анастасия Кравец и @Анна Петрова ");

    await user.click(screen.getByRole("button", { name: "Отправить" }));
    expect(onSubmit).toHaveBeenCalledWith(
      `Посмотри, @[Анастасия Кравец](${NASTYA}) и @[Анна Петрова](${ANNA})`,
    );
  });

  it("does not suggest the current user in a new comment", async () => {
    const user = userEvent.setup();

    renderInput({ members, submitText: "Отправить", onSubmit: vi.fn() });
    const field = screen.getByRole("combobox");

    await user.type(field, "@Анна");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: /Анна Петрова/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Анна Текущая/ })).not.toBeInTheDocument();

    await user.clear(field);
    await user.type(field, "@Текущая");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("does not suggest the current user while editing a comment", async () => {
    const user = userEvent.setup();

    renderInput({
      initialValue: `@[Анна Петрова](${ANNA}), привет`,
      members,
      submitText: "Изменить",
      onSubmit: vi.fn(),
      onCancel: vi.fn(),
    });
    const field = screen.getByRole("combobox");

    await user.clear(field);
    await user.type(field, "@Анна");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: /Анна Петрова/ })).toBeInTheDocument();

    await user.clear(field);
    await user.type(field, "@Текущая");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("Escape closes the list without reaching window", async () => {
    const user = userEvent.setup();
    const onWindowEscape = vi.fn();

    renderInput({ members, submitText: "Отправить", onSubmit: vi.fn() });

    await user.type(screen.getByRole("combobox"), "@А");
    window.addEventListener("keydown", onWindowEscape);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onWindowEscape).not.toHaveBeenCalled();
    window.removeEventListener("keydown", onWindowEscape);
  });

  it("editing shows names, keeps the mention and cancel restores the decoded text", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    renderInput({
      initialValue: `@[Анна Петрова](${ANNA}), привет`,
      members,
      submitText: "Изменить",
      onSubmit,
      onCancel: vi.fn(),
    });
    const field = screen.getByRole("combobox");

    expect(field).toHaveValue("@Анна Петрова, привет");

    fireEvent.change(field, { target: { value: "что-то другое" } });
    await user.click(screen.getByRole("button", { name: "Отменить" }));
    expect(field).toHaveValue("@Анна Петрова, привет");

    await user.click(screen.getByRole("button", { name: "Изменить" }));
    expect(onSubmit).toHaveBeenCalledWith(`@[Анна Петрова](${ANNA}), привет`);
  });
});
