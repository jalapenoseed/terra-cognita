import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "./server.mjs";

const json = (p) =>
  JSON.parse(readFileSync(new URL("../content/" + p, import.meta.url), "utf8"));
const pack = json("lingua/ja.json");
const concepts = json("lingua/concepts.json");
const discovery = json("discoveries.json").find((d) => d.iso2 === "JP");
const server = process.env.COUNTRY_RUN_TEST_URL ? null : await serve();
const base = process.env.COUNTRY_RUN_TEST_URL || server.url;
const kind = process.env.BROWSER || "chromium";
const browser = await { chromium, firefox, webkit }[kind].launch(
  kind === "chromium" && process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu"],
      }
    : {},
);
const errors = [];
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };
async function pageFor(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/#expedition/JPN");
  await page.locator(".cr-option").first().waitFor();
  return page;
}
const role = (p, name) => p.getByRole("button", { name, exact: true });
const journal = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("terra-cognita-v1")));
async function answer(page, step, correct, hinted = false) {
  if (hinted) await page.getByRole("button", { name: /Use a hint/ }).click();
  const options = page.locator(".cr-option");
  if (step === 0) {
    const target = options.filter({
      has: page.locator('[aria-label="Atlas flag for Japan"]'),
    });
    if (correct) await target.click();
    else {
      const jp = await target.getAttribute("aria-label");
      const wrong = await options.evaluateAll(
        (bs, jp) => bs.findIndex((b) => b.getAttribute("aria-label") !== jp),
        jp,
      );
      await options.nth(wrong).click();
    }
  } else if (step === 1) {
    const native = await page.locator(".cr-utterance b").innerText();
    const ids = Object.entries(pack.phrases)
      .filter(([, value]) => native === value)
      .map(([id]) => id);
    const allowed = concepts
      .filter((c) => ids.includes(c.id))
      .map((c) => c.english);
    const ix = await options.evaluateAll(
      (bs, { allowed, correct }) =>
        bs.findIndex(
          (b) => allowed.includes(b.getAttribute("aria-label")) === correct,
        ),
      { allowed, correct },
    );
    assert(ix >= 0);
    await options.nth(ix).click();
  } else {
    const desired =
      discovery.choices[
        (discovery.answer + (correct ? 0 : 1)) % discovery.choices.length
      ];
    await role(page, desired).click();
  }
  await page.locator(".cr-feedback").waitFor();
}
try {
  const context = await browser.newContext(phone),
    p = await pageFor(context);
  assert(
    (await p.locator(".country-run").boundingBox()).height < 844 * 0.62,
    "map remains visible on entry",
  );
  await answer(p, 0, false);
  const afterOne = await journal(p);
  await p.reload();
  await p.locator(".cr-feedback").waitFor();
  assert.deepEqual((await journal(p)).recall, afterOne.recall);
  await role(p, "Next challenge").click();
  await role(p, "Read Japan field guide").click();
  await p.goBack();
  await p.locator(".cr-utterance").waitFor();
  await answer(p, 1, true);
  await role(p, "Open Japanese phrasebook").click();
  await p.waitForFunction(() => location.hash.startsWith("#languages"));
  await p.goBack();
  await p.locator(".cr-feedback").waitFor();
  await role(p, "Next challenge").click();
  await answer(p, 2, true);
  await p.waitForFunction(() =>
    JSON.parse(localStorage.getItem("terra-cognita-v1")).stamps.includes("JPN"),
  );
  // Reproduce an interrupted profile save after the final grade. The durable run
  // must rebuild the earned stamp without reporting any learning credit twice.
  await p.evaluate(() => {
    const key = "terra-cognita-v1";
    const profile = JSON.parse(localStorage.getItem(key));
    profile.stamps = [];
    localStorage.setItem(key, JSON.stringify(profile));
  });
  await p.reload();
  await p.locator(".cr-feedback").waitFor();
  await p.waitForFunction(() =>
    JSON.parse(localStorage.getItem("terra-cognita-v1")).stamps.includes("JPN"),
  );
  await role(p, "See passport result").click();
  await p.getByText("Stamp earned!", { exact: true }).waitFor();
  let saved = await journal(p);
  assert.deepEqual(saved.stamps, ["JPN"]);
  assert.equal(saved.xp, 20);
  assert.equal(saved.sessions, 1);
  await p.reload();
  await p.locator(".cr-result").waitFor();
  await role(p, "Review missed or assisted").click();
  await answer(p, 0, true);
  await role(p, "Finish review").click();
  await p.locator(".cr-result").waitFor();
  saved = await journal(p);
  assert.equal(saved.xp, 20);
  assert.equal(saved.sessions, 1);
  assert.deepEqual(saved.stamps, ["JPN"]);
  await p.locator(".cr-travel").click();
  await p.waitForFunction(
    () =>
      location.hash.startsWith("#expedition/") &&
      !location.hash.endsWith("/JPN"),
  );
  await p.locator(".cr-option").first().waitFor();
  await role(p, "Back to map").click();
  await p.waitForFunction(() => location.hash.startsWith("#atlas/"));
  await context.close();
  const assisted = await browser.newContext(phone),
    a = await pageFor(assisted);
  for (let step = 0; step < 3; step++) {
    await answer(a, step, true, true);
    await role(
      a,
      step === 2 ? "See passport result" : "Next challenge",
    ).click();
  }
  await a
    .getByText("0 of 3 unaided on the first pass.", { exact: true })
    .waitFor();
  assert.deepEqual((await journal(a)).stamps, []);
  assert.equal((await journal(a)).xp, 0);
  await role(a, "Replay run").click();
  await a.locator(".cr-option").first().waitFor();
  await assisted.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS",
    kind,
    "three-beat country game, guide and phrasebook Back, recovered stamp, single completion, reload at grading and results, distinct stamp versus assisted answers, review, replay, nearby country, no duplicate XP",
  );
} finally {
  await browser.close();
  server?.close();
}
