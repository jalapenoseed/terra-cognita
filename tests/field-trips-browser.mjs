import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "./server.mjs";
const routes = JSON.parse(
  readFileSync(new URL("../content/fieldtrips.json", import.meta.url), "utf8"),
);
const history = JSON.parse(
  readFileSync(new URL("../content/history.json", import.meta.url), "utf8"),
);
const server = process.env.TRIPS_TEST_URL ? null : await serve();
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu"],
      }
    : {},
);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.setDefaultTimeout(15000);
try {
  await page.goto(process.env.TRIPS_TEST_URL || server.url);
  await page.getByRole("button", {name:"Open game menu"}).click();
  await page
    .getByRole("button", { name: "Field trips", exact: true })
    .first()
    .click();
  for (const [tripIndex, route] of routes.entries()) {
    await page
      .getByRole("button", { name: "Start " + route.title, exact: true })
      .click();
    for (const [index, stop] of route.stops.entries()) {
      const site = history.find((e) => e.id === stop.event);
      await page
        .getByRole("heading", { name: site.place, exact: true })
        .waitFor();
      const longitude = Math.abs(site.lon).toFixed(1) + "° " + (site.lon < 0 ? "W" : "E");
      await page.waitForFunction((value) => document.querySelector(".coords")?.textContent.includes(value), longitude);
      const panel = page.locator(".trip-panel");
      const bounds = await panel.boundingBox();
      assert(
        bounds.height <= 844 * 0.55,
        "phone reader leaves room for the map",
      );
      if (index === 0 && tripIndex === 0) {
        await page
          .getByRole("button", { name: "Country field guide", exact: true })
          .click();
        await page.goBack();
        await page
          .getByRole("heading", { name: site.place, exact: true })
          .waitFor();
      }
      await page
        .getByRole("button", { name: "Check recall", exact: true })
        .click();
      const chosen =
        index === 0 ? (stop.answer + 1) % stop.choices.length : stop.answer;
      await page
        .getByRole("button", { name: stop.choices[chosen], exact: true })
        .click();
      await page
        .getByRole("status")
        .filter({ hasText: stop.feedback })
        .waitFor();
      if (index === 0 && tripIndex === 0) {
        await page.reload();
        await page
          .getByRole("heading", { name: stop.question, exact: true })
          .waitFor();
        assert(
          await page
            .getByRole("button", { name: stop.choices[chosen], exact: true })
            .isDisabled(),
        );
      }
      await page
        .getByRole("button", {
          name: index === 2 ? "Finish trip" : "Next stop",
          exact: true,
        })
        .click();
    }
    await page
      .getByText("2 of 3 recalled on this trip.", { exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Choose another trip", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Replay " + route.title, exact: true })
      .waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: 3 complete guided trips, 9 located stops and recall exercises, feedback on misses, persisted answers across reload, country-guide return, score and replay.",
  );
} finally {
  await browser.close();
  server?.close();
}
