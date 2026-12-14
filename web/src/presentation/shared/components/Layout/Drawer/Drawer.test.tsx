import { fireEvent, render, screen } from "@testing-library/react";

import { TEXTS } from "@/shared/locales/texts";

import { Drawer } from "./Drawer";

vi.mock("@/presentation/shared/hooks", () => ({
  useGetCurrentUser: () => ({ data: undefined }),
  useUnreadNotifications: () => ({ data: 0 }),
}));

vi.mock("./NavItem", () => ({ NavItem: () => null }));

describe("Drawer", () => {
  it("switches between the full logo and service mark with aria-expanded", () => {
    render(<Drawer />);

    const collapseButton = screen.getByRole("button", { name: TEXTS.drawer.collapse });

    expect(collapseButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("drawer-logo-full")).toBeInTheDocument();
    expect(screen.queryByTestId("drawer-logo-mark")).not.toBeInTheDocument();

    fireEvent.click(collapseButton);

    const expandButton = screen.getByRole("button", { name: TEXTS.drawer.expand });

    expect(expandButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("drawer-logo-mark")).toBeInTheDocument();
    expect(screen.queryByTestId("drawer-logo-full")).not.toBeInTheDocument();

    fireEvent.click(expandButton);

    expect(screen.getByRole("button", { name: TEXTS.drawer.collapse })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByTestId("drawer-logo-full")).toBeInTheDocument();
    expect(screen.queryByTestId("drawer-logo-mark")).not.toBeInTheDocument();
  });
});
