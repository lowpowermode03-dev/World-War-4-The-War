import { createServer } from "node:http";
import { createReadStream, stat } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".wgsl": "text/plain", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json" };
createServer((req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400).end(); return; }
  const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
  if (!file.startsWith(resolve(root) + sep)) { res.writeHead(403).end(); return; }
  stat(file, (err, info) => {
    if (err || !info.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Content-Length": info.size });
    if (req.method === "HEAD") res.end(); else createReadStream(file).pipe(res);
  });
}).listen(Number(process.env.PORT || 8000), process.env.HOST || "127.0.0.1", () => {
  console.log(`WORLD WAR 4 listening on http://${process.env.HOST || "127.0.0.1"}:${process.env.PORT || 8000}`);
});
