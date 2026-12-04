import { expect, test } from "../helpers/fixtures";

test("change language", async ({ page }) => {
  await page.getByTestId("menuItem-settings").click();
  await expect(page.getByTestId("saveButton")).toBeDisabled();
  await expect(page.getByTestId("showAdvisorFeedback")).toHaveText(
        "Tanácsadói visszajelzések megjelenítése",
  );
  await page.getByTestId("changeLanguage").click();
    await page.getByTestId("en").click();
  await expect(page.getByTestId("saveButton")).toBeEnabled();
  await page.getByTestId("saveButton").click();
    await expect(page.getByText("Settings updated successfully!")).toBeVisible();
  await expect(page.getByTestId("showAdvisorFeedback")).toHaveText(
        "Show advisor feedback",
  );
});
