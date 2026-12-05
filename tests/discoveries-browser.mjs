import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "./server.mjs";

const cards = JSON.parse(
  readFileSync(new URL("../content/discoveries.json", import.meta.url), "utf8"),
);
const card = cards.find((entry) => entry.iso2 === "KE");
const server = await serve();
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu", "--no-zygote"],
      }
    : {},
);
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(server.url + "/#country/KEN");
  await page.getByRole("button", { name: "Test your recall" }).click();
  await page
    .getByRole("button", { name: card.choices[card.answer], exact: true })
    .click();
  await page.getByText("You remembered.", { exact: true }).waitFor();
  assert.equal(
    await page.locator(".cg-card-choices button:disabled").count(),
    3,
  );
  assert.equal(
    await page.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem("terra-cognita-v1")).recall[
          "culture:discovery:" + id
        ].right,
      card.id,
    ),
    1,
  );
  await page.getByRole("button", { name: "Read the card" }).click();
  await page.getByRole("button", { name: "View your answer" }).click();
  assert.equal(
    await page.locator(".cg-card-choices button:disabled").count(),
    3,
  );

  await page.getByRole("button", { name: "Play Kenya", exact: true }).click();
  await page.locator(".wt-arrival").waitFor();
  assert(page.url().endsWith("#tutor/KEN"), "Primary country action should open the local story");
  await page.goto(server.url + "/#expedition/KEN");
  await page.locator(".cr-option").first().waitFor();
  const prompts = [];
  for (let i = 0; i < 3; i++) {
    prompts.push(await page.locator(".cr-question").innerText());
    await page.locator(".cr-option").first().click();
    await page.locator(".cr-next").click();
  }
  assert(
    prompts.includes(card.prompt),
    "Country run omitted the dossier’s discovery",
  );

  await page.goto(server.url + "/#country/BRA");
  await page.reload();
  const credits = page.locator(".cg-photo-credit");
  await credits.getByRole("link", { name: /Arne Müseler/ }).waitFor();
  await credits.getByRole("link", { name: "CC BY-SA 3.0 Germany" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS shared dossier → graded recall → local game discovery, plus visible photo attribution",
  );
} finally {
  await browser.close();
  server.close();
}
