import { useCallback, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";

import {
  THEME_QUERY,
  THEME_STORAGE_KEY,
  ThemeContext,
  type ResolvedTheme,
  type ThemePreference,
} from "./ThemeContext";

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);

    return value === "light" || value === "dark" || value === "system" ? value : "system";
  } catch {
    return "system";
  }
}

function getServerSnapshot() {
  return false;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const mediaQuery = useMemo(
    () => (typeof window.matchMedia === "function" ? window.matchMedia(THEME_QUERY) : null),
    [],
  );
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!mediaQuery) return () => {};

      mediaQuery.addEventListener("change", onStoreChange);

      return () => mediaQuery.removeEventListener("change", onStoreChange);
    },
    [mediaQuery],
  );
  const getSnapshot = useCallback(() => mediaQuery?.matches ?? false, [mediaQuery]);
  const systemDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const resolvedTheme: ResolvedTheme = preference === "system" ? (systemDark ? "dark" : "light") : preference;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  const setPreference = useCallback((value: ThemePreference) => {
    setPreferenceState(value);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, value);
    } catch {
      // The choice still applies until the page is reloaded
    }
  }, []);
  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference }),
    [preference, resolvedTheme, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
