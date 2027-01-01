// Single-file, offline edition of the multilingual atlas. No external asset requests.
import { build } from "vite";
import fs from "node:fs";
const read = (p) => fs.readFileSync(p, "utf8");
const data = (path, type) =>
  "data:" + type + ";base64," + fs.readFileSync(path).toString("base64");
const clips = Object.fromEntries(
  fs
    .readdirSync("public/voice/ja")
    .filter((x) => x.endsWith(".pcm"))
    .map((x) => [
      x.slice(0, -4),
      data("public/voice/ja/" + x, "application/octet-stream"),
    ]),
);
const { output } = await build({
  configFile: false,
  publicDir: false,
  base: "./",
  plugins: [
    {
      name: "local-recordings",
      enforce: "pre",
      transform(src, id) {
        if (id.endsWith("/useTutorVoice.ts"))
          return src.replace(
            "fetch(`./voice/ja/${id}.pcm`)",
            "fetch(" + JSON.stringify(clips) + "[id])",
          );
      },
    },
  ],
  build: {
    write: false,
    target: "es2020",
    assetsInlineLimit: 10000000,
    cssCodeSplit: false,
    rollupOptions: {
      input: "apps/web/portable.tsx",
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
const js = output
  .find((f) => f.type === "chunk")
  .code.replaceAll("./compass.svg", data("public/compass.svg", "image/svg+xml"))
  .replace(/<\/script/gi, "<\\/script");
const css = output.find((f) => f.fileName.endsWith(".css")).source;
const licenses = [
  "docs/world-database-license.txt",
  "docs/world-sources.md",
  ...fs.readdirSync("public/licenses").map((f) => "public/licenses/" + f),
]
  .map(read)
  .join("\n")
  .replaceAll("<", "&lt;");
const html =
  '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Terra Cognita · World Languages</title><style>body{margin:0;background:#081923}' +
  css +
  '</style></head><body><div id="root"></div><template id="licenses">' +
  licenses +
  "</template><script>" +
  js +
  "</script></body></html>";
fs.writeFileSync(process.argv[2] || "Terra-Cognita-World-Languages.html", html);
