// Write one HTML file per localized page so it displays before the app loads.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const DIST = resolve("dist");
const SERVER = resolve("node_modules/.cache/prerender");
const NARROW_HOOK_RE = /use-is-narrow-viewport\.js$/;
const HEADER_RE = /<header[\s\S]*?<\/header>/;
// React puts the head tags of HeadContent in front of the markup.
const HOISTED_RE = /^(?:<title>[^<]*<\/title>|<(?:meta|link)\b[^>]*>)+/;

await build({
  logLevel: "warn",
  ssr: { noExternal: true },
  build: {
    ssr: "src/prerender.tsx",
    outDir: SERVER,
    emptyOutDir: true,
    copyPublicDir: false,
    manifest: false,
  },
  plugins: [
    {
      name: "prerender-viewport",
      enforce: "pre",
      load(id) {
        if (NARROW_HOOK_RE.test(id))
          return "export const useIsNarrowViewport = () => globalThis.__narrowViewport;";
      },
    },
  ],
});
const { routes, renderRoute, placeholderId, PLACEHOLDER_EMOJI } = await import(
  pathToFileURL(`${SERVER}/prerender.js`).href
);

const { output } = (
  await build({
    logLevel: "warn",
    build: {
      write: false,
      copyPublicDir: false,
      manifest: false,
      lib: { entry: "src/early-page.ts", formats: ["iife"], name: "early" },
    },
  })
)[0];
if (output.length !== 1 || output[0].code.includes("</script"))
  throw new Error("The early script must be one inlinable file");
const earlyScript = output[0].code.trim();

const template = await readFile(`${DIST}/index.html`, "utf8");
const manifest = JSON.parse(
  await readFile(`${DIST}/.vite/manifest.json`, "utf8")
);
const placeholder = JSON.parse(
  await readFile(`public/data/emoji/${placeholderId}.json`, "utf8")
);

/** The module and everything it imports statically. */
function moduleGraph(key, seen = new Set()) {
  if (!manifest[key]) throw new Error(`No module ${key}`);
  if (!seen.has(key)) {
    seen.add(key);
    for (const next of manifest[key].imports ?? []) moduleGraph(next, seen);
  }
  return seen;
}
const entryGraph = moduleGraph("index.html");

function pagePreloads(page) {
  const route = page === "create" ? "(index)" : page;
  return [...moduleGraph(`src/routes/${route}/index.tsx?tsr-split=component`)]
    .filter((key) => !entryGraph.has(key))
    .map(
      (key) =>
        `<link rel="modulepreload" crossorigin href="/${manifest[key].file}">`
    )
    .join("");
}

function replaceOnce(html, target, replacement) {
  if (html.split(target).length !== 2)
    throw new Error(`Expected exactly one ${target}`);
  return html.replace(target, () => replacement);
}

async function renderViewport(route, narrow) {
  globalThis.__narrowViewport = narrow;
  const html = (await renderRoute(route, placeholder)).replace(HOISTED_RE, "");
  if (/<(?:title|meta|link)\b/.test(html))
    throw new Error(`Unexpected head tags in ${route.path}`);
  return html;
}

// The theme is known before the app runs, so CSS picks the toggle's icon.
const STYLE = `<style>.dark [data-early-header] [data-early-action=theme]>div>span{opacity:0!important}.dark [data-early-header] [data-early-action=theme]>div>span:first-child{opacity:1!important;filter:none!important;transform:none!important}html[data-restoring] :is(main,footer){visibility:hidden}[data-early-header]{display:contents}@media(min-width:768px){[data-early-header=narrow]{display:none}}@media not all and (min-width:768px){[data-early-header=wide]{display:none}}</style>`;

for (const route of routes) {
  const narrow = await renderViewport(route, true);
  const wide = await renderViewport(route, false);
  // Only the header differs by viewport; include both and let CSS pick one.
  const narrowHeader = narrow.match(HEADER_RE)?.[0];
  if (!narrowHeader) throw new Error(`No header in ${route.path}`);
  const body = replaceOnce(
    wide,
    wide.match(HEADER_RE)?.[0],
    `<div data-early-header="wide">${wide.match(HEADER_RE)?.[0]}</div><div data-early-header="narrow">${narrowHeader}</div>`
  );
  const attributes =
    route.page === "create"
      ? ` data-home data-emoji="${PLACEHOLDER_EMOJI}" data-color="${placeholder.c[0]}" data-picker="/${manifest["src/components/create/emoji-picker.tsx"].file}"`
      : "";
  // Outside #root so even a missing entry module leaves a usable retry.
  const failure = `<div id="startup-error" role="alert" hidden style="padding:1rem;text-align:center">${route.failure} <button type="button" style="padding:.75rem;text-decoration:underline">${route.retry}</button></div>`;
  let html = replaceOnce(
    template,
    "</head>",
    `${STYLE}${pagePreloads(route.page)}</head>`
  );
  html = replaceOnce(
    html,
    '<html lang="en">',
    `<html lang="${route.htmlLang}">`
  );
  html = replaceOnce(
    html,
    '<div id="root"></div>',
    `${failure}<script${attributes}>${earlyScript}</script><div id="root">${body}</div><script>__earlyInput.pageReady()</script>`
  );
  const file = `${DIST}${route.path === "/" ? "/index" : route.path}.html`;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

// Unknown paths get the empty shell; Pages serves this file with status 404.
await writeFile(`${DIST}/404.html`, template);
await Promise.all([
  rm(`${DIST}/.vite`, { recursive: true }),
  rm(SERVER, { recursive: true }),
]);
console.log(`Prerendered ${routes.length} pages.`);
process.exit(0);
