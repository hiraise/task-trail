import { useCallback, useEffect, useMemo, useState } from "react";

import {
  CONTENT_WIDTH_STORAGE_KEY,
  ContentWidthContext,
  type ContentWidth,
} from "@/presentation/shared/hooks/useContentWidth";

function readContentWidth(): ContentWidth {
  try {
    return localStorage.getItem(CONTENT_WIDTH_STORAGE_KEY) === "fixed" ? "fixed" : "full";
  } catch {
    return "full";
  }
}

export function ContentWidthProvider({ children }: { children: React.ReactNode }) {
  const [contentWidth, setContentWidthState] = useState<ContentWidth>(readContentWidth);

  const setContentWidth = useCallback((value: ContentWidth) => {
    setContentWidthState(value);

    try {
      localStorage.setItem(CONTENT_WIDTH_STORAGE_KEY, value);
    } catch {
      // The choice still applies until the page is reloaded
    }
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== CONTENT_WIDTH_STORAGE_KEY) return;

      setContentWidthState(event.newValue === "fixed" ? "fixed" : "full");
    };

    window.addEventListener("storage", handleStorage);

    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const value = useMemo(() => ({ contentWidth, setContentWidth }), [contentWidth, setContentWidth]);

  return <ContentWidthContext.Provider value={value}>{children}</ContentWidthContext.Provider>;
}
