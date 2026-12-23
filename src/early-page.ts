// Inlined before the prerendered page by scripts/prerender.mjs, so keep its
// imports small. It draws the visitor's emoji and records input until React
// takes over; src/lib/early-input.ts replays that input.
import type { EarlyClick, EarlyInput } from "@/lib/early-input";
import {
  emojiToUnicode,
  fetchEmojiData,
  parsePaletteString,
} from "@/lib/emoji-utils";
import { selectInitialEmoji } from "@/lib/initial-emoji";
import { renderEditorEmojiPair } from "@/lib/render-emoji-svg";

const CONTROLS =
  "[data-early-action],button,input[type=color],[role=button],[role=radio]";
const FAILURE_TIMEOUT_MS = 15_000;

const {
  home,
  picker,
  emoji: placeholder,
  color: placeholderColor,
} = document.currentScript?.dataset ?? {};
const root = document.documentElement;
const failure = document.getElementById("startup-error");
const showError = () => {
  if (failure) failure.hidden = false;
};
const reload = failure?.querySelector("button");
if (reload) reload.onclick = () => window.location.reload();
const timeout = window.setTimeout(showError, FAILURE_TIMEOUT_MS);
const listeners = new AbortController();

const keyFor = (el: HTMLElement) =>
  el.dataset.earlyAction ||
  el.getAttribute("aria-label") ||
  el.textContent?.trim() ||
  "";

let draw = () => {};
const early: EarlyInput = {
  clicks: [],
  colors: new Map(),
  busy: false,
  field: null,
  edited: false,
  focused: false,
  focusedControl: null,
  // The page holds variants for each screen size; only the visible one counts.
  controls: (region, key) =>
    [
      ...document.querySelectorAll<HTMLElement>(
        `#root :is(${region}) :is(${CONTROLS},a[href])`
      ),
    ].filter((el) => el.getClientRects().length > 0 && keyFor(el) === key),
  pageReady: () => draw(),
  showError,
  stop() {
    listeners.abort();
    window.clearTimeout(timeout);
    failure?.remove();
  },
};
window.__earlyInput = early;

if (home !== undefined && placeholder && placeholderColor) {
  // Hide the placeholder until the emoji this visitor should see is ready.
  root.setAttribute("data-restoring", "");
  const params = new URLSearchParams(window.location.search);
  const { emoji, palette } = selectInitialEmoji({
    emoji: params.get("emoji") ?? undefined,
    palette: params.get("palette") ?? undefined,
  });
  const id = emojiToUnicode(emoji);
  if (params.get("emoji") !== id) {
    // Settle a random or stored choice in the URL, where the router reads it.
    const query = new URLSearchParams({ emoji: id });
    if (palette) query.set("palette", palette);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}?${query}${window.location.hash}`
    );
  }
  const loading = fetchEmojiData(emoji);
  draw = async () => {
    const data = await loading;
    // Without data, the app reports the failure once it starts.
    if (!data || window.__earlyInput !== early) return;
    const colors = palette
      ? parsePaletteString(
          palette,
          data.c,
          data.c.map((_, index) => index)
        )
      : data.c;
    const { customizedSvg, originalSvg } = renderEditorEmojiPair(data, colors);
    for (const el of document.querySelectorAll<HTMLElement>(
      "[data-early-art]"
    )) {
      el.innerHTML =
        el.dataset.earlyArt === "reference" ? originalSvg : customizedSvg;
      const label = el.getAttribute("aria-label") ?? "";
      el.setAttribute("aria-label", label.replace(placeholder, emoji));
    }
    const swatches = document.querySelector("[data-early-palette]");
    const swatch = swatches?.firstElementChild?.outerHTML;
    if (swatches && swatch)
      swatches.innerHTML = colors
        .map((color, index) =>
          swatch
            .replaceAll(placeholderColor, color)
            .replaceAll("color-0", `color-${index}`)
        )
        .join("");
    root.removeAttribute("data-restoring");
  };

  if (picker && window.matchMedia("(min-width: 1024px)").matches) {
    const link = document.createElement("link");
    link.rel = "modulepreload";
    link.crossOrigin = "";
    link.href = picker;
    document.head.append(link);
  }
}

function on<Type extends keyof WindowEventMap>(
  type: Type,
  listener: (event: WindowEventMap[Type]) => void
) {
  window.addEventListener(type, listener, {
    capture: true,
    passive: true,
    signal: listeners.signal,
  });
}
const setBusy = (busy: boolean) => () => {
  early.busy = busy;
};
const inputOf = (event: Event, type: string) =>
  event.target instanceof HTMLInputElement && event.target.type === type
    ? event.target
    : null;

on("pointerdown", setBusy(true));
on("pointerup", setBusy(false));
on("pointercancel", setBusy(false));
on("compositionstart", setBusy(true));
on("compositionend", setBusy(false));
on("error", (event) => {
  if (
    event.target instanceof HTMLScriptElement &&
    event.target.type === "module"
  )
    showError();
});
function identify(control: Element | null): EarlyClick | null {
  const region = control?.closest("header,main,footer")?.tagName;
  if (!region || !(control instanceof HTMLElement)) return null;
  const key = keyFor(control);
  if (!key) return null;
  const matches = early.controls(region, key);
  const index = matches.indexOf(control);
  return index < 0 ? null : { region, key, index, count: matches.length };
}

on("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const click = identify(event.target.closest(CONTROLS));
  if (click) early.clicks.push(click);
  // The native color picker is open now.
  if (inputOf(event, "color")) early.busy = true;
});
on("input", (event) => {
  const color = inputOf(event, "color");
  if (color) {
    const key = keyFor(color);
    early.colors.set(key, color.value);
    // The choice is recorded; do not open the picker again.
    early.clicks = early.clicks.filter((click) => click.key !== key);
  }
  const search = inputOf(event, "search");
  if (search) {
    early.field = search;
    early.edited = true;
  }
});
on("change", (event) => {
  if (inputOf(event, "color")) early.busy = false;
});
on("focusin", (event) => {
  const search = inputOf(event, "search");
  early.focused = !!search;
  if (search) early.field = search;
  early.focusedControl =
    event.target instanceof HTMLElement && !search
      ? identify(event.target)
      : null;
});
on("focusout", (event) => {
  // A detached control was removed by React. Ignore a blur followed by
  // focus on a different control in the same turn.
  const previous = event.target;
  window.setTimeout(() => {
    if (
      previous instanceof HTMLElement &&
      previous.isConnected &&
      document.activeElement === document.body
    ) {
      early.focused = false;
      early.focusedControl = null;
    }
  });
});
