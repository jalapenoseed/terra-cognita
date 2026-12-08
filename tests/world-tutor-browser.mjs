import assert from "node:assert/strict";
import { chmodSync, mkdirSync } from "node:fs";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "./server.mjs";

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
const replyGroup = page => page.getByRole("group", { name: "Choose your reply", exact: true });
const replyButtons = page => replyGroup(page).getByRole("button");
async function reply(page, value) {
  await replyGroup(page).getByRole("button", { name: value, exact: true }).click();
  await page.locator(".wt-feedback").waitFor();
}
const dispatchDestinations = {
  "jpn-capital": "kyoto", "jpn-pilgrimage": "fuji", "jpn-peace": "hiroshima",
  "mex-metropolis": "teotihuacan", "mex-yucatan": "chichen", "mex-mountain": "monte-alban",
  "ken-highlands": "mount-kenya", "ken-swahili": "lamu", "ken-port": "fort-jesus",
  "kor-palace": "changdeokgung", "kor-silla": "gyeongju", "kor-volcano": "jeju",
};
async function runDispatch(page, countryId, wrongFirst = false) {
  const beforeLesson = await state(page), beforeJournal = await journal(page);
  const choicesBefore = await replyButtons(page).allTextContents();
  await button(page, "Map challenge").click();
  const dispatch = page.getByTestId("atlas-dispatch");
  await dispatch.waitFor();
  assert.equal(await dispatch.getAttribute("data-country"), countryId);
  assert.equal(await dispatch.getAttribute("aria-modal"), "true");
  assert(await dispatch.evaluate(dialog => dialog.contains(document.activeElement)), "dispatch should receive keyboard focus");
  assert.equal(await page.getByTestId("dispatch-explanation").count(), 0, "the clue must not reveal its explanation before an answer");
  await page.getByRole("button", { name: "Whole country", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Whole country", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Regional view", exact: true }).click();
  const close = dispatch.getByRole("button", { name: "Return to your conversation", exact: true });
  await close.focus();
  await close.press("Shift+Tab");
  assert(await dispatch.evaluate(dialog => dialog.contains(document.activeElement)), "dispatch must retain focus when tabbing backward");
  await noOverflow(page, countryId + " map challenge");
  await page.screenshot({ path: `${resultsDir}/dispatch-${countryId}-clue.png`, fullPage: true, animations: "disabled" });
  const clues = [];
  while (await dispatch.getAttribute("data-phase") !== "complete") {
    assert(clues.length < 6, "dispatch retries must be bounded");
    const id = await dispatch.getAttribute("data-question");
    const correct = dispatchDestinations[id];
    assert(correct, "unknown or mismatched historical clue: " + id);
    clues.push(id);
    const beforeText = await dispatch.innerText();
    if (wrongFirst && clues.length === 1) {
      const choices = page.locator('[data-testid^="dispatch-pin-"]');
      const wrong = await choices.evaluateAll((nodes, correct) => nodes.find(node => node.getAttribute("data-testid") !== `dispatch-pin-${correct}`).getAttribute("data-testid"), correct);
      await page.getByTestId(wrong).click();
    } else {
      const pick = page.getByTestId(`${clues.length % 2 ? "dispatch-pin" : "dispatch-choice"}-${correct}`);
      if (clues.length % 2) await pick.click();
      else { await pick.focus(); await pick.press("Enter"); }
    }
    await page.locator('[data-testid="atlas-dispatch"][data-phase="feedback"]').waitFor();
    const explanation = page.getByTestId("dispatch-explanation");
    const explanationText = await explanation.locator("p").first().innerText();
    assert(!beforeText.includes(explanationText), "the answer explanation must appear only after choosing");
    assert(await page.getByTestId(`dispatch-pin-${correct}`).isDisabled(), "graded map pins must reject a second answer");
    assert(await page.getByTestId(`dispatch-choice-${correct}`).isDisabled(), "graded list answers must reject a second answer");
    const sourceToggle = explanation.locator("summary");
    await sourceToggle.click();
    const historySource = explanation.getByRole("link", { name: "UNESCO: site history", exact: true });
    assert((await historySource.getAttribute("href")).startsWith("https://whc.unesco.org/en/list/"), "feedback must expose its historical source");
    await sourceToggle.focus();
    await sourceToggle.press("Tab");
    assert(await historySource.evaluate(link => document.activeElement === link), "keyboard users must be able to reach source links from the disclosure");
    await explanation.getByRole("button", { name: /^(Next clue|Finish dispatch)$/ }).click();
  }
  assert.equal(new Set(clues).size, 3);
  assert.equal(clues.length, wrongFirst ? 4 : 3, "a missed clue should return once after the other destinations");
  assert.equal(await dispatch.locator(".ad-score strong").innerText(), `${wrongFirst ? 2 : 3} / 3`, "retry success cannot inflate the first-attempt score");
  const saved = await page.evaluate(id => JSON.parse(localStorage.getItem(`terra-cognita.dispatch.v1:${id}`)), countryId);
  assert.equal(saved.firstTry, wrongFirst ? 2 : 3);
  assert(Number.isFinite(Date.parse(saved.completedAt)));
  assert.deepEqual(await journal(page), beforeJournal, "historical map practice must not alter language mastery or XP");
  assert.deepEqual(await state(page), beforeLesson, "dispatch must preserve the current language turn");
  await page.screenshot({ path: `${resultsDir}/dispatch-${countryId}-result.png`, fullPage: true, animations: "disabled" });
  await dispatch.locator(".ad-message").getByRole("button", { name: "Return to your conversation", exact: true }).click();
  await dispatch.waitFor({ state: "detached" });
  assert.deepEqual(await replyButtons(page).allTextContents(), choicesBefore, "returning from map practice must preserve the choices");
  await page.waitForFunction(() => document.activeElement?.textContent?.includes("Map challenge"));
  if (wrongFirst) {
    await button(page, "Map challenge").click();
    await dispatch.waitFor();
    await page.keyboard.press("Escape");
    await dispatch.waitFor({ state: "detached" });
    assert.deepEqual(await state(page), beforeLesson, "Escape should return to the same language turn");
    assert.deepEqual(await replyButtons(page).allTextContents(), choicesBefore);
  }
}
async function rehearse(page) {
  await button(page, "Build from memory").click();
  const panel = page.getByTestId("phrase-rehearsal");
  await panel.waitFor();
  assert.equal(await page.getByTestId("model-phrase").count(), 0, "building from memory must hide the phrase model");
  const lessonBefore = await state(page), journalBefore = await journal(page);
  const native = lessonBefore.steps[lessonBefore.index].native.replace(/\s/gu, "");
  const pieces = await panel.getByRole("button", { name: /^Choose piece \d+:/ }).evaluateAll(nodes => nodes.map(node => ({
    name: node.getAttribute("aria-label"), text: node.getAttribute("aria-label").replace(/^Choose piece \d+:\s*/, "").replace(/\s/gu, ""),
  })));
  assert(pieces.length >= 2, "rehearsal should break the phrase into useful pieces");
  let remaining = native;
  const available = [...pieces], ordered = [];
  while (available.length) {
    const candidates = available.filter(p => remaining.startsWith(p.text)).sort((a,b) => b.text.length-a.text.length);
    assert(candidates.length, "displayed pieces must reassemble the taught native phrase");
    const selected = candidates[0];
    ordered.push(selected); remaining = remaining.slice(selected.text.length);
    available.splice(available.indexOf(selected), 1);
  }
  assert.equal(remaining, "");
  await panel.getByRole("button", { name: ordered[0].name, exact: true }).click();
  const selected = await panel.getByRole("button", { name: /^Remove piece \d+:/ }).allTextContents();
  await page.getByRole("button", { name: "Radio", exact: true }).click();
  assert.deepEqual(await panel.getByRole("button", { name: /^Remove piece \d+:/ }).allTextContents(), selected, "mode switching must preserve a rehearsal in progress");
  await page.reload();
  await page.getByTestId("phrase-rehearsal").waitFor();
  assert.deepEqual(await panel.getByRole("button", { name: /^Remove piece \d+:/ }).allTextContents(), selected, "reload must restore rehearsal pieces");
  assert.deepEqual(await state(page), lessonBefore, "rehearsal cannot advance or grade the language journey");
  await page.getByRole("button", { name: "Street", exact: true }).click();
  await panel.getByRole("button", { name: "Reset phrase", exact: true }).click();
  for (const piece of [...ordered].reverse()) await panel.getByRole("button", { name: piece.name, exact: true }).click();
  await panel.getByRole("button", { name: "Check phrase", exact: true }).click();
  assert.equal(await panel.getAttribute("data-complete"), "false", "out-of-order pieces cannot complete rehearsal");
  assert.deepEqual(await journal(page), journalBefore, "rehearsal mistakes cannot count as a recall attempt");
  await panel.getByRole("button", { name: "Reset phrase", exact: true }).click();
  for (const piece of ordered) await panel.getByRole("button", { name: piece.name, exact: true }).click();
  await panel.getByRole("button", { name: "Check phrase", exact: true }).click();
  assert.equal(await panel.getAttribute("data-complete"), "true", "correct phrase assembly must receive practice feedback");
  assert.deepEqual(await journal(page), journalBefore, "guided phrase assembly cannot earn unaided mastery");
  assert.deepEqual(await state(page), lessonBefore);
  await noOverflow(page, "390px phrase rehearsal");
  await page.screenshot({ path: `${resultsDir}/tutor-rehearsal-phone.png`, fullPage: true, animations: "disabled" });
  await button(page, "View model phrase").click();
  assert.equal(await page.getByTestId("model-phrase").locator(".wt-phrase strong").innerText(), lessonBefore.steps[lessonBefore.index].native, "the model phrase should remain available on request");
  assert.deepEqual(await journal(page), journalBefore);
}
async function noOverflow(page, label) {
  const width = page.viewportSize().width;
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + " page scrolls horizontally");
  const boxes = await page.locator(".world-tutor button:visible, .world-tutor input:visible, .atlas-dispatch button:visible").evaluateAll(nodes => nodes.map(n => {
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
  await context.addInitScript(() => {
    window.__tutorAudio = { starts: [], requests: [] };
    const originalStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      const startedAt = this.context.currentTime;
      const result = originalStart.apply(this, args);
      if (this.buffer) {
        const samples = this.buffer.getChannelData(0);
        let squares = 0, peak = 0;
        for (const sample of samples) { squares += sample * sample; peak = Math.max(peak, Math.abs(sample)); }
        window.__tutorAudio.starts.push({
          context: this.context, startedAt, sampleRate: this.buffer.sampleRate,
          duration: this.buffer.duration, channels: this.buffer.numberOfChannels,
          rms: Math.sqrt(squares / samples.length), peak,
        });
      }
      return result;
    };
    const originalFetch = window.fetch;
    window.fetch = function(resource, init) {
      const url = new URL(resource instanceof Request ? resource.url : String(resource), location.href).href;
      const isRecording = /\/voice\/ja\/train-station\.pcm(?:$|\?)/.test(url);
      const request = isRecording ? { url, ok: false, status: null } : null;
      if (request) window.__tutorAudio.requests.push(request);
      return originalFetch.call(this, resource, init).then(response => {
        if (request) { request.ok = response.ok; request.status = response.status; }
        return response;
      });
    };
  });
  const page = await context.newPage();
  activePage = page;
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(server.url + "/#world");
  await page.getByRole("button", { name: "Start Japan journey in Japanese", exact: true }).click();
  await page.locator(".wt-arrival").waitFor();
  assert(page.url().endsWith("#tutor/JPN"), "featured destination must board a playable country journey");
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
  const journalBeforeVoice = await journal(page);
  await button(page, "Hear it slowly").click();
  await page.waitForFunction(() => window.__tutorAudio.requests.some(request =>
    /\/voice\/ja\/train-station\.pcm(?:$|\?)/.test(request.url) && request.ok && request.status === 200));
  await page.waitForFunction(() => window.__tutorAudio.starts.some(source =>
    source.sampleRate === 24000 && source.channels === 1 && source.duration >= 1.3 && source.duration <= 2 &&
    source.rms > .005 && source.peak > .03 && source.context.state === "running" &&
    source.context.currentTime - source.startedAt >= .09));
  const audio = await page.evaluate(() => {
    const source = window.__tutorAudio.starts.find(source => source.sampleRate === 24000 && source.duration >= 1.3 && source.duration <= 2);
    return {
      sampleRate: source.sampleRate, channels: source.channels, duration: source.duration,
      rms: source.rms, peak: source.peak, contextState: source.context.state,
      clockAdvanced: source.context.currentTime - source.startedAt,
      request: window.__tutorAudio.requests.find(request => request.url.endsWith("/voice/ja/train-station.pcm"))?.status,
    };
  });
  assert.equal(audio.sampleRate, 24000);
  assert.equal(audio.channels, 1);
  assert(audio.duration >= 1.3 && audio.duration <= 2, "the recorded phrase must keep its expected duration");
  assert(audio.rms > .005 && audio.peak > .03 && audio.peak <= 1, "the PCM recording must contain meaningful bounded audio energy");
  assert.equal(audio.contextState, "running");
  assert(audio.clockAdvanced >= .09, "the audio context must advance after starting the actual voice buffer");
  assert.equal(audio.request, 200, "hearing the phrase must fetch the actual offline PCM take");
  console.log("PASS", kind, "recorded Japanese PCM buffer started with a running audio clock", audio);
  assert.deepEqual(await journal(page), journalBeforeVoice, "hearing a model phrase cannot grade recall");
  await rehearse(page);
  while ((await state(page)).steps[(await state(page)).index].kind === "teach") await next(page);

  const before = await state(page);
  const first = before.steps[before.index];
  const identity = await page.locator(".wt-world svg path").evaluateAll(paths => paths.map(p => p.getAttribute("d")));
  const alternatives = await replyButtons(page).allTextContents();
  assert(alternatives.length >= 3 && new Set(alternatives).size === alternatives.length);
  assert.equal(alternatives.filter(choice => choice === first.native).length, 1);
  const wrongPhrase = alternatives.find(choice => !first.accepted.includes(choice));
  assert(wrongPhrase, "there must be an incorrect reply to test");
  await reply(page, wrongPhrase);
  const wrong = await state(page);
  assert.equal(await page.getByTestId("tutor-street").getAttribute("data-reaction"), "miss", "street should respond to a missed reply");
  assert.deepEqual(wrong.feedback, { correct: false, unaided: false, answer: wrongPhrase });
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
  await reply(page, hintedStep.native);
  assert.equal((await state(page)).feedback.correct, true, "choosing the model reply after a hint should succeed");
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
      await reply(page, step.native);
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

  const choices = await replyButtons(page).allTextContents();
  const firstReply = replyButtons(page).first();
  const switchingState = await state(page);
  await page.reload();
  await firstReply.waitFor();
  assert.deepEqual(await replyButtons(page).allTextContents(), choices, "reload must preserve the choices and their order");
  assert.deepEqual(await state(page), switchingState, "restoring a reply cannot grade it");
  await page.getByRole("button", { name: "Radio", exact: true }).click();
  assert.equal(await page.locator(".world-tutor").getAttribute("data-mode"), "radio");
  assert.equal(await page.getByRole("button", { name: "Radio", exact: true }).getAttribute("aria-pressed"), "true");
  assert.deepEqual(await replyButtons(page).allTextContents(), choices, "Street → Radio must preserve the choices");
  assert.deepEqual(await state(page), switchingState, "mode switches cannot reset the learning route");
  await noOverflow(page, "320px radio recall");
  const streetMode = page.getByRole("button", { name: "Street", exact: true });
  await streetMode.focus();
  await streetMode.press("Enter");
  assert.equal(await page.locator(".world-tutor").getAttribute("data-mode"), "street");
  assert.deepEqual(await replyButtons(page).allTextContents(), choices, "Radio → Street must preserve the choices");
  assert.deepEqual(await state(page), switchingState);
  const talk = page.getByTestId("street-interact");
  await talk.focus();
  await talk.press("Enter");
  assert(await firstReply.evaluate(choice => document.activeElement === choice), "talk action should focus a recall reply with the keyboard");
  assert.deepEqual(await replyButtons(page).allTextContents(), choices);
  assert.equal((await state(page)).hinted, false, "talking during recall cannot reveal the answer or consume a hint");
  const clerk = page.getByTestId("street-clerk");
  assert((await clerk.getAttribute("aria-label")).startsWith("Approach "), "the person in the scene must have an accessible interaction name");
  await clerk.click();
  assert(await firstReply.evaluate(choice => document.activeElement === choice), "clicking the person should open the same recall interaction");
  assert.deepEqual(await replyButtons(page).allTextContents(), choices);
  const cat = page.getByTestId("street-cat");
  assert.equal(await cat.getAttribute("aria-label"), "Pet the platform cat");
  await cat.focus();
  await cat.press("Enter");
  await page.locator('[data-testid="tutor-street"][data-cat="awake"]').waitFor();
  assert.deepEqual(await state(page), switchingState, "the scenery interaction cannot consume or answer a lesson");
  assert.deepEqual(await replyButtons(page).allTextContents(), choices);
  await page.getByRole("button", { name: "Mute sound effects", exact: true }).click();
  assert(await page.getByRole("button", { name: "Enable sound effects", exact: true }).isVisible(), "effects must be mutable from the game controls");
  assert.deepEqual(await replyButtons(page).allTextContents(), choices);
  await page.getByRole("button", { name: "Enable sound effects", exact: true }).click();
  assert.deepEqual(await state(page), switchingState, "audio settings cannot change a reply or its grade");
  await runDispatch(page, "JPN", true);
  await page.goto(server.url + "/#tutor/BOL");
  await button(page, "I know some Spanish").click();
  const boliviaChoices = replyGroup(page);
  await boliviaChoices.waitFor();
  assert.equal(await page.locator(".world-tutor").getByRole("textbox").count(), 0, "the Bolivia lesson must be playable without a keyboard");
  const boliviaKey = "terra-cognita.tutor.v1:BOL:es";
  const bolivia = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), boliviaKey);
  const spanishPhrase = bolivia.steps[bolivia.index].native;
  await noOverflow(page, "320px Spanish reply choices");
  await boliviaChoices.getByRole("button", { name: spanishPhrase, exact: true }).tap();
  await page.locator(".wt-feedback").waitFor();
  const graded = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), boliviaKey);
  assert.equal(graded.feedback.answer, spanishPhrase);
  assert.equal(graded.feedback.correct, true, "tapping a single Spanish reply must grade it without typing or confirmation");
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
  for (const countryId of ["MEX", "KEN", "KOR"]) {
    const dispatchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const country = await dispatchContext.newPage();
    activePage = country;
    country.setDefaultTimeout(15000);
    country.on("pageerror", error => errors.push(error.message));
    await country.goto(server.url + "/#tutor/" + countryId);
    await country.getByTestId("street-interact").waitFor();
    await runDispatch(country, countryId);
    await dispatchContext.close();
  }
  assert.deepEqual(errors, []);
  console.log("PASS", kind, "local story: contextual teaching, multiple-choice replies in Japanese and Bolivian Spanish, assisted scoring, delayed retry, saved resume, bounded completion, two-view phrase rehearsal, stable choices across reloads and navigation, four-country history/geography dispatch, phone/desktop layout, interactive Street and tuned Radio modes");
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
