import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { Window } from "happy-dom";
import { build } from "vite";
import { loadSource } from "./helpers/load-source.mjs";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const [{ output }] = await build({
  configFile: false,
  logLevel: "warn",
  resolve: { alias: { "@": path("../src") } },
  build: {
    write: false,
    copyPublicDir: false,
    lib: {
      entry: path("../src/early-page.ts"),
      formats: ["iife"],
      name: "early",
    },
  },
});
const script = output[0].code;

const ART = `<div data-early-art="customized" aria-label="Customized emoji 😀"></div>
<div data-early-art="reference" aria-label="Original emoji 😀"></div>
<div data-early-palette><label aria-label="Pick color #ffcc4d"><input type="color" data-early-action="color-0" value="#ffcc4d"></label></div>`;
const EMOJI = JSON.parse(
  await readFile(
    new URL("../public/data/emoji/u1f42f.json", import.meta.url),
    "utf8"
  )
);

async function setup(t, { search = "", main = "", home = false } = {}) {
  const window = new Window({ url: `https://emojisalon.test/${search}` });
  t.after(() => window.close());
  const { document } = window;
  document.body.innerHTML = `<div id="startup-error" hidden><button>Retry</button></div><div id="root"><main>${main}</main></div>`;
  // happy-dom has no layout; treat everything without `hidden` as visible.
  window.HTMLElement.prototype.getClientRects = function () {
    return this.closest("[hidden]") ? [] : [{}];
  };
  const requests = [];
  let timeout;
  runInNewContext(script, {
    window: Object.assign(window, {
      setTimeout: (callback, delay) => {
        if (delay > 1000) timeout = callback;
        else setTimeout(callback, delay);
        return 1;
      },
      clearTimeout: () => {
        timeout = undefined;
      },
    }),
    document: Object.defineProperty(document, "currentScript", {
      value: {
        dataset: home ? { home: "", emoji: "😀", color: "#ffcc4d" } : {},
      },
    }),
    URLSearchParams,
    AbortController: window.AbortController,
    Element: window.Element,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    HTMLScriptElement: window.HTMLScriptElement,
    localStorage: window.localStorage,
    console,
    fetch: async (url) => {
      requests.push(url);
      return Response.json(EMOJI);
    },
  });
  const { replayEarlyInput } = await loadSource(
    new URL("../src/lib/early-input.ts", import.meta.url),
    {
      globals: {
        document,
        window,
        Event: window.Event,
        HTMLInputElement: window.HTMLInputElement,
      },
    }
  );
  return {
    document,
    window,
    requests,
    replayEarlyInput,
    main: document.querySelector("main"),
    expire: () => timeout?.(),
  };
}

test("the prerendered editor shows the shared emoji and colors", async (t) => {
  const { document, window, requests } = await setup(t, {
    search: "?emoji=u1f42f&palette=1_00ff00",
    main: ART,
    home: true,
  });
  const root = document.documentElement;
  assert.equal(root.hasAttribute("data-restoring"), true);
  await window.__earlyInput.pageReady();
  assert.equal(root.hasAttribute("data-restoring"), false);
  assert.equal(requests.length, 1);
  const [customized, reference] = document.querySelectorAll("[data-early-art]");
  assert.match(customized.innerHTML, /#00ff00/i);
  assert.doesNotMatch(reference.innerHTML, /#00ff00/i);
  assert.equal(customized.getAttribute("aria-label"), "Customized emoji 🐯");
  assert.deepEqual(
    [...document.querySelectorAll("[data-early-palette] input")].map((el) => [
      el.dataset.earlyAction,
      el.getAttribute("value").toLowerCase(),
    ]),
    EMOJI.c.map((color, index) => [
      `color-${index}`,
      index === 1 ? "#00ff00" : color.toLowerCase(),
    ])
  );
});

test("early clicks replay on the same visible control or not at all", async (t) => {
  const cards =
    '<button hidden aria-label="Share"></button><button aria-label="Share" id="a"></button><button aria-label="Share" id="b"></button><button id="gone">Gone</button>';
  const { main, replayEarlyInput } = await setup(t, { main: cards });
  main.querySelector("#b").click();
  main.querySelector("#gone").click();
  main.innerHTML = cards.replace(
    '<button id="gone">Gone</button>',
    "<button>Gone</button><button>Gone</button>"
  );
  const seen = [];
  main.addEventListener("click", ({ target }) =>
    seen.push(target.id || target.textContent)
  );
  await replayEarlyInput();
  assert.deepEqual(seen, ["b"]);
});

test("early search text and colors reach the app", async (t) => {
  const fields =
    '<input type="search"><input type="color" data-early-action="color-1" value="#000000">';
  const { main, window, replayEarlyInput } = await setup(t, { main: fields });
  const enter = (selector, value) => {
    const input = main.querySelector(selector);
    input.value = value;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  };
  main.querySelector("[type=color]").click();
  enter("[type=color]", "#00ff00");
  enter("[type=search]", "pizza");
  main.innerHTML = fields;
  const seen = [];
  for (const type of ["input", "click"])
    main.addEventListener(type, ({ target }) =>
      seen.push([type, target.value])
    );
  await replayEarlyInput();
  assert.deepEqual(seen, [
    ["input", "pizza"],
    ["input", "#00ff00"],
  ]);
});

test("a failed start offers an explicit retry and a slow one recovers", async (t) => {
  const { document, window, expire, replayEarlyInput } = await setup(t);
  const failure = document.getElementById("startup-error");
  const entry = document.createElement("script");
  entry.type = "module";
  document.head.append(entry);
  assert.equal(failure.hidden, true);
  entry.dispatchEvent(new window.Event("error"));
  assert.equal(failure.hidden, false);
  failure.hidden = true;
  expire();
  assert.equal(failure.hidden, false);
  await replayEarlyInput();
  assert.equal(failure.isConnected, false);
});

test("keyboard focus follows the visible control without activating it", async (t) => {
  const controls =
    "<button hidden>Share</button><button>Share</button><button>Share</button>";
  const { main, document, replayEarlyInput } = await setup(t, {
    main: controls,
  });
  main.lastElementChild.focus();
  main.innerHTML = controls;
  let clicks = 0;
  main.addEventListener("click", () => clicks++);
  await replayEarlyInput();
  assert.equal(document.activeElement === main.lastElementChild, true);
  assert.equal(clicks, 0);
});
