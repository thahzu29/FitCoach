import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("docs/screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3099";
const MODE = process.argv[2] || "all"; // "baseline" | "populated" | "all"
const PORT = 9229;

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

async function capture(cdp, filename, url, viewport) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 2,
    mobile: viewport.mobile,
  });
  await cdp.send("Page.navigate", { url });
  await sleep(1800);

  // Measure horizontal overflow on mobile
  const metrics = await cdp.send("Runtime.evaluate", {
    expression:
      "({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, textLen: (document.body.innerText || '').trim().length })",
    returnByValue: true,
  });
  const m = metrics.result.value;
  const overflow = m.scrollWidth > m.innerWidth + 1;

  const shot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: viewport.fullPage ?? false,
  });
  const filePath = path.join(OUT_DIR, filename);
  fs.writeFileSync(filePath, Buffer.from(shot.data, "base64"));
  console.log(
    `[OK] ${filename} (${viewport.width}x${viewport.height}) overflow=${overflow ? `YES(${m.scrollWidth}>${m.innerWidth})` : "no"} textLen=${m.textLen}`
  );
}

async function clickButtonByText(cdp, text) {
  await cdp.send("Runtime.evaluate", {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes(${JSON.stringify(
        text
      )}));
      if (btn) { btn.click(); return true; }
      return false;
    })()`,
    returnByValue: true,
  });
}

async function main() {
  const userDataDir = path.join(process.env.TEMP || "C:\\Temp", `fitcoach-cdp-${Date.now()}`);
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

    if (MODE === "baseline" || MODE === "all") {
      await capture(cdp, "01-before-onboarding-mobile.png", `${BASE_URL}/`, mobile);
      await capture(cdp, "01-before-onboarding-desktop.png", `${BASE_URL}/`, desktop);
    }

    if (MODE === "populated" || MODE === "all") {
      // Load sample data via Settings UI
      await cdp.send("Page.navigate", { url: `${BASE_URL}/settings` });
      await sleep(1200);
      await clickButtonByText(cdp, "Nạp dữ liệu mẫu");
      await sleep(1200);

      await capture(cdp, "02-after-dashboard-mobile.png", `${BASE_URL}/`, mobile);
      await capture(cdp, "02-after-dashboard-desktop.png", `${BASE_URL}/`, desktop);
      await capture(cdp, "03-body-metrics-mobile.png", `${BASE_URL}/body`, mobile);

      // Click "Vóc dáng 3 mặt" tab cleanly without reload
      await clickButtonByText(cdp, "Vóc dáng 3 mặt");
      await sleep(700);
      let shot = await cdp.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      fs.writeFileSync(
        path.join(OUT_DIR, "04-physique-3plane-mobile.png"),
        Buffer.from(shot.data, "base64")
      );
      console.log("[OK] 04-physique-3plane-mobile.png (3-plane tab)");

      await capture(cdp, "05-meals-history-mobile.png", `${BASE_URL}/meals`, mobile);
      // Open expanded meal score breakdown & Chụp ảnh AI editor
      await clickButtonByText(cdp, "Yến mạch + 2 trứng");
      await sleep(500);
      await clickButtonByText(cdp, "Chụp ảnh AI");
      await sleep(700);
      shot = await cdp.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      fs.writeFileSync(
        path.join(OUT_DIR, "05b-meals-ai-editor-mobile.png"),
        Buffer.from(shot.data, "base64")
      );
      console.log("[OK] 05b-meals-ai-editor-mobile.png (AI editor + score breakdown)");

      await capture(cdp, "06-goals-nutrition-mobile.png", `${BASE_URL}/goals`, mobile);
      await capture(cdp, "07-summary-week-mobile.png", `${BASE_URL}/summary`, mobile);
      // Switch summary to Month view
      await clickButtonByText(cdp, "Tháng");
      await sleep(900);
      shot = await cdp.send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      fs.writeFileSync(
        path.join(OUT_DIR, "07b-summary-month-mobile.png"),
        Buffer.from(shot.data, "base64")
      );
      console.log("[OK] 07b-summary-month-mobile.png (Month summary)");

      await capture(cdp, "08-settings-backup-mobile.png", `${BASE_URL}/settings`, mobile);
    }

    cdp.close();
  } finally {
    chrome.kill();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup lock
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
