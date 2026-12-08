import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
export async function serve() {
  const root = path.resolve("dist");
  const mime = {
    ".js": "application/javascript",
    ".json": "application/json",
    ".html": "text/html",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
    ".mp3": "audio/mpeg",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
  };
  let disconnected = false;
  const server = createServer(async (req, res) => {
    if (disconnected) { req.socket.destroy(); return; }
    try {
      const name = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const file = path.resolve(
        root,
        "." + (name === "/" ? "/index.html" : name),
      );
      if (!file.startsWith(root + path.sep)) throw Error();
      const data = await fs.readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: "http://127.0.0.1:" + server.address().port,
    setDisconnected: value => { disconnected = value; },
    close: () => server.close(),
  };
}
