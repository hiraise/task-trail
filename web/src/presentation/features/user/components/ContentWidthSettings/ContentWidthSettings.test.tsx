import { fireEvent, render, screen } from "@testing-library/react";

import { ContentWidthProvider } from "@/presentation/app/components/ContentWidthProvider";
import { CONTENT_WIDTH_STORAGE_KEY } from "@/presentation/shared/hooks/useContentWidth";
import { TEXTS } from "@/shared/locales/texts";

import { ContentWidthSettings } from "./ContentWidthSettings";

function setup() {
  return render(
    <ContentWidthProvider>
      <ContentWidthSettings />
    </ContentWidthProvider>,
  );
}

describe("ContentWidthSettings", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to full width and saves the fixed choice", () => {
    setup();

    const full = screen.getByRole("radio", { name: TEXTS.profile.contentWidthFull });
    const fixed = screen.getByRole("radio", { name: TEXTS.profile.contentWidthFixed });

    expect(full).toBeChecked();
    expect(fixed).not.toBeChecked();

    fireEvent.click(fixed);

    expect(fixed).toBeChecked();
    expect(full).not.toBeChecked();
    expect(localStorage.getItem(CONTENT_WIDTH_STORAGE_KEY)).toBe("fixed");
  });

  it("restores the saved choice and switches back to full width", () => {
    localStorage.setItem(CONTENT_WIDTH_STORAGE_KEY, "fixed");
    setup();

    const full = screen.getByRole("radio", { name: TEXTS.profile.contentWidthFull });
    const fixed = screen.getByRole("radio", { name: TEXTS.profile.contentWidthFixed });

    expect(fixed).toBeChecked();

    fireEvent.click(full);

    expect(full).toBeChecked();
    expect(fixed).not.toBeChecked();
    expect(localStorage.getItem(CONTENT_WIDTH_STORAGE_KEY)).toBe("full");
  });

  it("follows changes from another tab", () => {
    setup();

    fireEvent(
      window,
      new StorageEvent("storage", { key: CONTENT_WIDTH_STORAGE_KEY, newValue: "fixed" }),
    );

    expect(screen.getByRole("radio", { name: TEXTS.profile.contentWidthFixed })).toBeChecked();
    expect(screen.getByRole("radio", { name: TEXTS.profile.contentWidthFull })).not.toBeChecked();
  });

  it("falls back to full width for an invalid stored value", () => {
    localStorage.setItem(CONTENT_WIDTH_STORAGE_KEY, "invalid");
    setup();

    expect(screen.getByRole("radio", { name: TEXTS.profile.contentWidthFull })).toBeChecked();
  });
});
