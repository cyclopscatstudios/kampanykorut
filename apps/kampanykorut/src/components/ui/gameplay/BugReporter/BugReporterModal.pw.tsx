import { expect, test } from "@playwright/experimental-ct-react";
import type { Locator } from "@playwright/test";
import {
  Default,
  ServerError,
  Success,
  Unavailable,
} from "./BugReporterModal.stories";

async function fillReport(component: Locator) {
  await component
    .getByPlaceholder("Írd le röviden a problémát")
    .fill("Button does nothing");
  await component
    .getByPlaceholder("Mi történt? Mit vártál helyette?")
    .fill("Clicking the button has no effect.");
}

test.skip("renders the bug reporter modal and enables reporting once filled in", async ({
  mount,
}) => {
  const component = await mount(<Default />);

  await expect(component.getByText("Hiba bejelentése")).toBeVisible();
  await expect(component.getByText("Email cím (nem kötelező)")).toBeVisible();

  const reportButton = component.getByRole("button", {
    name: "Jelentés",
    exact: true,
  });
  await expect(reportButton).toBeDisabled();

  await fillReport(component);

  await expect(reportButton).toBeEnabled();
});

test("cancel closes the modal", async ({ mount }) => {
  const component = await mount(<Default />);

  await component.getByRole("button", { name: "Mégsem" }).click();

  await expect(component.getByText("Hiba bejelentése")).toHaveCount(0);
});

test.skip("sends the report with the environment and the optional email", async ({
  mount,
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  await page.route("**/api/v1/bug-reports", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({
      status: 202,
      json: { id: "abc", issueNumber: null },
    });
  });
  const component = await mount(<Default />);

  await fillReport(component);
  await component.getByPlaceholder("pelda@email.hu").fill("me@example.com");
  await component
    .getByRole("button", { name: "Jelentés", exact: true })
    .click();

  await expect(
    component.getByText("Köszönjük, a bejelentést rögzítettük."),
  ).toBeVisible();
  expect(body).toEqual({
    title: "Button does nothing",
    description: "Clicking the button has no effect.",
    steps: "",
    email: "me@example.com",
    environment: {
      campaign: "Országgyűlési választás 2026",
      url: "https://kampanykorut.hu/game",
      browser: "Ladle",
      version: "story",
    },
  });
});

test.skip("shows the issue number and the email notice on success", async ({
  mount,
}) => {
  const component = await mount(<Success />);

  await fillReport(component);
  await component.getByPlaceholder("pelda@email.hu").fill("me@example.com");
  await component
    .getByRole("button", { name: "Jelentés", exact: true })
    .click();

  await expect(
    component.getByRole("button", { name: "Küldés…" }),
  ).toBeDisabled();
  await expect(
    component.getByText("Köszönjük, a bejelentést rögzítettük (#123)."),
  ).toBeVisible();
  await expect(component.getByText(/Küldtünk egy levelet/)).toBeVisible();

  await component.getByRole("button", { name: "Bezárás" }).click();
  await expect(component.getByText("Hiba bejelentése")).toHaveCount(0);
});

test("keeps the form and offers GitHub when sending fails", async ({
  mount,
}) => {
  const component = await mount(<ServerError />);

  await fillReport(component);
  await component
    .getByRole("button", { name: "Jelentés", exact: true })
    .click();

  await expect(component.getByRole("alert")).toContainText(
    "most nem sikerült elküldeni",
  );
  await expect(
    component.getByRole("button", { name: "Bejelentés GitHubon" }),
  ).toBeVisible();
  await expect(
    component.getByPlaceholder("Írd le röviden a problémát"),
  ).toHaveValue("Button does nothing");
  await expect(
    component.getByRole("button", { name: "Jelentés", exact: true }),
  ).toBeEnabled();
});

test("explains when bug reporting is unavailable", async ({ mount }) => {
  const component = await mount(<Unavailable />);

  await fillReport(component);
  await component
    .getByRole("button", { name: "Jelentés", exact: true })
    .click();

  await expect(component.getByRole("alert")).toContainText(
    "A hibabejelentés most nem érhető el",
  );
});
