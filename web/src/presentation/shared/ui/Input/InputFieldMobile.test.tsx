import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { authTexts } from "@/shared/locales/auth";

import { InputFieldMobile } from "./InputFieldMobile";

describe("InputFieldMobile password suffix", () => {
  it("uses one accessible toggle and preserves autocomplete", async () => {
    const user = userEvent.setup();

    render(
      <InputFieldMobile
        mode="password"
        showSuffixButton
        aria-label="Пароль"
        autoComplete="current-password"
      />,
    );

    const input = screen.getByLabelText("Пароль");
    const showButton = screen.getByRole("button", { name: authTexts.showPassword });

    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(showButton).toHaveAttribute("type", "button");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAttribute("autocomplete", "current-password");

    await user.click(showButton);

    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: authTexts.hidePassword })).toBeInTheDocument();
    expect(input).toHaveAttribute("autocomplete", "current-password");

    await user.click(screen.getByRole("button", { name: authTexts.hidePassword }));

    expect(input).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: authTexts.showPassword })).toBeInTheDocument();
  });

  it("has no suffix when showSuffixButton is false", () => {
    render(<InputFieldMobile mode="password" aria-label="Пароль" showSuffixButton={false} />);

    expect(screen.getByLabelText("Пароль")).toHaveAttribute("type", "password");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
