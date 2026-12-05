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
  if (s.steps[s.index].kind === "teach") await button(page, "Pocket this phrase").click();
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
  assert.equal(await page.locator(".world-tutor").getAttribute("data-mode"), "street");
  assert.equal(await page.getByRole("button", { name: "Street", exact: true }).getAttribute("aria-pressed"), "true");
  assert.equal(await page.getByRole("button", { name: "Radio", exact: true }).getAttribute("aria-pressed"), "false");
  assert.equal(await page.getByTestId("street-interact").getAttribute("aria-label"), "Talk to the guide");
  await noOverflow(page, "390px arrival");
  await page.screenshot({ path: `${resultsDir}/tutor-phone-arrival.png`, fullPage: true, animations: "disabled" });
  await page.setViewportSize({ width: 320, height: 740 });
  await noOverflow(page, "320px arrival");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("street-interact").click();
  assert.equal((await state(page)).steps[0].kind, "teach");
  while ((await state(page)).steps[(await state(page)).index].kind === "teach") await next(page);

  const before = await state(page);
  const first = before.steps[before.index];
  const identity = await page.locator(".wt-world svg path").evaluateAll(paths => paths.map(p => p.getAttribute("d")));
  await reply(page, "this is not a Japanese phrase");
  const wrong = await state(page);
  assert.equal(await page.getByTestId("tutor-street").getAttribute("data-reaction"), "miss", "street should respond to a missed reply");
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
  if (identity.length) assert.deepEqual(await page.locator(".wt-world svg path").evaluateAll(paths => paths.map(p => p.getAttribute("d"))), identity,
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
      assert.equal(await page.getByTestId("tutor-street").getAttribute("data-reaction"), "correct", "street should respond to a recalled reply");
    }
    await noOverflow(page, "390px encounter");
    await next(page);
  }
  await page.locator('[data-testid="tutor-summary"]').waitFor();
  const completed = await state(page);
  const recalled = new Set(completed.answers.filter(a => a.unaided).map(a => a.conceptId));
  assert.equal(recalled.size, 6, "later unaided retries should demonstrate actual recall");
  const storedJournal = await journal(page);
  await page.getByRole("tab", { name: "Station" }).press("ArrowRight");
  assert.equal(await page.getByRole("tab", { name: "Café" }).getAttribute("aria-selected"), "true");
  const stub = page.locator(".tt-flip").first();
  const english = await stub.innerText();
  await stub.click();
  assert.equal(await stub.getAttribute("aria-pressed"), "true");
  assert.notEqual(await stub.innerText(), english);
  await stub.click();
  assert.equal(await stub.innerText(), english);
  assert.deepEqual(await journal(page), storedJournal, "flipping reward tickets must not grade another attempt");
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

  const draft = "My unfinished reply";
  const replyInput = page.getByRole("textbox", { name: "Your reply in Japanese", exact: true });
  await replyInput.fill(draft);
  const switchingState = await state(page);
  await page.getByRole("button", { name: "Radio", exact: true }).click();
  assert.equal(await page.locator(".world-tutor").getAttribute("data-mode"), "radio");
  assert.equal(await page.getByRole("button", { name: "Radio", exact: true }).getAttribute("aria-pressed"), "true");
  assert.equal(await replyInput.inputValue(), draft, "Street → Radio must preserve the written reply");
  assert.deepEqual(await state(page), switchingState, "mode switches cannot reset the learning route");
  await noOverflow(page, "320px radio recall");
  const streetMode = page.getByRole("button", { name: "Street", exact: true });
  await streetMode.focus();
  await streetMode.press("Enter");
  assert.equal(await page.locator(".world-tutor").getAttribute("data-mode"), "street");
  assert.equal(await replyInput.inputValue(), draft, "Radio → Street must preserve the written reply");
  assert.deepEqual(await state(page), switchingState);
  const talk = page.getByTestId("street-interact");
  await talk.focus();
  await talk.press("Enter");
  assert(await replyInput.evaluate(input => document.activeElement === input), "talk action should focus a recall reply with the keyboard");
  assert.equal(await replyInput.inputValue(), draft);
  assert.equal((await state(page)).hinted, false, "talking during recall cannot reveal the answer or consume a hint");
  const clerk = page.getByTestId("street-clerk");
  assert((await clerk.getAttribute("aria-label")).startsWith("Approach "), "the person in the scene must have an accessible interaction name");
  await clerk.click();
  assert(await replyInput.evaluate(input => document.activeElement === input), "clicking the person should open the same recall interaction");
  assert.equal(await replyInput.inputValue(), draft);
  const cat = page.getByTestId("street-cat");
  assert.equal(await cat.getAttribute("aria-label"), "Pet the platform cat");
  await cat.focus();
  await cat.press("Enter");
  await page.locator('[data-testid="tutor-street"][data-cat="awake"]').waitFor();
  assert.deepEqual(await state(page), switchingState, "the scenery interaction cannot consume or answer a lesson");
  assert.equal(await replyInput.inputValue(), draft);
  await page.getByRole("button", { name: "Mute sound effects", exact: true }).click();
  assert(await page.getByRole("button", { name: "Enable sound effects", exact: true }).isVisible(), "effects must be mutable from the game controls");
  assert.equal(await replyInput.inputValue(), draft);
  await page.getByRole("button", { name: "Enable sound effects", exact: true }).click();
  assert.deepEqual(await state(page), switchingState, "audio settings cannot change a reply or its grade");
  await context.close();

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const wide = await desktop.newPage();
  activePage = wide;
  wide.on("pageerror", error => errors.push(error.message));
  await wide.goto(server.url + "/#tutor/JPN");
  await wide.getByTestId("street-interact").click();
  await wide.locator('[data-testid="tutor-step"]').waitFor();
  await noOverflow(wide, "desktop study");
  await wide.screenshot({ path: `${resultsDir}/tutor-desktop.png`, fullPage: true, animations: "disabled" });
  await desktop.close();

  const receiverContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const receiver = await receiverContext.newPage();
  activePage = receiver;
  receiver.setDefaultTimeout(15000);
  receiver.on("pageerror", error => errors.push(error.message));
  await receiver.goto(server.url + "/?play=radio#tutor/JPN");
  const radio = receiver.getByTestId("tutor-radio");
  const receive = receiver.getByTestId("radio-interact");
  await radio.waitFor();
  assert.equal(await receiver.locator(".world-tutor").getAttribute("data-mode"), "radio", "radio entry URL must open the receiver");
  assert.equal(await receiver.getByRole("button", { name: "Radio", exact: true }).getAttribute("aria-pressed"), "true");
  assert.equal(await receive.getAttribute("aria-label"), "Answer the call");
  const tuner = receiver.getByRole("slider", { name: "Tune receiver station", exact: true });
  await tuner.focus();
  await tuner.press("Home");
  if (await radio.getAttribute("data-locked") === "true") await tuner.press("End");
  assert.equal(await radio.getAttribute("data-locked"), "false");
  assert(await receive.isDisabled(), "off-station receiver cannot receive a lesson");
  await tuner.press("Home");
  for (let station = 0; station < 8 && await radio.getAttribute("data-locked") !== "true"; station++) await tuner.press("ArrowRight");
  assert.equal(await radio.getAttribute("data-locked"), "true", "keyboard tuning must find the signal");
  assert(await receive.isEnabled(), "matched signal must enable the call");
  const lockedStation = Number(await tuner.inputValue());
  const awayName = lockedStation > 0 ? "Tune down" : "Tune up";
  const restoreName = lockedStation > 0 ? "Tune up" : "Tune down";
  await receiver.getByRole("button", { name: awayName, exact: true }).click();
  assert.equal(await radio.getAttribute("data-locked"), "false", "tuning buttons must change the signal");
  await receiver.getByRole("button", { name: restoreName, exact: true }).click();
  assert.equal(await radio.getAttribute("data-locked"), "true");
  const dial = receiver.getByRole("button", { name: "Turn tuning dial", exact: true });
  await dial.focus();
  await dial.press(lockedStation > 0 ? "ArrowLeft" : "ArrowRight");
  assert.equal(await radio.getAttribute("data-locked"), "false", "physical dial must support keyboard arrows");
  await dial.press(lockedStation > 0 ? "ArrowRight" : "ArrowLeft");
  assert.equal(await radio.getAttribute("data-locked"), "true");
  await noOverflow(receiver, "390px tuned receiver");
  await receiver.screenshot({ path: `${resultsDir}/tutor-radio-phone.png`, fullPage: true, animations: "disabled" });
  await receive.click();
  assert.equal((await state(receiver)).steps[(await state(receiver)).index].kind, "teach", "receiving the call must start the actual lesson");
  assert.equal((await state(receiver)).answers.length, 0, "tuning itself cannot earn language mastery");
  await receiver.locator('[data-testid="tutor-step"]').waitFor();
  await receiver.setViewportSize({ width: 320, height: 740 });
  await noOverflow(receiver, "320px radio teaching");
  await receiverContext.close();
  assert.deepEqual(errors, []);
  console.log("PASS", kind, "local story: contextual teaching, written recall, romanization, assisted scoring, delayed retry, saved resume, bounded completion phone/desktop layout, interactive Street and tuned Radio modes");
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
