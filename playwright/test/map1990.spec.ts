import { expect, test } from "../helpers/fixtures";

const CAMPAIGN_ID = "0005_test_1990_map";

test.use({ locale: "hu-HU", viewport: { width: 1440, height: 900 } });

test("1990 map: two rounds in 176 districts, territorial and national lists", async ({
  playCampaign,
}) => {
  const seedData = await playCampaign(
    CAMPAIGN_ID,
    "green_party",
    "emma_wilson",
  );
  const results = seedData?.state?.results;

  expect(seedData?.state?.isEnded).toBe(true);
  expect(seedData?.state?.twoRound?.round).toBe(2);
  const seats = (
    key: "constituencySeats" | "territorialSeats" | "listSeats" | "totalSeats",
  ) => results?.mandates.reduce((sum, m) => sum + (m[key] ?? 0), 0) ?? 0;
  const vacant = results?.twoRound?.vacantSeats ?? 0;
  expect(results?.twoRound?.districts).toHaveLength(176);
  expect(seats("constituencySeats") + vacant).toBe(176);
  expect(seats("territorialSeats") + seats("listSeats")).toBe(152 + 58);
  expect(seats("totalSeats") + vacant).toBe(386);
});

test("1990 map: the game map draws one shape per district", async ({
  page,
  seedCampaign,
}) => {
  const seedData = await seedCampaign(
    CAMPAIGN_ID,
    "green_party",
    "emma_wilson",
  );
  await page.goto(`/game/${CAMPAIGN_ID}?sessionId=${seedData?.sessionId}`);
  await expect(page.locator("path[data-id]")).toHaveCount(176);
  await page.screenshot({ path: "test-results/map1990.png" });
});
