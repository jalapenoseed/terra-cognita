import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { serve } from "./server.mjs";

const server = await serve();
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu"],
      }
    : {},
);
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const button = (name) => page.getByRole("button", { name, exact: true });
try {
  await page.addInitScript(() => {
    const synth = new EventTarget();
    synth.cancel = () => {};
    synth.getVoices = () => [{ name: "Test Japanese", lang: "ja-JP" }];
    synth.speak = (utterance) => {
      window.testJapaneseSpeech = {
        text: utterance.text,
        lang: utterance.lang,
      };
    };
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
  });
  await page.goto(server.url);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        }),
      );
  });
  server.setDisconnected(true);
  await page.context().setOffline(true);
  await page.reload();
  await page.locator(".ident").waitFor({state:"detached"});

  await button("Browse regions").tap();
  await button("Eastern Asia").tap();
  await button("Japan").tap();
  await page
    .locator(".country-panel")
    .getByRole("heading", { name: "Japan", exact: true })
    .waitFor();
  await button("Open field guide").tap();
  await button("Japanese phrases").tap();
  const phrasebook = page.getByRole("combobox", {
    name: "Phrasebook",
    exact: true,
  });
  assert.equal(await phrasebook.inputValue(), "ja");
  await button("Read phrasebook").tap();
  assert.equal(
    await page.locator(".booklist article .lingua-reading").count(),
    50,
  );
  await button("Close phrasebook").tap();
  await page
    .getByRole("combobox", { name: "Practice format", exact: true })
    .selectOption("Written answer");
  await button("Start five phrases").tap();
  for (let i = 0; i < 5; i++) {
    const card = page.locator(".lingua-flashcard");
    await card.waitFor();
    const native = await card.locator('strong[lang="ja-JP"]').innerText();
    const reading = await card.locator('[lang="ja-Latn"]').innerText();
    if (i === 0 && process.env.LINGUA_CAPTURE_DIR) {
      await page.evaluate(() => document.fonts.ready);
      fs.mkdirSync(process.env.LINGUA_CAPTURE_DIR, { recursive: true });
      await page.screenshot({
        path: path.join(
          process.env.LINGUA_CAPTURE_DIR,
          "japanese-study-phone.jpg",
        ),
        type: "jpeg",
        quality: 92,
      });
    }
    assert.match(native, /[ぁ-んァ-ン]/u);
    assert.match(reading, /[a-z]/i);
    await button("Hear it").tap();
    assert.deepEqual(await page.evaluate(() => window.testJapaneseSpeech), {
      text: native,
      lang: "ja-JP",
    });
    await button("Try from memory").tap();
    await page
      .getByLabel("Answer in Japanese")
      .fill(
        i % 2 === 0 ? reading.normalize("NFD").replace(/\p{M}/gu, "") : native,
      );
    await button("Check answer").tap();
    await page.locator(".lingua-feedback.right").waitFor();
    assert.equal(
      await page.locator(".lingua-feedback .lingua-reading").innerText(),
      reading,
    );
    await button(i === 4 ? "See result" : "Continue").tap();
  }
  await page.getByText("5 of 5", { exact: true }).waitFor();
  await button("Choose another lesson").tap();
  await page
    .getByRole("combobox", { name: "Practice format", exact: true })
    .selectOption("Listening");
  await button("Start five phrases").tap();
  const model = await page
    .locator(".lingua-flashcard .lingua-reading")
    .innerText();
  await button("Try from memory").tap();
  await page.getByText("Show romanization", { exact: true }).tap();
  assert.equal(
    await page.locator(".lingua-latin-hint .lingua-reading").innerText(),
    model,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS offline featured Japan → country guide → Japanese lesson, 50 readings, five native-script and romaji answers, Japanese speech dispatch, listening hint",
  );
} finally {
  await browser.close();
  await server.close();
}
