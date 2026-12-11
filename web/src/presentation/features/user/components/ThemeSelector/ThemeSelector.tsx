import { useTheme, type ThemePreference } from "@/presentation/app/components";
import { RadioButton } from "@/presentation/shared/ui";
import { TEXTS } from "@/shared/locales/texts";

import styles from "./ThemeSelector.module.css";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: TEXTS.profile.themeSystem },
  { value: "light", label: TEXTS.profile.themeLight },
  { value: "dark", label: TEXTS.profile.themeDark },
];

export function ThemeSelector() {
  const { preference, setPreference } = useTheme();

  return (
    <fieldset className={styles.group}>
      <legend className="body-reg-2">{TEXTS.profile.theme}</legend>
      <div className={styles.options} role="radiogroup" aria-label={TEXTS.profile.theme}>
        {OPTIONS.map((option) => (
          <RadioButton
            key={option.value}
            option={option}
            name="colorTheme"
            checked={preference === option.value}
            onChange={() => setPreference(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
