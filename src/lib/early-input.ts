// Input made on the prerendered page before React takes over. The recorder is
// src/early-page.ts, which the prerender step inlines.

export interface EarlyClick {
  /** Landmark that contains the control: HEADER, MAIN or FOOTER. */
  region: string;
  key: string;
  /** Position among visible controls sharing the key, and how many there are. */
  index: number;
  count: number;
}

export interface EarlyInput {
  clicks: EarlyClick[];
  /** Colors chosen in native pickers, by control key. */
  colors: Map<string, string>;
  /** A press, text composition or native color choice is in progress. */
  busy: boolean;
  /** The search field, readable even after React removed it from the page. */
  field: HTMLInputElement | null;
  edited: boolean;
  focused: boolean;
  focusedControl: EarlyClick | null;
  controls: (region: string, key: string) => HTMLElement[];
  /** Called once the prerendered markup is in the document. */
  pageReady: () => void;
  showError: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    __earlyInput?: EarlyInput;
  }
}

const MAX_WAIT_MS = 1500;

/** Replacing the page mid-press or mid-composition would drop that input. */
export async function whenInputSettles(): Promise<void> {
  const early = window.__earlyInput;
  if (!early) return;
  const deadline = performance.now() + MAX_WAIT_MS;
  while (early.busy && performance.now() < deadline) {
    await new Promise((resolve) => window.setTimeout(resolve, 16));
  }
}

/** Let React apply an event before anything depends on its result. */
const settle = () => new Promise((resolve) => window.setTimeout(resolve));

/** The prototype setter bypasses React's value tracking, as typing does. */
function enterValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function restoreField({ field, edited, focused }: EarlyInput) {
  const next = document.querySelector<HTMLInputElement>(
    '#root input[type="search"]'
  );
  if (!field || !next) return;
  if (edited) {
    enterValue(next, field.value);
    await settle();
  }
  if (focused) {
    next.focus({ preventScroll: true });
    next.setSelectionRange(field.selectionStart, field.selectionEnd);
  }
}

/** Apply recorded input to the live page, then reveal it. */
export async function replayEarlyInput(): Promise<void> {
  const early = window.__earlyInput;
  if (early) {
    window.__earlyInput = undefined;
    early.stop();
    if (early.focusedControl && document.activeElement === document.body) {
      const { region, key, index, count } = early.focusedControl;
      const matches = early.controls(region, key);
      if (matches.length === count)
        matches[index]?.focus({ preventScroll: true });
    }
    await restoreField(early);
    for (const [key, color] of early.colors) {
      const [input] = early.controls("main", key);
      if (input instanceof HTMLInputElement) enterValue(input, color);
      await settle();
    }
    for (const { region, key, index, count } of early.clicks) {
      const matches = early.controls(region, key);
      // Never guess when the page no longer has the same controls.
      if (matches.length === count) matches[index]?.click();
      await settle();
    }
  }
  document.documentElement.removeAttribute("data-restoring");
}
