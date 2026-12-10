import { Toaster } from "sonner";

import { ContentWidthProvider } from "./ContentWidthProvider";
import { GlobalModalProvider } from "./GlobalModalContext";
import { GlobalModalManager } from "./GlobalModalManager";

export default function AppRootProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <Toaster position="bottom-right" richColors />
      <ContentWidthProvider>
        <GlobalModalProvider>
          {children}
          <GlobalModalManager />
        </GlobalModalProvider>
      </ContentWidthProvider>
    </>
  );
}
