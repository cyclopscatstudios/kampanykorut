import { expect, test } from "../helpers/fixtures";

test.use({ locale: "hu-HU" });

test("a game saved by an older version in localStorage keeps playing", async ({
  page,
  getCampaignState,
}) => {
  const sessionId = "legacy-session";
  await page.evaluate((sessionId) => {
    localStorage.setItem(
      `kampanykorut_campaignState-${sessionId}`,
      JSON.stringify({
        activeCampaignId: "0002_test_mayoral",
        playerSide: { partyId: "lmp", candidateId: "vitezy_david" },
      }),
    );
  }, sessionId);

  await page.goto(`/game/0002_test_mayoral?sessionId=${sessionId}`);

  await expect(page.getByText("0/4")).toBeVisible();
  expect((await getCampaignState())?.playerSide).toEqual({
    partyId: "lmp",
    candidateId: "vitezy_david",
  });
  expect(
    await page.evaluate(
      (sessionId) =>
        localStorage.getItem(`kampanykorut_campaignState-${sessionId}`),
      sessionId,
    ),
  ).toBeNull();
});
