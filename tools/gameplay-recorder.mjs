import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";

/** Add live touch visibility and tap the actual Web Audio master for recording. */
export async function attachRecorder(context) {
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
}

/** Capture compositor frames at their real timestamps, then join them with the live audio. */
export async function recordGameplay(page, destination, play) {
  const dest = path.resolve(destination);
  const { width, height } = page.viewportSize();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "terra-screen-recording-"));
  try {
    const cdp = await page.context().newCDPSession(page);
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
    execFileSync("ffmpeg", ["-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i","frames.ffconcat","-i","game-audio.webm",
      "-t",duration.toFixed(2),"-vf","fps=24","-af","volume=2,afade=t=in:d=0.5,afade=t=out:st="+(duration-.7).toFixed(2)+":d=0.7",
      "-c:v","libx264","-preset","fast","-crf",width > height ? "23" : "21","-maxrate",width > height ? "740k" : "1200k","-bufsize","1600k","-pix_fmt","yuv420p","-threads","2","-c:a","aac","-b:a","64k","-movflags","+faststart",dest],{ cwd:scratch, stdio:"inherit" });
    console.log("Captured",frames.length,"actual compositor frames across",duration.toFixed(2),"seconds.",dest,fs.statSync(dest).size,"bytes.");
  } finally {
    fs.rmSync(scratch, {recursive:true, force:true});
  }
}
