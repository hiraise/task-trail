import { fireEvent, render, screen } from "@testing-library/react";

import { useTheme, type ThemePreference } from "@/presentation/app/components";
import { TEXTS } from "@/shared/locales/texts";

import { ThemeSelector } from "./ThemeSelector";

vi.mock("@/presentation/app/components", () => ({ useTheme: vi.fn() }));

const setPreference = vi.fn();

function mockPreference(preference: ThemePreference) {
  vi.mocked(useTheme).mockReturnValue({
    preference,
    resolvedTheme: preference === "dark" ? "dark" : "light",
    setPreference,
  });
}

describe("ThemeSelector", () => {
  beforeEach(() => {
    setPreference.mockReset();
    mockPreference("system");
  });

  it("renders the labeled group, all options and the current selection", () => {
    mockPreference("dark");
    render(<ThemeSelector />);

    expect(screen.getByRole("radiogroup", { name: TEXTS.profile.theme })).toBeInTheDocument();
    const system = screen.getByRole("radio", { name: TEXTS.profile.themeSystem });
    const light = screen.getByRole("radio", { name: TEXTS.profile.themeLight });
    const dark = screen.getByRole("radio", { name: TEXTS.profile.themeDark });

    expect(system).not.toBeChecked();
    expect(light).not.toBeChecked();
    expect(dark).toBeChecked();
    [system, light, dark].forEach((radio) => expect(radio).toHaveAttribute("name", "colorTheme"));
  });

  it.each([
    [TEXTS.profile.themeSystem, "system"],
    [TEXTS.profile.themeLight, "light"],
    [TEXTS.profile.themeDark, "dark"],
  ] as const)("calls the setter for %s", (label, preference) => {
    mockPreference(preference === "system" ? "dark" : "system");
    render(<ThemeSelector />);

    fireEvent.click(screen.getByRole("radio", { name: label }));

    expect(setPreference).toHaveBeenCalledTimes(1);
    expect(setPreference).toHaveBeenCalledWith(preference);
  });
});
