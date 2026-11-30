import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/fixtures";

// Walks to the last step and checks that no step was skipped on the way.
async function walkToLastStep(page: Page, onWait?: () => Promise<void>) {
  const bubble = page.getByTestId("tutorialBubble");
  const progress = bubble.getByRole("img", { name: /^\d+ \/ \d+$/ });
  const next = page.getByTestId("tutorialNext");
  const seen: number[] = [];
  for (;;) {
    const label = (await progress.getAttribute("aria-label")) ?? "";
    const [current, total] = label.split(" / ").map(Number);
    seen.push(current);
    if (onWait && (await next.isDisabled())) {
      await onWait();
      await expect(next).toBeEnabled();
    }
    if (current === total) {
      const first = seen[0];
      expect(seen).toEqual(
        Array.from({ length: total - first + 1 }, (_, i) => first + i),
      );
      return;
    }
    await next.click();
    await expect(progress).not.toHaveAttribute("aria-label", label);
  }
}

async function openCampaign(
  page: Page,
  seedCampaign: (
    id: string,
    party: string,
    candidate: string,
  ) => Promise<{ sessionId: string } | undefined>,
  [id, party, candidate]: [string, string, string],
) {
  const seed = await seedCampaign(id, party, candidate);
  await page.goto(`/game/${id}?sessionId=${seed?.sessionId}`);
  const intro = page.getByTestId("campaignIntroConfirm");
  await intro.or(page.getByTestId("tutorialWelcome")).first().waitFor();
  if (await intro.isVisible()) await intro.click();
  await page.getByTestId("tutorialStart").click();
}

const pickMapDistrict = (page: Page) => () =>
  page.locator("svg path[data-id]").nth(2).click({ force: true });

test.use({ locale: "hu-HU", showTutorials: true });

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the classic tour ends on the visit button and hands over to the question", async ({
    page,
    seedCampaign,
  }) => {
    await openCampaign(page, seedCampaign, [
      "2022_beke_vs_remeny",
      "fidesz",
      "orban_viktor",
    ]);
    await walkToLastStep(page, pickMapDistrict(page));

    await page.getByTestId("visitDistrict").click();
    await expect(page.getByTestId("tutorialBubble")).toContainText(
      "Mi a helyzet?",
    );
  });

  test("the guide can be replayed from the header", async ({
    page,
    seedCampaign,
  }) => {
    await openCampaign(page, seedCampaign, [
      "2022_beke_vs_remeny",
      "fidesz",
      "orban_viktor",
    ]);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("tutorialWelcome")).toBeHidden();

    await page.getByTestId("tutorialButton").click();
    await expect(page.getByTestId("tutorialWelcome")).toBeVisible();
  });

  test("the strategic tour opens the dashboard and returns to the map", async ({
    page,
    seedCampaign,
  }) => {
    await openCampaign(page, seedCampaign, [
      "1957_forradalom_oroksege",
      "mszmp",
      "nagy_imre",
    ]);
    let onDashboard = false;
    await walkToLastStep(page, async () => {
      if (/dashboard/.test(page.url())) {
        onDashboard = true;
        await page.locator('[data-testid^="selectFocus-"]').first().click();
      } else {
        await pickMapDistrict(page)();
      }
    });
    expect(onDashboard).toBe(true);
    await expect(page).not.toHaveURL(/dashboard/);
    await expect(page.getByTestId("tutorialBubble")).toContainText(
      "Indulj kampányolni",
    );
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the classic tour points at the visit button in the district sheet", async ({
    page,
    seedCampaign,
  }) => {
    await openCampaign(page, seedCampaign, [
      "2026_tavaszi_szel",
      "tisza",
      "magyar_peter",
    ]);
    await walkToLastStep(page, async () => {
      await page.getByText("Pest vármegye").first().click();
      await page
        .getByRole("button", { name: /1\. OEVK/ })
        .first()
        .click();
    });

    await expect(page.getByTestId("tutorialBubble")).toContainText(
      "Indulj kampányolni",
    );
    await page.getByTestId("visitDistrict").click();
    await expect(page.getByTestId("tutorialBubble")).toContainText(
      "Mi a helyzet?",
    );
  });
});
