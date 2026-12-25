const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch(
    process.env.CHROME ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await p.goto(pathToFileURL(path.resolve("dist/index.html")).href);
    async function download(sel) {
      const [d] = await Promise.all([p.waitForEvent("download"), p.click(sel)]);
      return await d.path();
    }
    await p.click("#reset");
    await p.click("#addKey");
    await p.evaluate(() => seek(1000));
    await p.click("#addKey");
    await p.fill("#key-angle", "180");
    await p.press("#key-angle", "Tab");
    await p.click("#prevKey");
    await p.selectOption("#curveMode", "out");
    await p.click("#specOut");
    assert.match(await p.innerText("pre"), /180/);
    await p.keyboard.press("Escape");
    const gif = await download("#gifOut");
    assert.equal(fs.readFileSync(gif).toString("ascii", 0, 3), "GIF");
    const saved = await download("#saveConfig");
    await p.click("#newPage");
    assert.equal(await p.locator("#pages option").count(), 2);
    async function upload(sel, file) {
      const [c] = await Promise.all([
        p.waitForEvent("filechooser"),
        p.click(sel),
      ]);
      await c.setFiles(file);
    }
    await upload("#refresh", {
      name: "sample.gif",
      mimeType: "image/gif",
      buffer: fs.readFileSync(gif),
    });
    await p.waitForFunction(() => rows().length === 2);
    await upload("#load", saved);
    await p.waitForFunction(
      () => source.pages.length === 2 && framesFor("1").length === 2,
    );
    const h5 = await download("#publish");
    fs.copyFileSync(h5, "dist/preview.html");
    await p.goto(pathToFileURL(path.resolve("dist/preview.html")).href);
    await p.waitForSelector(".show #stage img");
    assert.equal(await p.locator("#stage>div").count(), 4);
    assert.deepEqual(errors, []);
    console.log("OK");
  } finally {
    await b.close();
  }
})();
