import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readFileSync } from "node:fs";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "./server.mjs";

const pack = JSON.parse(readFileSync(new URL("../content/lingua/ja.json", import.meta.url), "utf8"));
const server = await serve();
const kind = process.env.BROWSER || "chromium";
const resultsDir = `test-results/${kind}`;
const browser = await { chromium, firefox, webkit }[kind].launch(
  kind === "chromium" && process.env.CHROMIUM_BINARY
    ? { executablePath: process.env.CHROMIUM_BINARY, args: ["--no-sandbox", "--disable-gpu", "--no-zygote"] }
    : {},
);
const errors = [];
let activePage;
const key = "terra-cognita.tutor.v1:JPN:ja";
const state = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
const journal = page => page.evaluate(() => JSON.parse(localStorage.getItem("terra-cognita-v1")));
const button = (page, name) => page.getByRole("button", { name, exact: false });
async function next(page) {
  const s = await state(page);
  if (s.steps[s.index].kind === "teach") await button(page, "I’m ready to try").click();
  else await page.locator(".wt-feedback .wt-primary").click();
}
async function reply(page, value) {
  await page.getByRole("textbox", { name: "Your reply in Japanese", exact: true }).fill(value);
  await button(page, "Check my reply").click();
  await page.locator(".wt-feedback").waitFor();
}
async function noOverflow(page, label) {
  const width = page.viewportSize().width;
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + " page scrolls horizontally");
  const boxes = await page.locator(".world-tutor button:visible, .world-tutor input:visible").evaluateAll(nodes => nodes.map(n => {
    const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, name: n.textContent };
  }));
  assert(boxes.every(r => r.left >= -1 && r.right <= width + 1), label + " control exceeds viewport: " + JSON.stringify(boxes));
}
try {
  mkdirSync("test-results", { recursive: true });
  // CI runs Chromium as root, then Firefox/WebKit as pwuser.
  // Share the parent, while each engine creates and owns its own captures.
  try { chmodSync("test-results", 0o777); }
  catch (error) { if (error.code !== "EPERM") throw error; }
  mkdirSync(resultsDir, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  activePage = page;
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(server.url + "/#atlas/JPN");
  await button(page, "Play Japan").click();
  await page.locator(".wt-arrival").waitFor();
  assert(page.url().endsWith("#tutor/JPN"), "country primary action must open the local story");
  await noOverflow(page, "390px arrival");
  await page.screenshot({ path: `${resultsDir}/tutor-phone-arrival.png`, fullPage: true, animations: "disabled" });
  await page.setViewportSize({ width: 320, height: 740 });
  await noOverflow(page, "320px arrival");
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Show me the way").click();
  assert.equal((await state(page)).steps[0].kind, "teach");
  while ((await state(page)).steps[(await state(page)).index].kind === "teach") await next(page);

  const before = await state(page);
  const first = before.steps[before.index];
  const identity = await page.locator(".wt-world svg path").evaluateAll(paths => paths.map(p => p.getAttribute("d")));
  await reply(page, "this is not a Japanese phrase");
  const wrong = await state(page);
  assert.deepEqual(wrong.feedback, { correct: false, unaided: false, answer: "this is not a Japanese phrase" });
  const retryAt = wrong.steps.findIndex(s => s.conceptId === first.conceptId && s.kind === "recall" && s.retry);
  assert(retryAt > wrong.index, "mistake must schedule a later recall");
  assert(wrong.steps.slice(wrong.index + 1, retryAt).filter(s => s.kind === "recall").length >= 2,
    "mistake should return after other recall, not immediately");
  assert.equal(wrong.steps[wrong.index + 1].kind, "teach", "mistake must receive corrective teaching");
  const afterWrongJournal = await journal(page);
  assert.equal(afterWrongJournal.recall[`lang:ja:${first.conceptId}`].wrong, 1);
  await page.reload();
  await page.locator(".wt-feedback").waitFor();
  assert.deepEqual(await state(page), wrong, "reload must preserve feedback and retry schedule");
  assert.deepEqual(await journal(page), afterWrongJournal, "saved feedback cannot duplicate a journal grade");
  assert.deepEqual(await page.locator(".wt-world svg path").evaluateAll(paths => paths.map(p => p.getAttribute("d"))), identity,
    "the same location must keep its seeded geometry after reload");
  await next(page);
  await next(page);

  const hintedStep = (await state(page)).steps[(await state(page)).index];
  assert.equal(hintedStep.kind, "recall");
  const beforeHintJournal = await journal(page);
  await button(page, "I need a phrase").click();
  await reply(page, pack.romanization[hintedStep.conceptId]);
  assert.equal((await state(page)).feedback.correct, true, "taught romanization should be accepted");
  assert.equal((await state(page)).feedback.unaided, false, "phrasebook use cannot earn unaided recall");
  const afterHintJournal = await journal(page);
  const hintedKey = `lang:ja:${hintedStep.conceptId}`;
  assert.equal(afterHintJournal.xp, beforeHintJournal.xp, "assisted success must not add XP");
  assert.equal(afterHintJournal.recall[hintedKey].right, beforeHintJournal.recall[hintedKey]?.right || 0, "assisted success must not add mastery");
  assert.equal(afterHintJournal.recall[hintedKey].wrong, (beforeHintJournal.recall[hintedKey]?.wrong || 0) + 1, "assisted reply must schedule earlier review");
  assert(afterHintJournal.recall[hintedKey].due > Date.now(), "assisted phrase needs a future review");
  await next(page);

  let attempts = 0;
  while (!(await state(page)).complete) {
    assert(attempts++ < 30, "journey did not terminate after bounded retries");
    const s = await state(page), step = s.steps[s.index];
    if (step.kind === "recall" && !s.feedback) {
      await reply(page, pack.romanization[step.conceptId] || pack.phrases[step.conceptId]);
      assert.equal((await state(page)).feedback.correct, true);
    }
    await noOverflow(page, "390px encounter");
    await next(page);
  }
  await page.locator('[data-testid="tutor-summary"]').waitFor();
  const completed = await state(page);
  const recalled = new Set(completed.answers.filter(a => a.unaided).map(a => a.conceptId));
  assert.equal(recalled.size, 6, "later unaided retries should demonstrate actual recall");
  await page.screenshot({ path: `${resultsDir}/tutor-phone-result.png`, fullPage: true, animations: "disabled" });
  await page.reload();
  await page.locator('[data-testid="tutor-summary"]').waitFor();
  await button(page, "Next evening · recall mode").click();
  const recall = await state(page);
  assert.equal(recall.difficulty, "recall");
  assert.equal(recall.steps[recall.index].kind, "recall", "experienced entry should skip easy study");
  assert(recall.steps.every(s => s.kind === "recall"), "fresh recall mode contains teaching");
  assert(recall.steps.some(s => !completed.steps.some(old => old.conceptId === s.conceptId)), "next evening should draw unseen phrases from journal progression");
  await page.setViewportSize({ width: 320, height: 740 });
  await noOverflow(page, "320px recall");
  await page.screenshot({ path: `${resultsDir}/tutor-phone-recall.png`, fullPage: true, animations: "disabled" });
  await context.close();

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const wide = await desktop.newPage();
  activePage = wide;
  wide.on("pageerror", error => errors.push(error.message));
  await wide.goto(server.url + "/#tutor/JPN");
  await button(wide, "Show me the way").click();
  await wide.locator('[data-testid="tutor-step"]').waitFor();
  await noOverflow(wide, "desktop study");
  await wide.screenshot({ path: `${resultsDir}/tutor-desktop.png`, fullPage: true, animations: "disabled" });
  await desktop.close();
  assert.deepEqual(errors, []);
  console.log("PASS", kind, "local story: contextual teaching, written recall, romanization, assisted scoring, delayed retry, saved resume, bounded completion and phone/desktop layout");
} catch (error) {
  if (activePage && !activePage.isClosed()) {
    await activePage.screenshot({ path: `${resultsDir}/tutor-failure.png`, fullPage: true, animations: "disabled" }).catch(() => {});
    console.error("Tutor state at failure", await state(activePage).catch(() => null));
    console.error("Tutor text at failure", await activePage.locator(".world-tutor").innerText().catch(() => "not mounted"));
  }
  throw error;
} finally {
  await browser.close();
  server.close();
}
