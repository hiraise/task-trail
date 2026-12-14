import { createContext, useContext } from "react";

export const CONTENT_WIDTH_STORAGE_KEY = "tasktrail.contentWidth";

export type ContentWidth = "full" | "fixed";

interface ContentWidthContextValue {
  contentWidth: ContentWidth;
  setContentWidth: (value: ContentWidth) => void;
}

export const ContentWidthContext = createContext<ContentWidthContextValue | null>(null);

export function useContentWidth() {
  const context = useContext(ContentWidthContext);

  if (!context) throw new Error("useContentWidth must be used within ContentWidthProvider");

  return context;
}
