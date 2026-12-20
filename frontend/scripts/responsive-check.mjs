/**
 * Responsive audit using Playwright and an installed Chrome/Edge.
 *
 * Usage (servers running):
 *   $env:ADMIN_IDENTIFIER="admin"; $env:ADMIN_PASSWORD="..."; npm run check:responsive
 *
 * Optional: MEMBER_REFRESH / RECEPTION_REFRESH JWT refresh tokens to also audit
 * those dashboards. Screenshots go to the directory in SHOT_DIR.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5173";
const ADMIN = {
  identifier: process.env.ADMIN_IDENTIFIER || "admin",
  password: process.env.ADMIN_PASSWORD || "",
};
const MEMBER_REFRESH = process.env.MEMBER_REFRESH || "";
const RECEPTION_REFRESH = process.env.RECEPTION_REFRESH || "";
const SHOT_DIR = process.env.SHOT_DIR || "responsive-shots";
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 1440, height: 900 },
];
const results = [];

mkdirSync(SHOT_DIR, { recursive: true });

function overflowCheck() {
  const doc = document.documentElement;
  const overflow = doc.scrollWidth > window.innerWidth + 1;
  const offenders = [];
  if (overflow) {
    for (const el of document.querySelectorAll("body *")) {
      const rect = el.getBoundingClientRect();
      if (rect.right > window.innerWidth + 1 || rect.left < -1) {
        offenders.push({
          tag: el.tagName,
          cls: String(el.className || "").slice(0, 70),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        });
      }
      if (offenders.length >= 6) break;
    }
  }
  return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth, offenders };
}

async function audit(page, name, url, viewport, { screenshot = true } = {}) {
  const consoleErrors = [];
  const onConsole = (message) => {
    if (message.type() === "error") consoleErrors.push(message.text().slice(0, 160));
  };
  page.on("console", onConsole);
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1200);
    // Scroll through the page so IntersectionObserver reveals and lazy images load.
    await page.evaluate(async () => {
      await new Promise((resolve) => {
        let travelled = 0;
        const step = () => {
          window.scrollBy(0, window.innerHeight);
          travelled += window.innerHeight;
          if (travelled < document.body.scrollHeight) {
            setTimeout(step, 60);
          } else {
            window.scrollTo(0, 0);
            setTimeout(resolve, 400);
          }
        };
        step();
      });
    });
    await page.waitForTimeout(900);
    const result = await page.evaluate(overflowCheck);
    const pass = result.scrollWidth <= result.innerWidth + 1;
    results.push({ name, width: viewport.width, pass, result, consoleErrors });
    console.log(
      `${pass ? "PASS" : "FAIL"} ${name} @ ${viewport.width}px  scrollWidth=${result.scrollWidth} viewport=${result.innerWidth}`,
    );
    if (!pass) console.log("  offenders:", JSON.stringify(result.offenders, null, 2));
    if (screenshot) {
      await page.screenshot({ path: `${SHOT_DIR}/${name}-${viewport.width}.png`, fullPage: true });
    }
  } catch (error) {
    results.push({ name, width: viewport.width, pass: false, error: String(error).slice(0, 300) });
    console.log(`FAIL ${name} @ ${viewport.width}px  ${String(error).slice(0, 200)}`);
  } finally {
    page.off("console", onConsole);
  }
}

async function loginAsAdmin(page) {
  const loginResponses = [];
  const onResponse = (response) => {
    if (response.url().includes("/auth/login")) loginResponses.push(response.status());
  };
  page.on("response", onResponse);
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);
    await page.getByLabel(/email, phone or username/i).fill(ADMIN.identifier);
    await page.getByLabel(/^password/i).fill(ADMIN.password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL("**/admin/dashboard", { timeout: 20000 });
  } catch (error) {
    const alerts = await page.locator('[role="alert"]').allTextContents().catch(() => []);
    console.log(
      `LOGIN DEBUG url=${page.url()} responses=${JSON.stringify(loginResponses)} alerts=${JSON.stringify(alerts)}`,
    );
    throw error;
  } finally {
    page.off("response", onResponse);
  }
}

async function withSession(browser, refreshToken, viewport, path, name) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(([token]) => {
    localStorage.setItem("growup.refresh", token);
  }, [refreshToken]);
  const page = await context.newPage();
  await audit(page, name, `${BASE}${path}`, viewport);
  await context.close();
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();

      await audit(page, "home", `${BASE}/`, viewport);
      await audit(page, "login", `${BASE}/login`, viewport);
      await audit(page, "register", `${BASE}/register`, viewport);
      await audit(page, "membership", `${BASE}/membership`, viewport);

      if (ADMIN.password) {
        try {
          await loginAsAdmin(page);
          await audit(page, "admin-dashboard", `${BASE}/admin/dashboard`, viewport);
          await audit(page, "admin-members", `${BASE}/admin/members`, viewport);
        } catch (error) {
          console.log(`FAIL admin login @ ${viewport.width}px ${String(error).slice(0, 160)}`);
          results.push({ name: "admin-login", width: viewport.width, pass: false });
          await page.screenshot({ path: `${SHOT_DIR}/admin-login-failed-${viewport.width}.png`, fullPage: true }).catch(() => {});
        }
      }
      await context.close();

      if (MEMBER_REFRESH) {
        await withSession(browser, MEMBER_REFRESH, viewport, "/member/dashboard", "member-dashboard");
      }
      if (RECEPTION_REFRESH) {
        await withSession(browser, RECEPTION_REFRESH, viewport, "/reception/dashboard", "reception-dashboard");
        await withSession(browser, RECEPTION_REFRESH, viewport, "/reception/check-in", "reception-checkin");
      }
    }
  } finally {
    await browser.close();
  }

  const failed = results.filter((item) => !item.pass);
  console.log(`\n${results.length - failed.length}/${results.length} responsive checks passed.`);
  if (failed.length) {
    console.log("Failures:", failed.map((item) => `${item.name}@${item.width}`).join(", "));
    process.exitCode = 1;
  }
}

main();
