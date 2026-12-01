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
try {
  for (const [country, code, name] of [
    ["KEN", "sw", "Swahili"],
    ["KOR", "ko", "Korean"],
  ]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const btn = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(server.url + "/#country/" + country);
    await btn(name + " phrases").tap();
    await page
      .getByRole("combobox", { name: "Phrasebook", exact: true })
      .waitFor();
    assert.equal(
      await page
        .getByRole("combobox", { name: "Phrasebook", exact: true })
        .inputValue(),
      code,
    );
    await page
      .getByRole("combobox", { name: "Situation", exact: true })
      .selectOption("cafe");
    await page
      .getByText("Ordering water · Read dialogue", { exact: true })
      .tap();
    assert.equal(await page.locator(".lingua-dialogue[open] div").count(), 3);
    if (code === "ko")
      assert.equal(
        await page.locator(".lingua-dialogue[open] .lingua-reading").count(),
        3,
      );
    await page
      .getByRole("combobox", { name: "Practice format", exact: true })
      .selectOption("Written answer");
    await btn("Start five phrases").tap();
    const card = page.locator(".lingua-flashcard");
    for (let n = 0; n < 5; n++) {
      await card.waitFor();
      const native = await card.locator("strong").innerText();
      const answer =
        code === "ko" && n % 2 === 0
          ? await card.locator(".lingua-reading").innerText()
          : native;
      if (n === 0 && process.env.LINGUA_CAPTURE_DIR) {
        await page.locator(".ident").waitFor({ state: "detached" });
        await page.evaluate(() => document.fonts.ready);
        fs.mkdirSync(process.env.LINGUA_CAPTURE_DIR, { recursive: true });
        await page.screenshot({
          path: path.join(
            process.env.LINGUA_CAPTURE_DIR,
            "lingua-" + code + "-390.png",
          ),
        });
      }
      await btn("Try from memory").tap();
      if (code === "ko")
        await page
          .getByText(
            "Write in Hangul or use the romanized spelling shown during study.",
            { exact: true },
          )
          .waitFor();
      await page.getByLabel("Answer in " + name).fill(answer);
      await btn("Check answer").tap();
      await page.locator(".lingua-feedback.right").waitFor();
      await btn(n === 4 ? "See result" : "Continue").tap();
    }
    await page.getByText("5 of 5", { exact: true }).waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      "PASS",
      country,
      "field guide →",
      name,
      "→ complete mobile café lesson",
    );
  }
} finally {
  await browser.close();
  await server.close();
}
