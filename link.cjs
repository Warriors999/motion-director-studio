// Read only animation parameters. Never serve files from the linked project.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const root = path.resolve(
  process.env.VIBE_MOTION_DIR || path.join(__dirname, "..", "vibe motion"),
);
function read(name) {
  const file = path.join(root, name),
    s = fs.lstatSync(file);
  if (!s.isFile() || s.size > 1048576) throw Error("Invalid source");
  return fs.readFileSync(file, "utf8");
}
function rules() {
  const version = read("VERSION").trim(),
    md = read("PROMPTS.md");
  const curves = [];
  for (const line of md.split("\n")) {
    const match = line.match(
      /^\|\s*([^|]{1,40}?)\s*\|\s*\(([\d.,\s-]+)\)\s*\|/,
    );
    if (!match) continue;
    const bez = match[2].split(",").map(Number);
    if (bez.length === 4) curves.push({ name: match[1], bez });
  }
  const gap = Number(
    md.match(/P05[^\n]*?start\s*\+\s*i\s*×\s*(\d+)\s*帧/)?.[1],
  );
  if (
    !curves.length ||
    !Number.isInteger(gap) ||
    gap < 0 ||
    gap > 15 ||
    !/^\d+\.\d+\.\d+([+-][\w.-]+)?$/.test(version)
  )
    throw Error("Unknown format");
  const out = { version, gap: Math.round((gap * 1000) / 30), curves };
  try {
    const data = JSON.parse(read("motion-director.json"));
    if (data.schema !== 1 || !Array.isArray(data.presets))
      throw Error("Unsupported schema");
    out.presets = data.presets.map(({ name, frames }) => ({
      name,
      frames: frames.map(({ at, x, y, angle, zoom, alpha, bez }) => ({
        at,
        x,
        y,
        angle,
        zoom,
        alpha,
        bez,
      })),
    }));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  return out;
}
const port = Number(process.env.PORT || 4178);
http
  .createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.headers.host !== "127.0.0.1:" + port || req.method !== "GET") {
      res.writeHead(403).end();
      return;
    }
    try {
      if (req.url === "/") {
        const html = fs.readFileSync(path.join(__dirname, "dist/index.html"));
        res
          .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
          .end(html);
        return;
      }
      if (req.url === "/motion-rules") {
        const body = JSON.stringify(rules());
        res.writeHead(200, { "Content-Type": "application/json" }).end(body);
        return;
      }
      res.writeHead(404).end();
    } catch {
      res.writeHead(503).end();
    }
  })
  .listen(port, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + port + "/";
    console.log(url);
    if (process.argv.includes("--open") && process.platform === "darwin")
      require("node:child_process").spawn("open", [url]);
  });
