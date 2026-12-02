import { check } from "k6";
import { browser } from "k6/browser";
import { Trend } from "k6/metrics";

const baseUrl = (__ENV.BASE_URL || "https://kampanykorut.hu").replace(
  /\/+$/,
  "",
);
const menuReady = new Trend("menu_ready", true);

export const options = {
  scenarios: {
    landing_to_menu: {
      executor: "shared-iterations",
      vus: 1,
      iterations: 3,
      maxDuration: "2m",
      options: { browser: { type: "chromium" } },
    },
  },
  thresholds: {
    checks: ["rate==1"],
    iterations: ["count==3"],
    menu_ready: ["p(95)<3000"],
    browser_web_vital_lcp: ["p(75)<4000"],
  },
};

export default async function () {
  let page;
  let reachedMenu = false;
  try {
    page = await browser.newPage();
    const response = await page.goto(`${baseUrl}/`, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });
    if (response?.status() !== 200) {
      throw new Error(`Homepage returned HTTP ${response?.status()}`);
    }

    const menuButton = page.locator('[data-testid="landingMenu"]');
    await menuButton.waitFor({
      state: "visible",
      timeout: 10000,
    });
    const startedAt = Date.now();
    await menuButton.click({ timeout: 10000 });
    await page.locator('[data-testid="menuItem-newGame"]').waitFor({
      state: "visible",
      timeout: 10000,
    });
    menuReady.add(Date.now() - startedAt);
    reachedMenu = true;
  } finally {
    check(reachedMenu, { "main menu is visible": (visible) => visible });
    await page?.close();
  }
}
