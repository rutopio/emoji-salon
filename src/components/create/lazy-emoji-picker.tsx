import { type ComponentType, lazy, Suspense, useState } from "react";
import { useEmoji } from "@/contexts/emoji-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useT } from "@/hooks/use-translation";
import type { EmojiPickerProps } from "./emoji-picker";

function PickerLoading({ failed = false }: { failed?: boolean }) {
  const t = useT();
  return (
    <div className="bg-popover text-muted-foreground flex h-[352px] w-[312px] items-center justify-center rounded-[var(--radius)] border text-sm shadow-md">
      <span role="status">
        {failed ? t("Could not load the emoji picker.") : t("Loading…")}
      </span>
    </div>
  );
}

function PickerUnavailable() {
  return <PickerLoading failed />;
}

let loadedPicker: ComponentType<EmojiPickerProps> | undefined;

export async function loadEmojiPicker() {
  // Both the desktop preload and the mobile drawer can lose this chunk.
  const module = await import("./emoji-picker").catch(() => ({
    default: PickerUnavailable,
  }));
  loadedPicker = module.default;
  return module;
}
const LazyPicker = lazy(loadEmojiPicker);

export function EmojiPicker(props: EmojiPickerProps) {
  // lazy() shows its fallback briefly even when the module is already loaded.
  const [Picker] = useState(() => loadedPicker ?? LazyPicker);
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
