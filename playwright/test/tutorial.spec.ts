import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/fixtures";

async function finishTour(page: Page) {
  const bubble = page.getByTestId("tutorialBubble");
  const progress = bubble.getByRole("img", { name: /^\d+ \/ \d+$/ });
  for (;;) {
    const label = (await progress.getAttribute("aria-label")) ?? "";
    const [current, total] = label.split(" / ").map(Number);
    await page.getByTestId("tutorialNext").click();
    if (current === total) break;
    await expect(progress).not.toHaveAttribute("aria-label", label);
  }
  await expect(bubble).toBeHidden();
}

test.use({
  locale: "hu-HU",
  viewport: { width: 1440, height: 900 },
});

test("the classic tour walks the map and can be replayed", async ({
  page,
  seedCampaign,
}) => {
  const seedData = await seedCampaign(
    "2022_beke_vs_remeny",
    "fidesz",
    "orban_viktor",
  );
  await page.goto(`/game/2022_beke_vs_remeny?sessionId=${seedData?.sessionId}`);
  const intro = page.getByTestId("campaignIntroConfirm");
  if (await intro.isVisible()) await intro.click();

  await page.getByTestId("tutorialButton").click();
  await page.getByTestId("tutorialStart").click();
  const bubble = page.getByTestId("tutorialBubble");
  await expect(bubble).toContainText("Válassz körzetet");

  await finishTour(page);

  await page.getByTestId("tutorialButton").click();
  await expect(page.getByTestId("tutorialWelcome")).toBeVisible();
  await page.getByTestId("tutorialWelcomeSkip").click();
  await expect(page.getByTestId("tutorialWelcome")).toBeHidden();
});

test("the strategic tour opens the dashboard and returns to the map", async ({
  page,
  seedCampaign,
}) => {
  const seedData = await seedCampaign(
    "1957_forradalom_oroksege",
    "mszmp",
    "nagy_imre",
  );
  await page.goto(
    `/game/1957_forradalom_oroksege?sessionId=${seedData?.sessionId}`,
  );
  await page.getByTestId("campaignIntroConfirm").click();

  await page.getByTestId("tutorialButton").click();
  await page.getByTestId("tutorialStart").click();
  const next = page.getByTestId("tutorialNext");
  await next.click();
  await next.click();
  await expect(page).toHaveURL(/dashboard/);

  await next.click();
  await expect(next).toBeDisabled();
  await page.locator('[data-testid^="selectFocus-"]').first().click();
  await expect(next).toBeEnabled();

  await finishTour(page);
  await expect(page).not.toHaveURL(/dashboard/);
  await page.getByTestId("politicalStatusButton").click();
  await expect(page).toHaveURL(/dashboard/);
});
