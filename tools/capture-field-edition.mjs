import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { build } from "vite";
import { chromium } from "playwright";
import { serve } from "../tests/server.mjs";

const project = process.cwd();
const output = path.join(project, "docs/media/v0.2");
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-edition-video-"));
const trips = JSON.parse(fs.readFileSync(path.join(project, "content/fieldtrips.json")));
const history = JSON.parse(fs.readFileSync(path.join(project, "content/history.json")));
fs.mkdirSync(output, { recursive: true });
await build({ root: project, logLevel: "warn", build: { outDir: path.join(scratch, "dist"), emptyOutDir: true } });
const world = JSON.parse(fs.readFileSync(path.join(project,"content/world.json"))).countries;
const reference = world.find(c => c.id === "BWA");
const namibia = world.find(c => c.id === "NAM");
process.chdir(scratch);
const host = await serve();
const browser = await chromium.launch(process.env.CHROMIUM_BINARY
  ? { executablePath: process.env.CHROMIUM_BINARY, args: ["--no-sandbox","--no-zygote","--disable-gpu"] }
  : {});

async function settled(page) {
  await page.locator(".peek").waitFor();
  await page.locator(".ident").waitFor({ state: "detached" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
}

async function capture({ filename, width, height, link = "", onReady, play }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
  // Split the game's real Web Audio output to a recorder as well as the speakers.
  await context.addInitScript(() => {
    // Echo actual pointer contact in the recording so viewers can follow map taps.
    document.addEventListener("pointerdown", event => {
      const ring = document.createElement("span");
      ring.setAttribute("aria-hidden", "true");
      Object.assign(ring.style, {position:"fixed", left:event.clientX+"px", top:event.clientY+"px",
        width:"27px",height:"27px",border:"2px solid #fff6ce",borderRadius:"50%",pointerEvents:"none",
        zIndex:"2147483647",boxShadow:"0 0 0 1px #17363d",transform:"translate(-50%,-50%)"});
      document.body.append(ring);
      const motion = ring.animate([{opacity:1,scale:.65},{opacity:0,scale:1.65}],{duration:470});
      motion.onfinish = () => ring.remove();
    }, true);
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target,...args) {
      if (target instanceof AudioDestinationNode) {
        window.captureAudioBus ??= this.context.createMediaStreamDestination();
        connect.call(this, window.captureAudioBus);
      }
      return connect.call(this,target,...args);
    };
  });
  const page = await context.newPage();
  await page.goto(host.url + link);
  await settled(page);
  await page.getByRole("button", { name: "Settings", exact: true }).tap();
  await page.getByRole("checkbox", { name:"Ambient exploration music" }).check();
  await page.getByRole("button", { name:"Return to atlas" }).tap();

  if (onReady) await onReady(page);
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const start = performance.now();
  function saveFrame(buffer,time) {
    const file = path.join(scratch, "frame-" + String(frames.length).padStart(5,"0") + ".jpg");
    fs.writeFileSync(file,buffer);
    frames.push({ file, time });
  }
  saveFrame(await page.screenshot({type:"jpeg",quality:94}),0);
  cdp.on("Page.screencastFrame", frame => {
    saveFrame(Buffer.from(frame.data,"base64"), (performance.now() - start) / 1000);
    cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(()=>{});
  });
  await page.evaluate(() => {
    const rec = new MediaRecorder(window.captureAudioBus.stream);
    const chunks = [];
    window.finishCaptureAudio = () => new Promise(resolve => {
      rec.onstop = async () => {
        const arr = new Uint8Array(await new Blob(chunks).arrayBuffer());
        let binary = "";
        for (const n of arr) binary += String.fromCharCode(n);
        resolve(btoa(binary));
      };
      rec.stop();
    });
    rec.ondataavailable = ({data}) => chunks.push(data);
    rec.start();
  });
  await cdp.send("Page.startScreencast",{format:"jpeg",quality:92,maxWidth:width,maxHeight:height});
  await play(page);
  const duration = (performance.now() - start) / 1000;
  await cdp.send("Page.stopScreencast");
  const audio = await page.evaluate(()=>window.finishCaptureAudio());
  fs.writeFileSync(path.join(scratch,"game-audio.webm"),Buffer.from(audio,"base64"));
  const shotList = frames.map((frame,i) => {
    const next = frames[i+1]?.time ?? duration;
    return "file '" + path.basename(frame.file) + "'\nduration " + Math.max(.001,next-frame.time).toFixed(4);
  }).join("\n");
  fs.writeFileSync(path.join(scratch,"frames.ffconcat"),"ffconcat version 1.0\n"+shotList+"\nfile '"+path.basename(frames.at(-1).file)+"'\n");
  const dest = path.join(output, filename);
  execFileSync("ffmpeg", ["-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i","frames.ffconcat","-i","game-audio.webm",
    "-t",duration.toFixed(2),"-vf","fps=24","-af","volume=2,afade=t=in:d=0.5,afade=t=out:st="+(duration-.7).toFixed(2)+":d=0.7",
    "-c:v","libx264","-preset","fast","-crf",width > height ? "23" : "21","-maxrate",width > height ? "740k" : "1200k","-bufsize","1600k","-pix_fmt","yuv420p","-threads","2","-c:a","aac","-b:a","64k","-movflags","+faststart",dest],{stdio:"inherit"});
  console.log("Captured",frames.length,"actual compositor frames across",duration.toFixed(2),"seconds.",dest,fs.statSync(dest).size,"bytes.");
  await context.close();
}

async function namibiaRun(page) {

  const canvas = await page.locator(".mapcanvas").boundingBox();
  const scale = Math.max(canvas.width / 369, canvas.height / 136) * 1.8;
  const placeX = canvas.x + canvas.width / 2 + (namibia.center[0] - reference.center[0]) * scale;
  const placeY = canvas.y + canvas.height / 2 - (namibia.center[1] - reference.center[1]) * scale;
  const pause = ms => page.waitForTimeout(ms);

  await pause(1100);
  await page.touchscreen.tap(placeX,placeY);
  await page.getByRole("heading",{name:"Namibia",exact:true}).waitFor();
  await pause(1800);
  await page.getByRole("button",{name:"Open field guide"}).tap();
  const doc = page.locator(".country-guide");
  await doc.locator(".cg-note").waitFor();
  const cover = doc.locator(".cg-cover img");
  if (await cover.count()) await cover.evaluate(img => img.decode());
  await page.evaluate(()=>document.fonts.ready);
  await pause(950);
  await page.screenshot({path:path.join(output,"namibia-field-guide.jpg"), quality:92});
  await pause(1750);
  await doc.locator(".cg-note").evaluate(el => el.scrollIntoView({behavior:"smooth",block:"center"}));
  await pause(2600);
  const practice = doc.getByRole("button",{name:"Practice this place"});
  await practice.evaluate(el => el.scrollIntoView({behavior:"smooth",block:"center"}));
  await pause(430);
  await practice.tap();
  await page.locator(".fx-notes").waitFor();
  await pause(1900);
  await page.getByRole("button",{name:"Begin field check"}).tap();
  await page.getByRole("heading",{name:"Which pin marks Namibia?"}).waitFor();
  await pause(2000);
  const lat = Math.abs(namibia.center[1]).toFixed(1) + "°S";
  const pin = page.locator(".fx-world").getByRole("button",{ name: new RegExp("^Map pin [A-C], "+lat) });
  assert.equal(await pin.count(), 1);
  await pin.tap();
  await page.locator(".fx-feedback").waitFor();
  assert.match(await page.locator(".fx-feedback").innerText(), /Correct/);
  await pause(2400);
}

async function tour(page) {
  const route = trips.find(trip => trip.id === "harbours");
  const pause = ms => page.waitForTimeout(ms);
  await pause(900);
  await page.getByRole("button",{name:"Field trips",exact:true}).first().tap();
  const panel = page.locator(".trip-panel");
  await panel.getByRole("button",{name:"Start "+route.title,exact:true}).waitFor();
  await pause(1200);
  await panel.getByRole("button",{name:"Start "+route.title,exact:true}).tap();
  for (const [index,stop] of route.stops.entries()) {
    const site = history.find(event => event.id === stop.event);
    await panel.getByRole("heading",{name:site.place,exact:true}).waitFor();
    const longitude = Math.abs(site.lon).toFixed(1) + "° " + (site.lon < 0 ? "W" : "E");
    await page.waitForFunction(value => document.querySelector(".coords")?.textContent.includes(value),longitude);
    await pause(index === 0 ? 3800 : 3400);
    await panel.getByRole("button",{name:"Check recall",exact:true}).tap();
    await panel.getByRole("heading",{name:stop.question,exact:true}).waitFor();
    await pause(1850);
    await panel.getByRole("button",{name:stop.choices[stop.answer],exact:true}).tap();
    await panel.getByRole("status").filter({hasText:stop.feedback}).waitFor();
    await pause(1450);
    await panel.getByRole("button",{name:index === route.stops.length-1 ? "Finish trip" : "Next stop",exact:true}).tap();
  }
  await panel.getByRole("heading",{name:"Journey complete"}).waitFor();
  assert.match(await panel.locator(".trip-summary").innerText(),/3 of 3/);
  await pause(1850);
}

try {
  for (const [name,width,height] of [["desktop-atlas",1440,900],["phone-atlas",390,844]]) {
    const page = await browser.newPage({ viewport: {width,height}, deviceScaleFactor: name === "phone-atlas" ? 2 : 1 });
    await page.goto(host.url);
    await settled(page);
    await page.screenshot({ path: path.join(output, name + ".jpg"), quality: 90 });
    await page.close();
  }

  await capture({filename: "namibia-gameplay.mp4",width:540,height:960,link:"/#atlas/BWA",
    onReady: async page => {
      await page.getByRole("button",{name:"Minimize country card"}).tap();
      await page.waitForTimeout(550);
    },play:namibiaRun});
  await capture({filename: "field-trips-overview.mp4",width:1152,height:648,play:tour});
} finally {
  await browser.close();
  host.close();
  process.chdir(project);
  fs.rmSync(scratch,{recursive:true,force:true});
}
