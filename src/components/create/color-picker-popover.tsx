import { CopyIcon, EyedropperIcon } from "@phosphor-icons/react";
import { Button } from "@rutopio/ui/button";
import { useMountEffect } from "@rutopio/ui/use-mount-effect";
import { use, useRef, useState } from "react";
import type { Color } from "react-aria-components";
import {
  Button as AriaButton,
  Input as AriaInput,
  Label as AriaLabel,
  ColorPickerStateContext,
  Dialog,
  DialogTrigger,
  Popover,
  parseColor,
} from "react-aria-components";
import { toast } from "sonner";
import {
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorSwatchPicker,
  ColorSwatchPickerItem,
  ColorThumb,
  SliderTrack,
} from "@/components/ui/color";
import { useT } from "@/hooks/use-translation";
import { PRESET_COLORS } from "@/lib/constants";
import type { ColorPickerProps } from "./color-palette-pickers";

function EyeDropperButton() {
  const t = useT();
  const state = use(ColorPickerStateContext);
  if (!state)
    throw new Error("EyeDropperButton must be used inside ColorPicker");

  // @ts-expect-error - EyeDropper API may not be available
  if (typeof EyeDropper === "undefined") {
    return null;
  }

  return (
    <AriaButton
      aria-label={t("Eye dropper")}
      className="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex size-8 items-center justify-center rounded-md border text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      onPress={() => {
        // @ts-expect-error - EyeDropper API may not be available
        new EyeDropper()
          .open()
          .then((result: { sRGBHex: string }) =>
            state.setColor(parseColor(result.sRGBHex))
          );
      }}
    >
      <EyedropperIcon className="size-4" aria-hidden="true" />
    </AriaButton>
  );
}

/** Mounted by the first press of its swatch, so it opens at once. */
export default function ColorPickerPopover({
  color,
  onColorChange,
}: ColorPickerProps) {
  const t = useT();
  const colorValue = parseColor(color).toFormat("hsb");
  const isDraggingRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useMountEffect(() => {
    // The pressed swatch is gone; closing returns focus to this trigger.
    triggerRef.current?.focus({ preventScroll: true });
    setOpen(true);
  });

  const handleColorChange = (newColor: Color) => {
    onColorChange(newColor.toString("hex"));
  };

  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <AriaButton
        ref={triggerRef}
        aria-label={`${t("Pick color")} ${color}`}
        className="size-12 rounded-lg border-2 p-0 outline-none focus:ring-2 focus:ring-offset-2"
        style={{ backgroundColor: color }}
      >
        <ColorSwatch />
      </AriaButton>
      <Popover
        placement="bottom"
        className="w-fit"
        // A color drag may end outside the popover; keep it open.
        shouldCloseOnInteractOutside={() => !isDraggingRef.current}
      >
        <Dialog
          className="bg-popover relative flex flex-col gap-4 rounded-lg border p-4 shadow-lg outline-none"
          aria-label={t("Color picker")}
        >
          <ColorPicker value={colorValue} onChange={handleColorChange}>
            <div
              onPointerDown={() => {
                isDraggingRef.current = true;
              }}
              onPointerUp={() => {
                isDraggingRef.current = false;
              }}
              onPointerCancel={() => {
                isDraggingRef.current = false;
              }}
            >
              <ColorArea
                colorSpace="hsb"
                xChannel="saturation"
                yChannel="brightness"
                className="h-48 w-full rounded-b-none border-b-0"
              >
                <ColorThumb className="z-50" />
              </ColorArea>
              <ColorSlider colorSpace="hsb" channel="hue">
                <SliderTrack className="w-full rounded-t-none border-t-0">
                  <ColorThumb className="top-1/2" />
                </SliderTrack>
              </ColorSlider>
            </div>

            <ColorField className="flex w-full gap-2">
              <AriaLabel className="sr-only">{t("Hex Color")}</AriaLabel>
              <AriaInput
                className="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-2.5 py-1 font-mono text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]"
                placeholder={t("Hex")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
              />
              <Button
                aria-label={t("Copy color code")}
                className="size-9"
                variant="ghost"
                onClick={() => {
                  navigator.clipboard.writeText(colorValue.toString("hex"));
                  toast.success(t("Color copied to clipboard."), {
                    description: `${colorValue.toString("hex")}`,
                  });
                }}
              >
                <CopyIcon size={30} aria-hidden="true" />
              </Button>
            </ColorField>

            <div className="grid grid-cols-6 gap-2">
              <EyeDropperButton />
              {PRESET_COLORS.map((presetColor) => (
                <ColorSwatchPicker key={presetColor}>
                  <ColorSwatchPickerItem color={presetColor}>
                    <ColorSwatch />
                  </ColorSwatchPickerItem>
                </ColorSwatchPicker>
              ))}
            </div>
          </ColorPicker>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
