import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serve } from "./server.mjs";

const server = await serve();
const browser = await chromium.launch(process.env.CHROMIUM_BINARY
  ? { executablePath: process.env.CHROMIUM_BINARY, args: ["--no-sandbox", "--disable-gpu", "--no-zygote"] } : {});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(server.url + "/#world");
  const board = page.locator(".tc-trip-board");
  assert.match(await board.getAttribute("aria-label"), /Japan/);
  await page.getByRole("button", { name: "Next destination" }).click();
  assert.match(await board.getAttribute("aria-label"), /Mexico/);
  await board.click();
  await page.getByRole("button", { name: "Talk to the guide" }).click();
  await page.getByTestId("tutor-step").waitFor();
  await page.goto(server.url + "/#world");
  assert.equal(await board.getAttribute("aria-label"), "Resume Mexico journey in Spanish");
  await board.click();
  await page.getByTestId("tutor-step").waitFor();
  assert(page.url().endsWith("#tutor/MEX"));

  await page.goto(server.url + "/#atlas/FRA");
  await page.getByRole("button", { name: /Map challenge/ }).click();
  await page.getByRole("dialog").waitFor();
  assert(page.url().endsWith("#dispatch/FRA"));
  await page.keyboard.press("Escape");
  await page.locator(".country-panel").waitFor();
  await page.goto(server.url + "/#dispatch/JPN");
  await page.getByRole("dialog").waitFor();
  assert(await page.locator(".ad-map").count() || await page.getByRole("dialog").locator("svg").count());
  await page.reload();
  await page.getByRole("dialog").waitFor();
  console.log("PASS featured trip selection, saved route resumption, country map launch, Escape and direct map link");
} finally {
  await browser.close();
  server.close();
}
