import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { serve } from "./server.mjs";

const server = process.env.LINGUA_TEST_URL ? null : await serve();
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu"],
      }
    : {},
);
const key = "terra-cognita.lingua.sessions.v1";
const pack = JSON.parse(fs.readFileSync("content/lingua/fr.json", "utf8"));
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
try {
  // Emulate a device that has speech synthesis but no matching voices.
  await page.addInitScript(() => {
    if (window.speechSynthesis) window.speechSynthesis.getVoices = () => [];
  });
  await page.goto(process.env.LINGUA_TEST_URL ?? server.url);
  const open = async () => {
    if (await page.locator(".lingua").isVisible()) return;
    if (new URL(page.url()).hash.startsWith("#languages/")) {
      await page.locator(".lingua").waitFor();
      return;
    }
    const nav = page
      .getByRole("navigation")
      .getByRole("button", { name: "Languages", exact: true });
    if (!(await nav.isVisible())) {
      const more = page
        .getByRole("button", { name: /open navigation|more|menu/i })
        .first();
      if (await more.isVisible()) await more.click();
    }
    await nav.click();
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  await open();
  await page
    .getByRole("combobox", { name: "Phrasebook", exact: true })
    .selectOption("fr");
  await page
    .getByRole("combobox", { name: "Situation", exact: true })
    .selectOption("hotel");
  await page.getByText("Read the reception dialogue", { exact: true }).click();
  await page
    .getByText("Bonsoir. J’ai une réservation.", { exact: true })
    .waitFor();
  await page
    .getByRole("combobox", { name: "Practice format", exact: true })
    .selectOption("Written answer");
  await button("Start five phrases").click();
  await page.getByText("No French voice available on this device.").waitFor();
  if (process.env.LINGUA_CAPTURE_DIR) {
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(process.env.LINGUA_CAPTURE_DIR, { recursive: true });
    await page.screenshot({
      path: path.join(process.env.LINGUA_CAPTURE_DIR, "hotel-phrase-phone.jpg"),
      type: "jpeg",
      quality: 90,
    });
  }
  await button("Try from memory").click();
  await page.getByLabel("Answer in French").fill("Brouillon");
  await button("Save & leave lesson").click();
  await button("Resume French lesson").waitFor();
  await page.reload();
  await open();
  await button("Resume French lesson").click();
  assert.equal(
    await page.getByLabel("Answer in French").inputValue(),
    "Brouillon",
  );
  await button("Check answer").click();
  await page.getByText("Review this phrase", { exact: true }).waitFor();
  await page.reload();
  await open();
  await button("Resume French lesson").click();
  await page.getByText("Review this phrase", { exact: true }).waitFor();
  let state = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).fr,
    key,
  );
  assert.equal(state.answers.length, 1);
  await button("Continue").click();
  for (let i = 1; i < 5; i++) {
    await button("Try from memory").click();
    await page
      .getByLabel("Answer in French")
      .fill(pack.phrases[state.cards[i].id]);
    await button("Check answer").click();
    await button(i === 4 ? "See result" : "Continue").click();
  }
  await page.getByText("4 of 5", { exact: true }).waitFor();
  await button("Review missed phrases").click();
  state = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).fr,
    key,
  );
  assert.equal(state.cards.length, 1);
  assert.equal(state.stage, "study");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  // Exercise speech controls with a deterministic device adapter. Actual voice
  // quality depends on the voice installed on a learner's operating system.
  await page.evaluate(() => {
    const spoken = [];
    const synth = new EventTarget();
    synth.cancel = () => {};
    synth.getVoices = () => [{ lang: "de-DE", name: "Test German voice" }];
    synth.speak = (value) =>
      spoken.push({ text: value.text, lang: value.lang, rate: value.rate });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: synth,
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: class {
        constructor(text) {
          this.text = text;
        }
      },
    });
    window.testSpoken = spoken;
  });
  await button("Save & leave lesson").click();
  // Re-mount to discover the new speech adapter.
  await page
    .getByRole("button", { name: "Return to atlas", exact: true })
    .click();
  await open();
  await page
    .getByRole("combobox", { name: "Phrasebook", exact: true })
    .selectOption("de");
  await page
    .getByRole("combobox", { name: "Practice format", exact: true })
    .selectOption("Listening");
  await button("Start five phrases").click();
  await button("Hear it").click();
  await button("Slow playback").click();
  const spoken = await page.evaluate(() => window.testSpoken);
  assert.equal(spoken.length, 2);
  assert.equal(spoken[0].lang, "de-DE");
  assert.equal(spoken[0].text, spoken[1].text);
  assert.ok(spoken[0].rate > spoken[1].rate);
  await button("Try from memory").click();
  await page.getByRole("heading", { name: "What did you hear?" }).waitFor();
  await button("Hear it").click();
  await page.locator(".lingua-options button").first().click();
  await page.locator(".lingua-feedback").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS mobile hotel dialogue, five-stage written lesson, no-voice fallback, device resume with draft and graded feedback, missed-card review, viewport width, listening comprehension and normal/slow speech dispatch",
  );
} finally {
  await browser.close();
  if (server) await server.close();
}
