import assert from "node:assert/strict";
import { test } from "node:test";
import { deferred, loadSource } from "./helpers/load-source.mjs";

test("OG parsing and WASM initialization overlap, but invalid assets skip initialization", async () => {
  const data = deferred();
  const wasm = deferred();
  const calls = [];
  const store = new Map();
  let valid = false;
  const { onRequestGet } = await loadSource(
    new URL("../functions/og.ts", import.meta.url),
    {
      globals: {
        caches: {
          open: async () => ({
            match: async ({ url }) => store.get(url)?.clone(),
            put: async ({ url }, response) => store.set(url, response),
          }),
        },
      },
      imports: {
        "@resvg/resvg-wasm": {
          initWasm: () => {
            calls.push("wasm");
            return wasm.promise;
          },
          Resvg: class {
            render() {
              return {
                asPng: () => new Uint8Array([1, 2]),
                free: () => calls.push("free image"),
              };
            }
            free() {
              calls.push("free renderer");
            }
          },
        },
        "@resvg/resvg-wasm/index_bg.wasm": { default: {} },
        "../src/lib/render-emoji-svg": await loadSource(
          new URL("../src/lib/render-emoji-svg.ts", import.meta.url)
        ),
        "../src/lib/render-og-image": {
          OG_WIDTH: 1200,
          renderOgSvg: () => {
            calls.push("render");
            return "<svg/>";
          },
        },
      },
    }
  );
  const run = (query) =>
    onRequestGet({
      request: new Request(`https://emojisalon.chingru.com/og?${query}`),
      env: {
        ASSETS: {
          fetch: async () => ({
            ok: valid,
            headers: new Headers({ "content-type": "application/json" }),
            json: () => {
              calls.push("json");
              return data.promise;
            },
          }),
        },
      },
      waitUntil() {},
    });
  assert.equal((await run("emoji=invalid")).status, 400);
  assert.equal((await run("emoji=u1f600")).status, 404);
  assert.deepEqual(calls, []);
  valid = true;
  const loading = run("emoji=u1f600&palette=1_ABCDEF-0_55acee");
  await new Promise(setImmediate);
  assert.deepEqual(calls, ["json", "wasm"]);
  data.resolve({ d: [], f: [], c: [] });
  await new Promise(setImmediate);
  assert.ok(!calls.includes("render"));
  wasm.resolve();
  const response = await loading;
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2]);
  assert.deepEqual(calls.slice(-2), ["free image", "free renderer"]);

  const rendered = calls.length;
  await run("palette=0_55acee-bad-1_abcdef&utm=x&emoji=u1f600");
  assert.equal(calls.length, rendered, "equivalent URLs reuse the image");
  await run("emoji=u1f600&palette=0_55acee");
  assert.ok(calls.length > rendered, "other palettes render again");
});
