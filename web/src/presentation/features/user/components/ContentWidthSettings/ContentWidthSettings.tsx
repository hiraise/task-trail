import { RadioButton } from "@/presentation/shared/ui";
import { useContentWidth, type ContentWidth } from "@/presentation/shared/hooks/useContentWidth";
import { TEXTS } from "@/shared/locales/texts";

import styles from "./ContentWidthSettings.module.css";

const OPTIONS: { value: ContentWidth; label: string }[] = [
  { value: "full", label: TEXTS.profile.contentWidthFull },
  { value: "fixed", label: TEXTS.profile.contentWidthFixed },
];

export function ContentWidthSettings() {
  const { contentWidth, setContentWidth } = useContentWidth();

  return (
    <fieldset className={styles.group}>
      <legend className="body-reg-2">{TEXTS.profile.contentWidth}</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <RadioButton
            key={option.value}
            option={option}
            name="content-width"
            checked={contentWidth === option.value}
            onChange={() => setContentWidth(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
