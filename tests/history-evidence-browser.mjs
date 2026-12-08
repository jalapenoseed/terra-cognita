import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { serve } from "./server.mjs";

const files = JSON.parse(fs.readFileSync(new URL("../content/history-evidence.json", import.meta.url)));
const server = await serve();
const browser = await chromium.launch(process.env.CHROMIUM_BINARY ? {
  executablePath: process.env.CHROMIUM_BINARY, args: ["--no-sandbox", "--disable-gpu"]
} : {});
try {
  const page = await browser.newPage({viewport:{width:320,height:740},hasTouch:true});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(server.url + "/#history/JPN");
  const room = page.getByRole("region", {name:"History investigations"});
  const button = name => room.getByRole("button", {name,exact:true});
  for (const file of files) {
    await page.getByLabel("Country timeline").selectOption(file.iso);
    await room.locator(".hr-case-list button").first().filter({hasText:file.title}).waitFor();
    await room.getByRole("button", {name:new RegExp(file.title)}).tap();
    for (const [i, q] of file.questions.entries()) {
      await room.getByRole("heading", {name:q.prompt,exact:true}).waitFor();
      assert.equal(await room.getByRole("link").count(), q.exhibits.length);
      assert.equal(await room.locator(".hr-verdict").count(),0);
      const idx = i === 0 ? (q.correct + 1) % q.answers.length : q.correct;
      await button(q.answers[idx]).tap();
      assert.equal(await room.getByRole("group").getByRole("button",{disabled:true}).count(), 3);
      if (i === 0) await room.getByText(q.feedback[idx],{exact:true}).waitFor();
      await room.getByText(q.why,{exact:true}).waitFor();
      assert(await room.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await button(i === file.questions.length - 1 ? "Close case" : "Next finding").tap();
    }
    await room.getByText("2 / 3 findings supported on your first pass.").waitFor();
    await button("Revisit missed evidence").tap();
    await button(file.questions[0].answers[file.questions[0].correct]).tap();
    await button("Close case").tap();
    await room.getByText("1 / 1 findings supported in review.").waitFor();
    await button("Return to cases").tap();
  }
  assert.deepEqual(errors,[]);
  console.log("PASS 320px history evidence: all nine judgments, country selection, sources, targeted feedback, missed-only review");
} finally {
  await browser.close();
  server.close();
}
