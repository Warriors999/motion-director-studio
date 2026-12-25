const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const root = fs.mkdtempSync(
  path.join(require("node:os").tmpdir(), "md-rules-"),
);
function write(name, s) {
  fs.writeFileSync(path.join(root, name), s);
}
write("VERSION", "1.0.0");
write("PROMPTS.md", "P05 start + i × 3 帧\n| Start | (0.36,0,0.66,-0.56) |");
const server = require("node:child_process").spawn(
  process.execPath,
  ["link.cjs"],
  { env: { ...process.env, VIBE_MOTION_DIR: root, PORT: "43178" } },
);
(async () => {
  let b;
  try {
    await Promise.race([
      require("node:events").once(server.stdout, "data"),
      require("node:events")
        .once(server, "exit")
        .then(() => {
          throw Error("Server failed");
        }),
    ]);
    b = await chromium.launch(process.env.CHROME ? { channel: "chrome" } : {});
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e));
    p.setDefaultTimeout(14000);
    await p.goto("http://127.0.0.1:43178/");
    const waitFor = (s) =>
      p.waitForFunction(
        (s) => document.querySelector("#linkState").textContent.includes(s),
        s,
      );
    await waitFor("1.0.0");
    const state = () => p.evaluate(() => structuredClone(cfg));
    const before = await state();
    await p.click("#arrange");
    await p.selectOption("#recipe", "3");
    assert.equal(await p.evaluate(() => framesFor("1")[0].bez[3]), -0.56);
    assert.equal(await p.evaluate(() => framesFor("0").length), 0);
    await p.keyboard.press("Escape");
    assert.deepEqual(await state(), before);
    write(
      "motion-director.json",
      JSON.stringify({
        schema: 1,
        presets: [
          {
            name: "Arc",
            frames: [
              { at: 0, x: 20 },
              { at: 1, x: 0 },
            ],
          },
        ],
      }),
    );
    write("VERSION", "1.1.0");
    await waitFor("1.1.0");
    await p.click("#arrange");
    await p.selectOption("#recipe", "4");
    assert.equal(await p.evaluate(() => framesFor("1")[0].x), 16);
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#sendMotion"),
    ]);
    const file = await download.path();
    assert(!fs.readFileSync(file, "utf8").includes("data:image"));
    await p.click("#commitMotion");
    const applied = await state();
    await p.click("#undo");
    assert.deepEqual(await state(), before);
    await p.click("#redo");
    assert.deepEqual(await state(), applied);
    write("motion-director.json", '{"schema":42}');
    await p.waitForTimeout(200);
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await waitFor("沿用 1.1.0");
    assert.deepEqual(await state(), applied);
    await p.click("#arrange");
    assert.equal(await p.locator("#targets input:checked").count(), 0);
    await p.setInputFiles("#motionFile", file);
    await p.waitForFunction(
      () => document.querySelector("#recipe").value === "external",
    );
    await p.click("#commitMotion");
    assert.deepEqual(await state(), applied);
    assert.deepEqual(errors, []);
    console.log("Link, refresh, fallback, preview, history and JSON passed");
  } finally {
    server.kill();
    if (b) await b.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
})();
