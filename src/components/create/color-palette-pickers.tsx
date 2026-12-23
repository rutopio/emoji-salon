import { lazy, Suspense, useState } from "react";
import { useEmoji } from "@/contexts/emoji-context";
import { useT } from "@/hooks/use-translation";

export interface ColorPickerProps {
  /** Hex color. */
  color: string;
  index: number;
  onColorChange: (color: string) => void;
}

// Native inputs avoid popover drag and dismissal conflicts on touch devices.
function NativeColorPicker({ color, index, onColorChange }: ColorPickerProps) {
  const t = useT();
  return (
    <label
      aria-label={`${t("Pick color")} ${color}`}
      className="focus-within:ring-ring relative block size-12 overflow-hidden rounded-lg border-2 focus-within:ring-2 focus-within:ring-offset-2"
      style={{ backgroundColor: color }}
    >
      <input
        type="color"
        data-early-action={`color-${index}`}
        value={color}
        onChange={(e) => onColorChange(e.target.value)}
        className="absolute inset-0 size-full opacity-0"
      />
    </label>
  );
}

interface SwatchButtonProps {
  color: string;
  index: number;
  onClick?: () => void;
}

// Looks like the popover's own trigger, which replaces it.
function SwatchButton({ color, index, onClick }: SwatchButtonProps) {
  const t = useT();
  return (
    <button
      type="button"
      data-early-action={`color-${index}`}
      aria-label={`${t("Pick color")} ${color}`}
      aria-haspopup="dialog"
      aria-expanded={false}
      className="size-12 rounded-lg border-2 p-0 outline-none focus:ring-2 focus:ring-offset-2"
      style={{ backgroundColor: color }}
      onClick={onClick}
    />
  );
}

const ColorPickerPopover = lazy(() =>
  import("./color-picker-popover").catch(() => ({ default: NativeColorPicker }))
);

/** The color picker is a large download, so it waits for the first press. */
function DesktopColorPicker({
  requested,
  onRequest,
  ...props
}: ColorPickerProps & {
  requested: boolean;
  onRequest: () => void;
}) {
  const swatch = (
    <SwatchButton color={props.color} index={props.index} onClick={onRequest} />
  );
  if (!requested) return swatch;
  return (
    <Suspense fallback={swatch}>
      <ColorPickerPopover {...props} />
    </Suspense>
  );
}

export default function ColorPalettePickers() {
  const { currentEmoji } = useEmoji();
  return <Palette key={currentEmoji} />;
}

function Palette() {
  const { customizedPaletteColors, handleColorChange } = useEmoji();
  // Only the latest press may open a popover when the shared chunk arrives.
  const [requestedIndex, setRequestedIndex] = useState<number | null>(null);

  return (
    <div className="flex justify-center">
      <div
        data-early-palette
        className="flex flex-wrap items-center justify-center gap-2"
      >
        {customizedPaletteColors.map((color, idx) => {
          // Palette slots stay stable while colors change or repeat; color keys would remount the picker.
          const key = `palette-${idx}`;
          const onChange = (newColor: string) =>
            handleColorChange(idx, newColor);
          return (
            <div key={key}>
              <div className="lg:hidden">
                <NativeColorPicker
                  index={idx}
                  color={color}
                  onColorChange={onChange}
                />
              </div>
              <div className="hidden lg:block">
                <DesktopColorPicker
                  requested={requestedIndex === idx}
                  onRequest={() => setRequestedIndex(idx)}
                  index={idx}
                  color={color}
                  onColorChange={onChange}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
