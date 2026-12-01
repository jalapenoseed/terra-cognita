import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "vite";
import { chromium } from "playwright";
import { serve } from "../tests/server.mjs";
import { attachRecorder, recordGameplay } from "./gameplay-recorder.mjs";

const root = process.cwd();
const output = path.join(root, "docs/media/v0.3");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "terra-passport-capture-"));
const json = filename => JSON.parse(fs.readFileSync(path.join(root, filename), "utf8"));
const flags = json("content/run-flags.json");
const concepts = json("content/lingua/concepts.json");
const japanese = json("content/lingua/ja.json");
const fuji = json("content/discoveries.json").find(record => record.iso2 === "JP");

async function settledAtlas(page) {
  await page.getByRole("button", {name:"Play Japan",exact:true}).waitFor();
  await page.locator(".ident").waitFor({state:"detached"});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(700);
}

async function still(page, filename) {
  await page.screenshot({path:path.join(output,filename),type:"jpeg",quality:90});
}

async function japanRun(page) {
  const wait = ms => page.waitForTimeout(ms);
  await page.locator(".ident").waitFor({state:"detached"});
  await wait(750);
  await page.getByRole("button",{name:"Play Japan",exact:true}).tap();
  const run = page.getByRole("region",{name:"Passport run in Japan"});
  const feedback = run.locator(".cr-feedback.right");
  await run.locator(".cr-flags").waitFor();
  await wait(1550);
  const flag = run.locator(".cr-flags button").filter({has:page.locator(`.countryFlag[aria-label="Atlas flag for Japan"]`)});
  assert.ok((await flag.getAttribute("aria-label")).includes(flags.JP));
  await flag.tap();
  await feedback.waitFor();
  await wait(800);
  await run.getByRole("button",{name:"Next challenge"}).tap();
  const phrase = run.locator(".cr-utterance b[lang]");
  const native = await phrase.innerText();
  const meanings = concepts.filter(c => japanese.phrases[c.id] === native).map(c=>c.english);
  const choice = run.locator(".cr-option");
  const options = await choice.evaluateAll(nodes=>nodes.map(node=>node.getAttribute("aria-label")));
  const correct = options.find(answer=>meanings.includes(answer));
  assert.ok(correct, "phrase answer resolves in the released Japanese curriculum");
  await wait(750);
  await still(page,"japan-phrase.jpg");
  await wait(1250);
  await run.getByRole("button",{name:correct,exact:true}).tap();
  await feedback.waitFor();
  await wait(900);
  await run.getByRole("button",{name:"Next challenge"}).tap();
  await run.getByRole("heading",{name:fuji.prompt,exact:true}).waitFor();
  await wait(1850);
  await run.getByRole("button",{name:fuji.choices[fuji.answer],exact:true}).tap();
  await feedback.waitFor();
  await wait(1900);
  await run.getByRole("button",{name:"See passport result"}).tap();
  await run.getByRole("heading",{name:"Stamp earned!"}).waitFor();
  assert.match(await run.locator(".cr-passport").innerText(),/3 of 3/);
  await wait(900);
  await still(page,"japan-passport-stamp.jpg");
  await wait(1500);
  const departure = run.locator(".cr-travel");
  const next = await departure.locator("b").innerText();
  await departure.tap();
  await page.getByRole("region",{name:"Passport run in "+next,exact:true}).waitFor();
  await wait(1450);
}

let browser, host;
try {
  fs.mkdirSync(output,{recursive:true});
  await build({root,logLevel:"warn",build:{outDir:path.join(work,"dist"),emptyOutDir:true}});
  process.chdir(work);
  host = await serve();
  browser = await chromium.launch(process.env.CHROMIUM_BINARY
    ? {executablePath:process.env.CHROMIUM_BINARY,args:["--no-sandbox","--no-zygote","--disable-gpu"]} : {});
  for (const device of [
    {name:"atlas-desktop.jpg",width:1440,height:900,dpr:1},
    {name:"atlas-mobile.jpg",width:390,height:844,dpr:2},
  ]) {
    const page = await browser.newPage({viewport:{width:device.width,height:device.height},deviceScaleFactor:device.dpr});
    await page.goto(host.url);
    await settledAtlas(page);
    await still(page,device.name);
    await page.close();
  }
  const context = await browser.newContext({viewport:{width:540,height:960},hasTouch:true});
  await attachRecorder(context);
  const page = await context.newPage();
  await page.goto(host.url);
  await settledAtlas(page);
  await page.getByRole("button",{name:"Open game menu"}).tap();
  await page.getByRole("button",{name:"Settings",exact:true}).tap();
  await page.getByRole("checkbox",{name:"Ambient exploration music"}).check();
  await page.getByRole("button",{name:"Replay studio ident"}).tap();
  await recordGameplay(page,path.join(output,"passport-gameplay.mp4"),japanRun);
  await context.close();
} finally {
  await browser?.close();
  host?.close();
  process.chdir(root);
  fs.rmSync(work,{recursive:true,force:true});
}
