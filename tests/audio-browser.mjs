import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({ server: {host:"127.0.0.1", port:0}, logLevel:"error" });
await server.listen();
const browser = await chromium.launch(process.env.CHROMIUM_BINARY
  ? { executablePath: process.env.CHROMIUM_BINARY, args:["--no-sandbox","--no-zygote","--disable-gpu"] }
  : {});
try {
  const page = await browser.newPage();
  await page.route("**/audio-verification", r => r.fulfill({contentType:"text/html",body:
    '<button id="go">Play</button><script type="module">' +
    'import {playExpeditionCue,playTutorProp,ambient,chime} from "/apps/web/audio.ts";' +
    'window.trigger=()=>{};go.onclick=()=>trigger();playExpeditionCue("travel",true);window.coldOutputs=window.probe.outputs;window.sounds={playExpeditionCue,playTutorProp,ambient,chime};</script>'
  }));
  await page.addInitScript(() => {
    window.probe = { outputs:0, sources:0, trace:[], peak:0, errors:[] };
    addEventListener("unhandledrejection", e => window.probe.errors.push(String(e.reason)));
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(target,...args) {
      if (target instanceof AudioDestinationNode) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 512;
        connect.call(this, meter);
        window.probe.outputs++;
        const values = new Float32Array(meter.fftSize);
        setInterval(() => {
          meter.getFloatTimeDomainData(values);
          let sum = 0;
          for (const v of values) {
            sum += v*v;
            window.probe.peak = Math.max(window.probe.peak, Math.abs(v));
          }
          window.probe.trace.push(Math.sqrt(sum / values.length));
        }, 10);
      }
      return connect.call(this,target,...args);
    };
    for (const key of ["createOscillator","createBufferSource"]) {
      const create = BaseAudioContext.prototype[key];
      BaseAudioContext.prototype[key] = function(...args) {
        window.probe.sources++;
        return create.apply(this,args);
      };
    }
  });
  await page.goto(server.resolvedUrls.local[0] + "audio-verification");
  await page.waitForFunction(()=>window.sounds);
  assert.equal(await page.evaluate(()=>window.coldOutputs),0,"autoplay before first user gesture");
  const button = page.locator("#go");
  await page.evaluate(()=>{window.trigger=()=>window.sounds.playExpeditionCue("stamp",false)});
  await button.click();
  assert.equal(await page.evaluate(()=>window.probe.outputs),0,"mute avoids audio graph creation");

  const measured = {};
  for (const cue of ["select","correct","miss","stamp","travel","station","cafe","evening"]) {
    await page.evaluate(cue=>{
      window.probe.trace=[]; window.probe.peak=0;
      const play = ["station","cafe","evening"].includes(cue) ? window.sounds.playTutorProp : window.sounds.playExpeditionCue;
      window.trigger=()=>play(cue,true);
    },cue);
    const sources = await page.evaluate(()=>window.probe.sources);
    await button.click();
    await page.waitForTimeout(900);
    const sample = await page.evaluate(()=>({
      sources:window.probe.sources,
      peak:window.probe.peak,
      activeSamples:window.probe.trace.filter(rms=>rms>.00035).length,
      terminalRms:Math.max(...window.probe.trace.slice(-4)),
      outputs:window.probe.outputs,
    }));
    assert.equal(sample.outputs,1,"shared output graph");
    assert.ok(sample.sources>sources, cue+" created no voices");
    assert.ok(sample.peak>.004 && sample.peak<.6, cue+" unsafe or silent peak");
    assert.ok(sample.activeSamples>1 && sample.terminalRms<.0003, cue+" missing attack or release");
    measured[cue] = {voices:sample.sources-sources,peak:+sample.peak.toFixed(4), activeSamples:sample.activeSamples};
  }
  assert.ok(measured.travel.activeSamples > measured.select.activeSamples + 10,"short select and longer departure have distinct envelopes");
  const before = await page.evaluate(()=>window.probe.sources);
  await page.evaluate(()=>{
    window.sounds.playExpeditionCue("select",true);
    window.sounds.playExpeditionCue("select",true);
  });
  assert.equal(await page.evaluate(()=>window.probe.sources)-before,measured.select.voices,"repeated select was coalesced");

  await page.evaluate(()=>{window.trigger=()=>{window.stopAmbient=window.sounds.ambient()}});
  await button.click();
  await page.waitForTimeout(600);
  assert.ok(await page.evaluate(()=>Math.max(...window.probe.trace.slice(-6))>.001),"ambient music is audible");
  await page.evaluate(()=>window.stopAmbient());
  await page.waitForTimeout(160);
  assert.ok(await page.evaluate(()=>Math.max(...window.probe.trace.slice(-5))<.0003),"music switch fades active voices");
  await page.evaluate(()=>{window.probe.trace=[];window.sounds.chime(false)});
  await page.waitForTimeout(120);
  assert.ok(await page.evaluate(()=>Math.max(...window.probe.trace)>.001),"legacy feedback call plays through same graph");
  assert.deepEqual(await page.evaluate(()=>window.probe.errors),[]);
  console.log("PASS · Five expedition cues and three audible tutor props, autoplay, mute, master reuse, duplicate touch, ambient fade and legacy chime",measured);
} finally {
  await browser.close();
  await server.close();
}
