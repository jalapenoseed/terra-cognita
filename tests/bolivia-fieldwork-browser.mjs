import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { serve } from "./server.mjs";

const cases = JSON.parse(fs.readFileSync("content/bolivia-investigations.json", "utf8"));
const server = await serve();
const browser = await chromium.launch(process.env.CHROMIUM_BINARY ? {
  executablePath: process.env.CHROMIUM_BINARY, args: ["--no-sandbox", "--disable-gpu"]
} : {});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, hasTouch: true });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(server.url + "/?play=radio#practice/BOL");
  const field = page.getByRole("region", { name: "Bolivia fieldwork" });
  const pick = async name => field.getByRole("button", {name, exact:true}).tap();
  await field.getByRole("button", {name: /Where the water goes/}).tap();
  const casesHere = cases.filter(item => item.chapter === "water");
  for (const [i, item] of casesHere.entries()) {
    await field.getByRole("heading", { name: item.question, exact:true }).waitFor();
    const options = field.getByRole("group", { name:"Choose an interpretation" }).getByRole("button");
    if (i === 0) {
      await pick("Consult field map");
      assert.equal(await field.getByRole("button", { name:"Rivers", exact:true }).getAttribute("aria-pressed"), "true");
      await field.locator(".br-hydrology").getByText("Desaguadero",{exact:true}).waitFor();
      await pick("Fold map");
    }
    if (item.id === "shoreline") {
      const slider = field.getByRole("slider");
      await slider.focus(); await slider.press("ArrowRight");
      assert.match(await field.locator("output").innerText(), /250 m/);
      await pick("Steep banks");
      assert.match(await field.locator("output").innerText(), /50 m/);
    }
    await options.filter({hasText:item.choices[i === 0 ? (item.answer+1)%4 : item.answer]}).tap();
    if (i === 0) {
      await page.reload();
      await field.getByText(item.explanation, {exact:true}).waitFor();
      assert(await field.getByRole("link",{name:item.source}).getAttribute("href") === item.url);
    }
    assert.equal(await field.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
    await pick(i === casesHere.length-1 ? "Finish investigation" : "Next question");
  }
  assert.match(await field.locator(".bf-score").innerText(), /4.*5/s);
  await pick("Revisit missed questions (1)");
  const first = casesHere[0];
  await field.getByRole("button").filter({hasText:first.choices[first.answer]}).tap();
  await pick("Finish investigation"); await pick("Back to investigations");
  assert.match(await field.getByRole("button",{name:/Where the water goes/}).innerText(), /Personal best · 4 \/ 5/);
  for (const title of ["Who held power?", "What moved the economy?"]) {
    await field.getByRole("button",{name:new RegExp(title.split("?")[0])}).tap();
    assert.equal(await field.locator(".bf-options button").count(), 4);
    await pick("Leave investigation");
  }
  assert.deepEqual(errors, []);
  console.log("PASS Bolivia touch investigations, terrain access, gauge experiment, saved feedback, missed-only review, first-attempt scoring");
} finally { await browser.close(); server.close(); }
