import { render } from "@testing-library/react";

import { ContentWidthProvider } from "@/presentation/app/components/ContentWidthProvider";
import { CONTENT_WIDTH_STORAGE_KEY } from "@/presentation/shared/hooks/useContentWidth";

import { DesktopTemplate } from "./DesktopTemplate";

vi.mock("../Drawer", () => ({ Drawer: () => null }));

function setup() {
  return render(
    <ContentWidthProvider>
      <DesktopTemplate>Content</DesktopTemplate>
    </ContentWidthProvider>,
  );
}

describe("DesktopTemplate content width", () => {
  beforeEach(() => localStorage.clear());

  it("uses the previous full-screen shell by default", () => {
    const { container } = setup();

    expect(container.firstElementChild).toHaveAttribute("data-content-width", "full");
  });

  it("uses the fixed shell when that preference is saved", () => {
    localStorage.setItem(CONTENT_WIDTH_STORAGE_KEY, "fixed");
    const { container } = setup();

    expect(container.firstElementChild).toHaveAttribute("data-content-width", "fixed");
  });
});
