import { lazy, Suspense } from "react";
import { useEmoji } from "@/contexts/emoji-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useT } from "@/hooks/use-translation";
import type { EmojiPickerProps } from "./emoji-picker";

function PickerLoading() {
  const t = useT();
  return (
    <div className="bg-popover text-muted-foreground flex h-[352px] w-[312px] items-center justify-center rounded-[var(--radius)] border text-sm shadow-md">
      {t("Loading…")}
    </div>
  );
}

export const loadEmojiPicker = () => import("./emoji-picker");
const Picker = lazy(loadEmojiPicker);

export function EmojiPicker(props: EmojiPickerProps) {
  return (
    <Suspense fallback={<PickerLoading />}>
      <Picker {...props} />
    </Suspense>
  );
}

export function DesktopEmojiPicker() {
  const { handleEmojiSelect } = useEmoji();
  const isDesktop = useIsDesktop();

  // The picker downloads its data on mount, so narrow screens leave it out.
  return (
    <div className="hidden lg:block">
      {isDesktop && <EmojiPicker onEmojiSelect={handleEmojiSelect} />}
    </div>
  );
}
