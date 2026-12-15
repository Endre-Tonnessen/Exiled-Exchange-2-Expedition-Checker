// Renders the Expedition setup images for the docs from the running dev app in browser mode.
// Run from renderer/:  npm run doc-images [-- --background <game screenshot.png>] [--only <file>]
// Needs the dev app up (renderer Vite on localhost:5173 and main on 8584; see the run-app
// skill) and Microsoft Edge. README.md in this folder has the rest.
//
// Origin: written for this fork (Expedition docs refresh).
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch, sleep } from "./cdp.mjs";
import { images } from "./images.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, "..", "..", "..", "docs", "reference-images");
// 16:9, so a background screenshot's fractions line up with the overlay's (the Expedition
// region is stored as fractions of the screen).
const W = 1920;
const H = 1080;

function parseArgs(argv) {
  const a = { base: "http://localhost:5173", background: null, only: null, out: OUT };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--background") a.background = argv[++i];
    else if (argv[i] === "--only") a.only = argv[++i];
    else if (argv[i] === "--base") a.base = argv[++i];
    else if (argv[i] === "--out") a.out = resolve(argv[++i]);
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return a;
}

// The widget manager the overlay provides to its widgets. Reaching it through a component's
// provides is what lets us call exactly what the Add-widget menu calls (wm.create).
const WM =
  "(()=>{let c=document.getElementById('widget-1').__vueParentComponent;while(c&&!(c.provides&&c.provides.wm))c=c.parent;return c&&c.provides.wm})()";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const todo = images.filter((i) => !args.only || i.file === args.only);
  if (!todo.length) throw new Error(`no image named ${args.only}`);
  try {
    await fetch(args.base);
  } catch {
    throw new Error(`${args.base} does not answer: start the dev app first (run-app skill)`);
  }

  // The background is served from a tiny local server, not inlined: a 4K screenshot is
  // megabytes, too big to push through a CDP evaluate call.
  let bgServer = null;
  let bgUrl = null;
  if (args.background) {
    if (!existsSync(args.background)) throw new Error(`no such file: ${args.background}`);
    const png = readFileSync(args.background);
    bgServer = createServer((_, res) => {
      res.writeHead(200, { "content-type": "image/png" });
      res.end(png);
    });
    await new Promise((r) => bgServer.listen(0, "127.0.0.1", r));
    bgUrl = `http://127.0.0.1:${bgServer.address().port}/bg.png`;
  }

  mkdirSync(args.out, { recursive: true });
  const annotateSrc = readFileSync(join(HERE, "annotate.js"), "utf8");
  const page = await launch({ width: W, height: H });
  try {
    await page.setViewport(W, H);
    for (const img of todo) {
      await page.goto(args.base);
      await page.waitFor("!!document.getElementById('widget-1')");
      await sleep(800);
      // Start from a known state: no Expedition widget left over from an earlier image or
      // run (wm.create persists to the app's config), and the settings window closed.
      await page.eval(
        `(()=>{const wm=${WM};for(const w of wm.widgets.value.filter(w=>w.wmType==='expedition-check'))wm.remove(w.wmId);
          for(const w of wm.widgets.value.filter(w=>w.wmType==='settings'))wm.hide(w.wmId)})()`,
      );
      await sleep(400);
      // The supporters strip under the settings window must not appear in any image.
      await page.eval(
        `document.head.insertAdjacentHTML('beforeend','<style>[class*=patronsHorizontal]{visibility:hidden}</style>')`,
      );
      if (bgUrl) {
        await page.eval(
          `document.head.insertAdjacentHTML('beforeend','<style id="__bg">html,body{background:#000 url(${bgUrl}) center/cover no-repeat !important}</style>')`,
        );
        await page.waitFor(
          `new Promise(r=>{const i=new Image();i.onload=()=>r(true);i.onerror=()=>r(false);i.src=${JSON.stringify(bgUrl)}})`,
        );
      }
      const ctx = {
        page,
        async addExpeditionWidget() {
          // What the Add-widget menu entry does; on this fork it also opens the settings.
          await page.eval(`${WM}.create('expedition-check')`);
          await page.waitFor("!!document.querySelector('div.fixed.cursor-move')&&!!document.querySelector('input.font-poe')");
          await sleep(600);
        },
        async setRegion(r) {
          // Writes the settings clone's region (what a drag writes and Save commits).
          await page.eval(
            `(()=>{const el=document.querySelector('div.fixed.cursor-move');let c=el.__vueParentComponent;
              while(c&&!(c.props&&c.props.configWidget))c=c.parent;
              if(!c)throw new Error('no configWidget');c.props.configWidget.region=${JSON.stringify(r)}})()`,
          );
          await sleep(400);
        },
      };
      await img.steps(ctx);
      await sleep(400);

      await page.eval(annotateSrc);
      const marks = img.marks.map((m) => `{el:(${m.target}),n:${m.n},side:${JSON.stringify(m.side)},len:${m.len ?? "undefined"}}`);
      for (const m of img.marks) {
        if (!(await page.eval(`!!(${m.target})`))) throw new Error(`${img.file}: mark ${m.n} target not found`);
      }
      if (marks.length) await page.eval(`window.__annotate([${marks.join(",")}])`);

      // Crop: union of the elements' rects and of each arrow's reach (tail + label).
      const rects = [];
      for (const expr of img.crop.around) {
        const r = await page.eval(
          `(()=>{const e=(${expr});if(!e)return null;const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})()`,
        );
        if (!r) throw new Error(`${img.file}: crop element not found: ${expr.slice(0, 80)}`);
        rects.push(r);
      }
      for (const m of img.marks) {
        const [l, t, r, b] = await page.eval(
          `(()=>{const b=(${m.target}).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})()`,
        );
        // tail plus room for the number beside it
        const reach = (m.len ?? 110) + 34;
        if (m.side === "left") rects.push([l - reach, t, l, b]);
        if (m.side === "right") rects.push([r, t, r + reach, b]);
        if (m.side === "top") rects.push([l, t - reach, r, t]);
        if (m.side === "bottom") rects.push([l, b, r, b + reach]);
      }
      const p = img.crop.pad;
      const x0 = Math.max(0, Math.floor(Math.min(...rects.map((r) => r[0])) - p.l));
      const y0 = Math.max(0, Math.floor(Math.min(...rects.map((r) => r[1])) - p.t));
      const x1 = Math.min(W, Math.ceil(Math.max(...rects.map((r) => r[2])) + p.r));
      const y1 = Math.min(H, Math.ceil(Math.max(...rects.map((r) => r[3])) + p.b));
      const png = await page.screenshot({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 });
      writeFileSync(join(args.out, img.file), png);
      console.log(`${img.file}  ${x1 - x0}x${y1 - y0}`);
    }
    // Leave the app's config as we found it.
    await page.eval(
      `(()=>{const wm=${WM};for(const w of wm.widgets.value.filter(w=>w.wmType==='expedition-check'))wm.remove(w.wmId);
        for(const w of wm.widgets.value.filter(w=>w.wmType==='settings'))wm.hide(w.wmId)})()`,
    );
    await sleep(500);
  } finally {
    page.close();
    bgServer?.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
