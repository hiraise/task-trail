import { Toaster } from "sonner";

import { ContentWidthProvider } from "./ContentWidthProvider";
import { GlobalModalProvider } from "./GlobalModalContext";
import { GlobalModalManager } from "./GlobalModalManager";
import { useTheme } from "./ThemeContext";
import { ThemeProvider } from "./ThemeProvider";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();

  return <Toaster position="bottom-right" richColors theme={resolvedTheme} />;
}

export default function AppRootProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ThemeProvider>
      <ThemedToaster />
      <ContentWidthProvider>
        <GlobalModalProvider>
          {children}
          <GlobalModalManager />
        </GlobalModalProvider>
      </ContentWidthProvider>
    </ThemeProvider>
  );
}
