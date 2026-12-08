import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { serve } from "./server.mjs";

const server = await serve();
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu", "--no-zygote"],
      }
    : {},
);
const trip = JSON.parse(fs.readFileSync("content/fieldtrips.json", "utf8"))[0];
const events = JSON.parse(fs.readFileSync("content/history.json", "utf8"));
const errors = [];
const images = process.env.JOURNEY_CAPTURE_DIR;
async function capture(page, file) {
  if (images) {
    fs.mkdirSync(images, { recursive: true });
    await page.screenshot({
      path: path.join(images, file + ".jpg"),
      type: "jpeg",
      quality: 88,
    });
  }
}
function entry(page) {
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(e.message));
}
async function withinViewport(page) {
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "horizontal overflow",
  );
}
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
async function tap(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert(
    box && box.width >= 24 && box.height >= 24,
    "undersized interactive control: " +
      (await locator.textContent()) +
      " " +
      JSON.stringify(box),
  );
  // Playwright's real tap also waits for the unoccluded center or visible part of the target.
  await locator.tap({ timeout: 5000 });
}
async function selectPlace(page, name) {
  const search = page.getByRole("textbox", {
    name: "Search countries and cities",
  });
  await search.tap();
  await search.fill(name);
  await tap(page.locator(".results button").filter({ hasText: name }).first());
  await tap(button(page, "Open field guide"));
  await page
    .locator(".cg-title")
    .getByRole("heading", { name, exact: true })
    .waitFor();
}
try {
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: "en-US",
  });
  const p = await phone.newPage();
  entry(p);
  await p.goto(server.url);
  await p.locator(".earth-intro").waitFor();
  await p.locator(".ident").waitFor({ state: "detached" });
  await selectPlace(p, "Namibia");
  const chapters = p.getByRole("group", { name: "Field guide chapters" });
  await tap(button(chapters, "Geography"));
  await p.getByRole("heading", { name: "Physical geography" }).waitFor();
  const land = p
    .locator(".cg-chapter")
    .filter({ has: p.getByRole("heading", { name: "Physical geography" }) });
  await land.locator(".cg-entry[open] .cg-entrytext").first().waitFor();
  assert(
    (await land.locator(".cg-entry[open] .cg-entrytext").first().innerText())
      .length > 24,
  );
  await tap(button(chapters, "People & history"));
  await p.getByRole("heading", { name: "People and settlement" }).waitFor();
  assert(
    (await p.locator(".cg-entry[open] .cg-entrytext").first().innerText())
      .length > 60,
  );
  await tap(button(chapters, "Overview"));
  await capture(p, "namibia-guide-phone");
  await tap(button(p, "Practice this place"));
  const chartImage = p.getByRole("img", { name: /Terrain, borders/ });
  await chartImage.waitFor();
  await tap(button(p, "World map"));
  await tap(button(p, "Regional map"));
  await tap(button(p, "Place names"));
  await tap(button(p, "Begin field check"));
  const fieldCount = Number(await p.locator(".fx-progress").getAttribute("data-size"));
  assert(fieldCount >= 3);
  for (let i = 0; i < fieldCount; i++) {
    if (i === 0) {
      await tap(p.getByRole("button", {name: /^Map pin A,/}));
      assert(await p.getByRole("button", {name: /^Map pin A,/}).isDisabled());
    } else {
      await tap(p.locator(".fx-answers button").first());
    }
    await p.locator(".fx-feedback").waitFor();
    await tap(button(p, i === fieldCount - 1 ? "See field result" : "Next fact"));
  }
  await p.getByRole("heading", { name: "Field check complete" }).waitFor();
  await tap(button(p, "Back to field guide"));
  await p.getByRole("heading", { name: "Namibia", exact: true }).waitFor();
  await withinViewport(p);
  console.log(
    "PASS 390×844 Namibia search, substantive archived geography and society, complete country check, return",
  );
  // Landscape navigation must let the user scroll an actual long chapter while controls remain reachable.
  await p.setViewportSize({ width: 844, height: 390 });
  await tap(button(chapters, "Geography"));
  await land.waitFor();
  const detail = land.locator("details").last().locator("summary");
  await detail.scrollIntoViewIfNeeded();
  await tap(detail);
  assert(
    await p.locator(".sheet").evaluate((el) => el.scrollTop > 0),
    "landscape guide failed to scroll",
  );
  await tap(button(p, "Return to atlas"));
  await withinViewport(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await selectPlace(p, "Åland Islands");
  await tap(button(chapters, "Geography"));
  await p.getByRole("heading", { name: "Physical geography" }).waitFor();
  assert.match(
    await p.locator(".cg-archiveby").first().innerText(),
    /Finland|Åland/i,
  );
  assert(
    (await p.locator(".cg-entry[open] .cg-entrytext").first().innerText())
      .length > 35,
  );
  await tap(button(p, "Return to atlas"));
  console.log(
    "PASS 844×390 chapter scrolling; mobile territory reference outside the Factbook",
  );
  await tap(button(p, "Open game menu"));
  await tap(button(p, "Field trips"));
  await tap(button(p, "Start " + trip.title));
  await capture(p, "field-trip-phone");
  for (let i = 0; i < 3; i++) {
    const stop = trip.stops[i],
      site = events.find((e) => e.id === stop.event);
    await p.getByRole("heading", { name: site.place, exact: true }).waitFor();
    await tap(button(p, "Check recall"));
    await tap(button(p, stop.choices[stop.answer]));
    await p.locator(".trip-feedback").waitFor();
    if (i === 1) {
      await p.reload();
      await p
        .getByRole("heading", { name: stop.question, exact: true })
        .waitFor();
      assert.equal(
        await p.locator(".trip-choices button:disabled").count(),
        stop.choices.length,
      );
    }
    await tap(button(p, i === 2 ? "Finish trip" : "Next stop"));
  }
  await p.getByRole("heading", { name: "Journey complete" }).waitFor();
  assert.match(await p.locator(".trip-summary").innerText(), /3 of 3/);
  await withinViewport(p);
  console.log(
    "PASS three-stop touch journey with mid-answer reload, preserved score and completion",
  );
  await phone.close();
  const desktop = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    }),
    page = await desktop.newPage();
  entry(page);
  await page.goto(server.url);
  await page.locator(".earth-intro").waitFor();
  await page.locator(".ident").waitFor({ state: "detached" });
  await page.keyboard.press("/");
  const search = page.getByRole("textbox", {
    name: "Search countries and cities",
  });
  assert(await search.evaluate((el) => el === document.activeElement));
  await page.keyboard.type("Namibia");
  await page.keyboard.press("Enter");
  const guide = button(page, "Open field guide");
  for (
    let i = 0;
    i < 50 && !(await guide.evaluate((el) => el === document.activeElement));
    i++
  )
    await page.keyboard.press("Tab");
  assert(
    await guide.evaluate((el) => el === document.activeElement),
    "field guide unreachable by keyboard",
  );
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Namibia", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".sheet").waitFor({ state: "hidden" });
  await capture(page, "namibia-atlas-desktop");
  await withinViewport(page);
  assert.deepEqual(errors, []);
  await page.goto(server.url + "#practice/NAM");
  await button(page, "Begin field check").press("Enter");
  await page.locator(".fx-progress").waitFor();
  await page.keyboard.press("Tab");
  const keyboardPin = page.getByRole("button", {name: /^Map pin A,/});
  assert(await keyboardPin.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Space");
  await page.locator(".fx-feedback").waitFor();
  assert(await keyboardPin.isDisabled());
  console.log(
    "PASS 1440×900 slash search, Enter selection, Tab to guide, Escape return; no page errors",
  );
} finally {
  await browser.close();
  server.close();
}
