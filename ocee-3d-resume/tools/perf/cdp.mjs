// Headless Chrome harness over the DevTools protocol (no extra packages).
// usage: node cdp.mjs <url> <desktop|mobile> <outdir> [shots]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, mode = "desktop", outdir = ".", shots = "shots"] = process.argv.slice(2);
mkdirSync(outdir, { recursive: true });
const prof = mkdtempSync(join(tmpdir(), "cdp-prof-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${prof}`,
  "--no-first-run", "--no-default-browser-check", "--enable-gpu", "--use-angle=metal",
  "--ignore-gpu-blocklist", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
  "--window-size=1600,1000", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) {
  try {
    const list = await (await fetch("http://127.0.0.1:9333/json")).json();
    const page = list.find((t) => t.type === "page");
    if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); break; }
  } catch {}
  await sleep(200);
}
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
const logs = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning"))
    logs.push(m.params.type + ": " + m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC: " + JSON.stringify(m.params.exceptionDetails).slice(0, 400));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send("Runtime.enable");
await send("Page.enable");
if (mode === "mobile") {
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await send("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" });
} else {
  await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
}
const t0 = Date.now();
await send("Page.navigate", { url });
const evalP = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result;

const measure = readFileSync(new URL("./measure-body.js", import.meta.url), "utf8");
const res = await evalP(`(async()=>{${measure}})()`);
const value = res?.result?.value ?? res;
console.log(JSON.stringify(value));
if (shots !== "none") {
  const n = await evalP(`document.querySelectorAll('.stop-nav button').length`);
  for (let i = 0; i < (n.result.value || 0); i++) {
    await evalP(`document.querySelectorAll('.stop-nav button')[${i}].click()`);
    await sleep(3000);
    const s = await send("Page.captureScreenshot", { format: "jpeg", quality: 80 });
    writeFileSync(join(outdir, `${mode}-${i}.jpg`), Buffer.from(s.result.data, "base64"));
  }
}
if (logs.length) console.log("LOGS:\n" + [...new Set(logs)].slice(0, 20).join("\n"));
ws.close();
chrome.kill();
process.exit(0);
