import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { serve } from "./server.mjs";
const server = await serve(),
  errors = [],
  passed = [];
const kind = process.env.BROWSER || "chromium",
  engine = { chromium, firefox, webkit }[kind];
const binary = process.env.CHROMIUM_BINARY;
const browser = await engine.launch(
  kind === "chromium" && binary
    ? {
        executablePath: binary,
        args: ["--no-sandbox", "--disable-gpu", "--no-zygote"],
      }
    : {},
);
const world = JSON.parse(fs.readFileSync("content/world.json")).countries;
const check = (title) => {
  passed.push(title);
  console.log("PASS", kind, title);
};
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
  });
  const p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(13000);
  await p.goto(server.url);
  await p.locator(".peek").waitFor();
  await p.locator(".ident").waitFor({ state: "detached" });
  await p.evaluate(() => document.fonts.ready);
  const nav = async (label) => {
    await p.getByRole("button", {name:"Open game menu"}).click();
    await p.getByRole("navigation", {name:"Game menu"}).getByRole("button", { name: label, exact: true }).click();
  };
  const cameraTools = async () => p.getByRole("button", {name:"Map controls",exact:true}).click();
  const close = async () =>
    p.getByRole("button", { name: "Return to atlas" }).click();
  const openCountry = async (name) => {
    await p
      .getByRole("textbox", { name: "Search countries and cities" })
      .fill(name);
    await p.locator(".results button").first().click();
  };
  await openCountry("Paris");
  assert.equal(await p.locator(".countryrow h2").innerText(), "France");
  await p.getByRole("button", { name: "Open field guide" }).click();
  await p.getByRole("button", { name: "French phrases" }).click();
  await p.getByRole("button", { name: "Read phrasebook" }).click();
  assert.equal(await p.locator(".booklist article").count(), 50);
  check("city → country → 50-phrase book");
  await p.getByRole("button", { name: "Start five phrases" }).click();
  for (let i = 0; i < 5; i++) {
    await p.getByRole("button",{name:"Try from memory"}).click();
    await p.locator(".options button").first().click();
    await p
      .getByRole("button", {
        name: i === 4 ? "See result" : "Continue",
        exact: true,
      })
      .click();
  }
  await p.getByText("Phrase practice complete").waitFor();
  await close();
  check("five-phrase session and result");
  await cameraTools();
  await p.getByRole("button", { name: "Reset map view" }).click();
  const box = await p.locator("canvas").boundingBox();
  const scale = Math.max(box.width / 369, box.height / 174);
  const toScreen = (lon, lat) => [
    box.x + box.width / 2 + (lon - 11) * scale,
    box.y + box.height / 2 - (lat - 14) * scale,
  ];
  await p.mouse.click(...toScreen(20, 22));
  await p.getByRole("region", {name:"Libya expedition",exact:true}).waitFor();
  await p.getByRole("button", {name:"Terra Cognita home"}).click();
  check("real canvas hit selects Libya");
  await cameraTools();
  await p.getByRole("button", { name: "Globe", exact: true }).click();
  await p.getByRole("button", { name: "Zoom in" }).click();
  await p.getByRole("button", { name: "Reset map view" }).click();
  await cameraTools();
  await p.getByRole("button", { name: "Layers", exact: true }).click();
  await p.getByRole("button", { name: "Rivers & lakes" }).click();
  await p.getByRole("button", { name: "Political", exact: true }).click();
  check("globe, zoom, hydrography and layers");
  await nav("Geography");
  await p.getByRole("button", { name: /Unlabeled atlas/ }).click();
  await p.locator(".mapquiz").waitFor();
  await p.mouse.click(...toScreen(20, 22));
  await p.locator(".mapquiz .feedback").waitFor();
  await p.getByRole("button", { name: "Exit map quiz" }).click();
  check("unlabeled map answer and explanation");
  await nav("History");
  await p.locator(".sheet select").selectOption("EG");
  assert.equal(await p.locator(".timeline article").count(), 2);
  await p.locator(".timeline .textbtn").first().click();
  await p.locator(".reopen").waitFor();
  check("historical timeline maps its site");
  await nav("Daily challenge");
  await p.getByRole("button", { name: "Begin daily challenge" }).click();
  for (let i = 0; i < 5; i++) {
    const question = await p.locator(".prompt").innerText();
    const c = world.find(
      (c) => "What is the capital of " + c.name + "?" === question,
    );
    await p
      .locator(".options")
      .getByRole("button", { name: c.capital[0], exact: true })
      .click();
    await p.locator(".feedback .primary").click();
  }
  await p.getByText("5 of 5 correct.", { exact: false }).waitFor();
  await close();
  check("daily challenge and correct scoring");
  await p.getByRole("button", { name: "Field journal", exact: true }).click();
  await p.getByRole("button", { name: /World systems lab/ }).click();
  await p.getByRole("button", { name: "Trade +4", exact: true }).click();
  await p.getByText("The rival chose", { exact: false }).waitFor();
  await p.getByLabel("Scenario").selectOption("Renewable adoption");
  await p.getByRole("button", { name: /Fund .*2 credits/ }).click();
  await p.getByRole("button", { name: "Next month" }).click();
  await close();
  check("strategy AI turn and energy grant");
  const before = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("terra-cognita-v1")),
  );
  await p.reload();
  await p.locator(".peek").waitFor();
  const after = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("terra-cognita-v1")),
  );
  assert.equal(before.xp, after.xp);
  assert.equal(before.sessions, after.sessions);
  check("save round trip");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) =>
        navigator.serviceWorker.addEventListener("controllerchange", r, {
          once: true,
        }),
      );
  });
  server.setDisconnected(true);
  if (kind !== "webkit") await context.setOffline(true);
  await p.reload();
  await p.locator(".peek").waitFor();
  await nav("Languages");
  await p.locator(".sheet select").first().selectOption("de");
  await p.getByRole("button", { name: "Read phrasebook" }).click();
  assert.equal(await p.locator(".booklist article").count(), 50);
  await close();
  server.setDisconnected(false);
  if (kind !== "webkit") await context.setOffline(false);
  check("offline reload and a different language pack");
  if (kind === "chromium" && process.env.FULL_QA === "1") {
    await nav("Geography");
    // Drive React's real button handlers through browser DOM activation. The first round was pointer-driven above.
    await p.evaluate(async () => {
      const frame = () => new Promise((r) => setTimeout(r, 0));
      const click = async (sel, read) => {
        for (let i = 0; i < 250; i++) {
          const b = [...document.querySelectorAll(sel)].find(
            (b) => !b.disabled && (!read || b.textContent.includes(read)),
          );
          if (b) {
            b.click();
            await frame();
            return;
          }
        }
        throw Error("Missing " + sel + " " + read);
      };
      for (let g = 0; g < 100; g++) {
        await click(".listbtn", "Capital cities");
        for (let j = 0; j < 5; j++) {
          await click(".options button");
          await click(".feedback .primary");
        }
        await click(".result .primary");
      }
    });
    const total = await p.evaluate(
      () => JSON.parse(localStorage.getItem("terra-cognita-v1")).sessions,
    );
    assert.equal(total, after.sessions + 100);
    await close();
    check("100 complete browser quiz sessions, 500 answers");
  }
  await context.close();
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    const mobile = await browser.newContext({
      viewport: { width: w, height: h },
      hasTouch: true,
    });
    const page = await mobile.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url);
    await page.locator(".peek").waitFor();
    await page.locator(".ident").waitFor({ state: "detached" });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("button", { name: "Open field guide" }).tap();
    await page.locator(".sheet").waitFor();
    await page.getByRole("button", { name: "Return to atlas" }).tap();
    assert(await page.locator(".peek").isVisible());
    if (w === 390 && kind === "chromium") {
      const cdp = await mobile.newCDPSession(page);
      const zoom = await page.locator("canvas").boundingBox();
      const y = zoom.y + zoom.height * 0.4;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: 140, y, id: 1 },
          { x: 220, y, id: 2 },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: 100, y, id: 1 },
          { x: 260, y, id: 2 },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page.waitForTimeout(120);
      await page.getByRole("button", { name: "Map controls" }).tap();
      await page.getByRole("button", { name: "Reset map view" }).tap();
      const prev = await page.locator(".coords").innerText();
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 180, y, id: 1 }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: 245, y: y + 20, id: 1 }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await page.waitForTimeout(100);
      assert.notEqual(await page.locator(".coords").innerText(), prev);
      check("two-finger gesture and one-finger pan");
    }
    await mobile.close();
    check(w + "×" + h + " touch layout");
  }
  assert.deepEqual(errors, []);
  check("no uncaught page errors");
} finally {
  await browser.close();
  server.close();
}
