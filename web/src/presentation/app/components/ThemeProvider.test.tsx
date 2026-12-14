import { act, renderHook } from "@testing-library/react";

import { THEME_QUERY, THEME_STORAGE_KEY, useTheme, type ThemePreference } from "./ThemeContext";
import { ThemeProvider } from "./ThemeProvider";

type ChangeListener = (event: MediaQueryListEvent) => void;

function installMatchMedia(initialMatches = false) {
  let matches = initialMatches;
  const listeners = new Set<ChangeListener>();
  const query = {
    get matches() {
      return matches;
    },
    media: THEME_QUERY,
    addEventListener: vi.fn((type: string, listener: ChangeListener) => {
      if (type === "change") listeners.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: ChangeListener) => {
      if (type === "change") listeners.delete(listener);
    }),
  } as unknown as MediaQueryList;

  vi.stubGlobal("matchMedia", vi.fn(() => query));

  return {
    query,
    setMatches(value: boolean) {
      matches = value;
      const event = { matches, media: THEME_QUERY } as MediaQueryListEvent;

      listeners.forEach((listener) => listener(event));
    },
    listenerCount() {
      return listeners.size;
    },
  };
}

function renderTheme() {
  return renderHook(() => useTheme(), { wrapper: ThemeProvider });
}

function expectRootTheme(theme: "light" | "dark") {
  expect(document.documentElement).toHaveAttribute("data-theme", theme);
  expect(document.documentElement.style.colorScheme).toBe(theme);
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    document.documentElement.style.removeProperty("color-scheme");
  });

  it("defaults to system and resolves a dark operating system", () => {
    installMatchMedia(true);

    const { result } = renderTheme();

    expect(result.current.preference).toBe("system");
    expect(result.current.resolvedTheme).toBe("dark");
    expectRootTheme("dark");
  });

  it.each(["", "invalid", "DARK"])("falls back to system for stored %p", (value) => {
    localStorage.setItem(THEME_STORAGE_KEY, value);
    installMatchMedia(false);

    const { result } = renderTheme();

    expect(result.current.preference).toBe("system");
    expect(result.current.resolvedTheme).toBe("light");
    expectRootTheme("light");
  });

  it("falls back to system when storage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage unavailable");
    });
    installMatchMedia(true);

    const { result } = renderTheme();

    expect(result.current.preference).toBe("system");
    expect(result.current.resolvedTheme).toBe("dark");
  });

  it.each([
    ["light", true, "light"],
    ["dark", false, "dark"],
  ] as const)("keeps stored %s independent of the operating system", (preference, osDark, resolved) => {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
    installMatchMedia(osDark);

    const { result } = renderTheme();

    expect(result.current.preference).toBe(preference);
    expect(result.current.resolvedTheme).toBe(resolved);
    expectRootTheme(resolved);
  });

  it("persists every preference and updates root attributes", () => {
    installMatchMedia(false);
    const { result } = renderTheme();

    const choices: [ThemePreference, "light" | "dark"][] = [
      ["dark", "dark"],
      ["light", "light"],
      ["system", "light"],
    ];

    for (const [preference, resolved] of choices) {
      act(() => result.current.setPreference(preference));

      expect(result.current.preference).toBe(preference);
      expect(result.current.resolvedTheme).toBe(resolved);
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(preference);
      expectRootTheme(resolved);
    }
  });

  it("applies operating-system changes only in system mode", () => {
    const media = installMatchMedia(false);
    const { result } = renderTheme();

    act(() => media.setMatches(true));
    expect(result.current.resolvedTheme).toBe("dark");
    expectRootTheme("dark");

    act(() => result.current.setPreference("light"));
    act(() => media.setMatches(false));
    act(() => media.setMatches(true));
    expect(result.current.resolvedTheme).toBe("light");
    expectRootTheme("light");

    act(() => result.current.setPreference("dark"));
    act(() => media.setMatches(false));
    expect(result.current.resolvedTheme).toBe("dark");
    expectRootTheme("dark");
  });

  it("keeps the session choice when storage cannot be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage unavailable");
    });
    installMatchMedia(false);
    const { result } = renderTheme();

    act(() => result.current.setPreference("dark"));

    expect(result.current.preference).toBe("dark");
    expect(result.current.resolvedTheme).toBe("dark");
    expectRootTheme("dark");
  });

  it("removes the media query listener on unmount", () => {
    const media = installMatchMedia(false);
    const { unmount } = renderTheme();

    expect(media.listenerCount()).toBe(1);
    unmount();

    expect(media.query.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));
    expect(media.listenerCount()).toBe(0);
  });
});
