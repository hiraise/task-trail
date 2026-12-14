import { useContentWidth } from "@/presentation/shared/hooks/useContentWidth";

import { Drawer } from "../Drawer";

import styles from "./DesktopTemplate.module.css";

export function DesktopTemplate({ children }: { children: React.ReactNode }) {
  const { contentWidth } = useContentWidth();

  return (
    <div className={styles.container} data-content-width={contentWidth}>
      <Drawer />
      <div className={styles.contentWrapper}>{children}</div>
    </div>
  );
}
