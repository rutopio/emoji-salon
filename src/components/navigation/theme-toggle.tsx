import { ThemeToggle as BaseThemeToggle } from "@rutopio/ui/theme-toggle";
import type { ComponentProps } from "react";
import { useT } from "@/hooks/use-translation";

export function ThemeToggle(props: ComponentProps<typeof BaseThemeToggle>) {
  const t = useT();
  return (
    <BaseThemeToggle
      data-early-action="theme"
      toLightLabel={t("Switch to light mode")}
      toDarkLabel={t("Switch to dark mode")}
      {...props}
    />
  );
}
