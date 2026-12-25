import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("docs/screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3098";
const PORT = 9231;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForJson(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function snap(cdp, filename, viewport) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 2,
    mobile: viewport.mobile,
  });
  await sleep(300);
  const metrics = await cdp.send("Runtime.evaluate", {
    expression:
      "({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })",
    returnByValue: true,
  });
  const m = metrics.result.value;
  const overflow = m.scrollWidth > m.innerWidth + 1;
  const shot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: viewport.fullPage ?? false,
  });
  fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(shot.data, "base64"));
  console.log(
    `[OK] ${filename} (${viewport.width}x${viewport.height}) overflow=${overflow ? `YES(${m.scrollWidth}>${m.innerWidth})` : "no"}`
  );
}

async function evalJs(cdp, expression) {
  const res = await cdp.send("Runtime.evaluate", { expression, returnByValue: true });
  return res.result.value;
}

async function setReactInput(cdp, placeholderIncludes, value) {
  await evalJs(
    cdp,
    `(() => {
      const el = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes(${JSON.stringify(
        placeholderIncludes
      )}));
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`
  );
}

async function clickBtn(cdp, text) {
  await evalJs(
    cdp,
    `(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes(${JSON.stringify(
        text
      )}));
      if (btn) { btn.click(); return true; }
      return false;
    })()`
  );
}

async function main() {
  const userDataDir = path.join(process.env.TEMP || "C:\\Temp", `fitcoach-wiz-${Date.now()}`);
  fs.mkdirSync(userDataDir, { recursive: true });
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    const version = await waitForJson(`http://127.0.0.1:${PORT}/json/list`);
    const pageTarget = version.find((t) => t.type === "page") ?? version[0];
    const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const mobile = { width: 390, height: 844, mobile: true, fullPage: true };
    const desktop = { width: 1280, height: 820, mobile: false, fullPage: false };

    await cdp.send("Page.navigate", { url: `${BASE_URL}/` });
    await sleep(1600);

    // Fill Step 1 realistically so user sees auto-sync LBM preview too
    await setReactInput(cdp, "Quân", "Minh Quân");
    await setReactInput(cdp, "72.5", "72.5");
    await setReactInput(cdp, "18.5", "18.5");
    await sleep(400);

    await snap(cdp, "wizard-step1-body-mobile.png", mobile);
    await snap(cdp, "wizard-step1-body-desktop.png", desktop);

    // Advance to Step 2
    await clickBtn(cdp, "Tiếp theo: Chọn mục tiêu");
    await sleep(500);
    await setReactInput(cdp, "68.5", "68.5");
    await setReactInput(cdp, "vd: 15", "15");
    await sleep(300);
    await snap(cdp, "wizard-step2-goal-mobile.png", mobile);

    // Advance to Step 3 (Analysis before entering daily tracking)
    await clickBtn(cdp, "Phân tích chỉ số");
    await sleep(600);
    await snap(cdp, "wizard-step3-analysis-mobile.png", mobile);
    await snap(cdp, "wizard-step3-analysis-desktop.png", desktop);

    // Click complete -> verifies IndexedDB persistence & lands on Dashboard
    await clickBtn(cdp, "Hoàn tất & bắt đầu theo dõi ngay");
    await sleep(1000);
    await snap(cdp, "wizard-completed-dashboard-mobile.png", mobile);

    cdp.close();
  } finally {
    chrome.kill();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
