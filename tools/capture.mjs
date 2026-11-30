import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { serve } from "../tests/server.mjs";
const url = await serve(),
  dir = "docs/media";
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync("test-results/footage", { recursive: true });
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu", "--no-zygote"],
      }
    : {},
);
try {
  for (const [name, width, height] of [
    ["overview", 1280, 720],
    ["vertical", 540, 960],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      recordVideo: { dir: "test-results/footage", size: { width, height } },
    });
    const page = await context.newPage();
    const pause = (t) => page.waitForTimeout(t);
    await page.goto(url.url);
    await page.locator(".peek").waitFor();
    await pause(1550);
    await page.screenshot({
      path: path.join(
        dir,
        name === "overview" ? "atlas-desktop.jpg" : "atlas-phone.jpg",
      ),
      type: "jpeg",
      quality: 88,
    });
    await pause(850);
    await page.getByRole("button", { name: "Globe", exact: true }).click();
    await pause(950);
    const box = await page.locator("canvas").boundingBox();
    await page.mouse.move(width * 0.65, box.y + box.height * 0.43);
    await page.mouse.down();
    await page.mouse.move(width * 0.46, box.y + box.height * 0.47, {
      steps: 18,
    });
    await page.mouse.up();
    await pause(800);
    await page.getByRole("button", { name: "Atlas", exact: true }).click();
    await page.getByRole("button", { name: "Next featured country" }).click();
    await pause(900);
    await page.getByRole("button", { name: "Open field guide" }).click();
    await pause(1350);
    await page.getByRole("button", { name: "Italian phrases" }).click();
    await page.getByRole("button", { name: "Start five phrases" }).click();
    await pause(1050);
    await page.getByRole("button", { name: "Try from memory" }).click();
    await page.locator(".options button").first().click();
    await pause(900);
    await page.getByRole("button", { name: "Return to atlas" }).click();
    await page.locator("nav").getByRole("button", { name: "History" }).click();
    await pause(1250);
    await page.screenshot({
      path: path.join(
        dir,
        name === "overview" ? "history-desktop.jpg" : "history-phone.jpg",
      ),
      type: "jpeg",
      quality: 85,
    });
    await page.getByRole("button", { name: "Return to atlas" }).click();
    await page
      .getByRole("button", { name: "Daily challenge", exact: true })
      .click();
    await page.getByRole("button", { name: "Begin daily challenge" }).click();
    await pause(800);
    const question = await page.locator(".prompt").innerText(),
      world = JSON.parse(fs.readFileSync("content/world.json")).countries;
    const c = world.find(
      (c) => "What is the capital of " + c.name + "?" === question,
    );
    await page
      .locator(".options")
      .getByRole("button", { name: c.capital[0], exact: true })
      .click();
    await pause(1000);
    await page.getByRole("button", { name: "Return to atlas" }).click();
    await page.getByRole("button", { name: "Reset map view" }).click();
    await pause(1000);
    const video = page.video();
    await context.close();
    const raw = await video.path();
    const dest = path.join(dir, "terra-cognita-" + name + ".mp4");
    const result = spawnSync(
      "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        raw,
        "-f",
        "lavfi",
        "-i",
        "aevalsrc=0.016*sin(2*PI*220*t)+0.009*sin(2*PI*329.63*t+0.8*sin(t))+0.006*sin(2*PI*392*t):s=44100",
        "-af",
        "afade=t=in:d=2,volume=0.8",
        "-c:v",
        "libx264",
        "-crf",
        "26",
        "-preset",
        "fast",
        "-threads",
        "2",
        "-c:a",
        "aac",
        "-b:a",
        "64k",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-shortest",
        dest,
      ],
      { stdio: "inherit" },
    );
    if (result.status !== 0) throw Error("Transcode failed");
    console.log(dest, fs.statSync(dest).size);
  }
} finally {
  await browser.close();
  url.close();
}
