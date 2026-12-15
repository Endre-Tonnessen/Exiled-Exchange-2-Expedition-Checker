// Minimal Chrome DevTools Protocol driver for the doc-image renderer: starts a headless
// Edge, navigates, runs page JS, sends real mouse events and screenshots.
// No dependencies: Node's built-in WebSocket and fetch plus the Edge the DevVM image ships.
// Why raw CDP and not --screenshot: the overlay needs clicks, hovers and a wait for the
// widget manager before anything can be captured.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EDGE_PATHS = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width, height }) {
  const exe = EDGE_PATHS.find(existsSync);
  if (!exe) throw new Error("Microsoft Edge not found");
  // A random port and a fresh profile per run: an Edge from the previous run that is
  // still shutting down would otherwise answer on a fixed port with stale state.
  const port = 9300 + Math.floor(Math.random() * 600);
  const profile = mkdtempSync(join(tmpdir(), "doc-images-edge-"));
  const edge = spawn(
    exe,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = list.find((t) => t.type === "page");
    } catch {
      /* Edge not listening yet */
    }
  }
  if (!target) {
    edge.kill();
    throw new Error("Edge did not expose a CDP page target");
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      const timer = setTimeout(() => reject(new Error(`CDP timeout: ${method}`)), 30000);
      pending.set(i, (m) => {
        clearTimeout(timer);
        resolve(m);
      });
      ws.send(JSON.stringify({ id: i, method, params }));
    });

  const page = {
    send,
    async setViewport(w, h) {
      await send("Emulation.setDeviceMetricsOverride", {
        width: w,
        height: h,
        deviceScaleFactor: 1,
        mobile: false,
      });
    },
    async goto(url) {
      await send("Page.navigate", { url });
    },
    /** Evaluates an expression (promises awaited); throws on a page exception. */
    async eval(expression) {
      const r = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      const ex = r.result?.exceptionDetails;
      if (ex) throw new Error((ex.exception?.description ?? ex.text).slice(0, 400));
      return r.result?.result?.value;
    },
    /** Polls an expression until it is truthy; throws on timeout so a run never hangs. */
    async waitFor(expression, timeoutMs = 20000) {
      const end = Date.now() + timeoutMs;
      while (Date.now() < end) {
        try {
          if (await page.eval(expression)) return;
        } catch {
          /* page not ready */
        }
        await sleep(200);
      }
      throw new Error(`timed out waiting for: ${expression}`);
    },
    async center(expression) {
      const p = await page.eval(
        `(()=>{const e=(${expression});if(!e)return null;const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`,
      );
      if (!p) throw new Error(`no element for: ${expression}`);
      return p;
    },
    async mouse(type, x, y) {
      await send("Input.dispatchMouseEvent", {
        type,
        x,
        y,
        button: type === "mouseMoved" ? "none" : "left",
        buttons: type === "mousePressed" ? 1 : 0,
        clickCount: type === "mouseMoved" ? 0 : 1,
      });
    },
    async hover(expression) {
      const [x, y] = await page.center(expression);
      await page.mouse("mouseMoved", x - 3, y - 3);
      await page.mouse("mouseMoved", x, y);
    },
    async click(expression) {
      const [x, y] = await page.center(expression);
      await page.mouse("mouseMoved", x, y);
      await page.mouse("mousePressed", x, y);
      await page.mouse("mouseReleased", x, y);
    },
    /** PNG as a Buffer; clip is {x, y, width, height} in CSS pixels. */
    async screenshot(clip) {
      const r = await send("Page.captureScreenshot", {
        format: "png",
        ...(clip ? { clip: { ...clip, scale: 1 } } : {}),
      });
      return Buffer.from(r.result.data, "base64");
    },
    close() {
      try {
        ws.close();
      } catch {
        /* already closed */
      }
      edge.kill();
      // Edge keeps the profile locked for a moment after exit; a leftover temp dir is harmless.
      setTimeout(() => {
        try {
          rmSync(profile, { recursive: true, force: true });
        } catch {
          /* ignore */
        }
      }, 1500).unref();
    },
  };
  return page;
}
