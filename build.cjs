const fs = require("node:fs"),
  read = (f) => fs.readFileSync(f, "utf8"),
  dep = (f) => read("node_modules/" + f).split("//# sourceMappingURL")[0];
const vis = "vis-timeline/";
const script = (s) =>
  "<script>" + s.replaceAll("</script", "<\\/script") + "\n</script>";
const libs =
  script(
    "const gifKit=(()=>{const exports={};\n" +
      dep("gifenc/dist/gifenc.js") +
      "\nreturn exports})()",
  ) +
  script(dep("animejs/lib/anime.min.js")) +
  script(dep(vis + "standalone/umd/vis-timeline-graph2d.min.js"));
const app = read("app.js").replace(
  "/*STUDIO_MODULES*/",
  () =>
    read("project.js") + "\n" + read("director.js") + "\n" + read("arrange.js"),
);
let html = read("shell.html");
for (const [marker, value] of Object.entries({
  "<!--DIRECTOR-->": read("director.html"),
  "/*VIS*/": dep(vis + "styles/vis-timeline-graph2d.min.css"),
  "/*CSS*/": read("style.css") + "\n" + read("director.css"),
  "<!--DATA-->": "null",
  "<!--LICENSE-->": JSON.stringify(
    read("LICENSE") + "\n" + read("THIRD_PARTY.txt"),
  ).replaceAll("<", "\\u003c"),
  "<!--LIB-->": libs,
  "<!--APP-->": script(app),
})) {
  if (!html.includes(marker)) throw Error(marker);
  html = html.replace(marker, () => value);
}
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/index.html", html);
