import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SelectLabelsProps } from "@/presentation/shared/hooks/useGlobalModals";

import { SelectLabelsModal } from "./SelectLabelsModal";

let modalProps: SelectLabelsProps;

vi.mock("@/presentation/shared", () => ({
  BaseModal: ({ children, title }: { children: ReactNode; title: string }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
  DialogButtons: ({ onClose, onApply }: { onClose: () => void; onApply: () => void }) => (
    <>
      <button onClick={onClose}>Отмена</button>
      <button onClick={onApply}>Применить</button>
    </>
  ),
}));
vi.mock("@/presentation/shared/hooks", () => ({
  useGlobalModalProps: () => modalProps,
}));
vi.mock("../../components", () => ({
  LabelOptions: ({ selectedIds, onChange }: { selectedIds: string[]; onChange: (ids: string[]) => void }) => (
    <div data-testid="label-options">
      <span>{selectedIds.join(",")}</span>
      <button onClick={() => onChange(["label-2"])}>Выбрать другую метку</button>
    </div>
  ),
}));

describe("SelectLabelsModal", () => {
  beforeEach(() => {
    modalProps = { labelIds: [] };
  });

  it("explains that labels require a project instead of rendering the options", () => {
    render(<SelectLabelsModal isOpen onClose={vi.fn()} />);

    expect(screen.getByText("Сначала выберите проект, затем выберите метки")).toBeInTheDocument();
    expect(screen.queryByTestId("label-options")).not.toBeInTheDocument();
  });

  it("applies the selected label IDs", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    modalProps = { projectId: "project-a", labelIds: ["label-1"] };
    render(<SelectLabelsModal isOpen onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Выбрать другую метку" }));
    await user.click(screen.getByRole("button", { name: "Применить" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith(["label-2"]);
  });
});
