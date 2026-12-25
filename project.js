function textLayer(text, y = 700, size = 68) {
  const rect = [25, y, 700, Math.ceil(size * 1.6)];
  return {
    id: crypto.randomUUID(),
    kind: "text",
    text,
    name: text.slice(0, 18),
    rect,
    style: {
      box: rect,
      size,
      line: Math.ceil(size * 1.5),
      weight: 700,
      color: "#ffffff",
      align: 2,
    },
  };
}
function blank() {
  return { images: {}, pages: [null, [textLayer("新文本")]] };
}
function demo() {
  const c = document.createElement("canvas");
  c.width = 750;
  c.height = 1624;
  const ctx = c.getContext("2d"),
    g = ctx.createLinearGradient(0, 0, 750, 1624);
  g.addColorStop(0, "#171434");
  g.addColorStop(1, "#5144ad");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 750, 1624);
  const bg = c.toDataURL();
  c.width = c.height = 440;
  for (let i = 0; i < 12; i++) {
    ctx.translate(220, 220);
    ctx.rotate(Math.PI / 6);
    ctx.translate(-220, -220);
    ctx.fillStyle = "hsl(" + (160 + i * 8) + " 92% 75%)";
    ctx.beginPath();
    ctx.roundRect(201, 15, 38, 126, 19);
    ctx.fill();
  }
  return {
    images: { bg, ring: c.toDataURL() },
    pages: [
      null,
      [
        { id: "bg", name: "渐变背景", image: "bg", rect: [0, 0, 750, 1624] },
        { id: "ring", name: "光环", image: "ring", rect: [155, 370, 440, 440] },
        textLayer("Motion Director", 900, 76),
        textLayer("选择光环，试试旋转关键帧", 1060, 36),
      ],
    ],
  };
}
function validate(data, v, n, i, time) {
  const ids = new Set(),
    ok =
      Array.isArray(data.pages) &&
      data.pages.length > 1 &&
      data.pages[0] === null &&
      data.pages.slice(1).every(
        (page) =>
          Array.isArray(page) &&
          page.length &&
          page.every((r) => {
            if (
              !r ||
              typeof r.id !== "string" ||
              !/^[-a-z0-9]+$/i.test(r.id) ||
              r.id in Object.prototype ||
              ids.has(r.id)
            )
              return false;
            ids.add(r.id);
            return (
              typeof r.name === "string" &&
              Array.isArray(r.rect) &&
              r.rect.length === 4 &&
              r.rect.every(Number.isFinite) &&
              r.rect[2] > 0 &&
              r.rect[3] > 0 &&
              (r.style
                ? typeof r.text === "string" &&
                  Array.isArray(r.style.box) &&
                  r.style.box.length === 4 &&
                  r.style.box.every(Number.isFinite)
                : validImage(data.images[r.image]))
            );
          }),
      );
  if (
    !ok ||
    !Object.values(data.images).every(validImage) ||
    !Number.isInteger(n) ||
    n < 1 ||
    !data.pages[n]?.[i] ||
    !Number.isInteger(i) ||
    !Number.isFinite(time) ||
    v.version !== 1 ||
    !validKeys(v) ||
    !Object.values(v.images).every(validImage) ||
    !Object.values(v.words).every((x) => typeof x === "string") ||
    !Object.values(v.motion).every(
      (x) =>
        validTrack(x) && (Object.hasOwn(types, x.type) || x.type === "count"),
    )
  )
    throw Error("方案格式错误");
}
function geometry(panel) {
  const r = rows()[active];
  for (const [i, title] of ["X", "Y", "宽", "高"].entries()) {
    const l = el(panel, "label");
    l.textContent = title;
    const input = el(l, "input");
    input.type = "number";
    input.value = r.rect[i];
    input.onchange = () => {
      mark();
      source = structuredClone(source);
      const row = rows()[active];
      row.rect[i] = Math.max(
        i < 2 ? -4096 : 1,
        Math.min(4096, Number(input.value)),
      );
      if (row.style) row.style.box = row.rect;
      rebuild();
    };
  }
  btn(panel, "删除图层", () => {
    mark();
    source = structuredClone(source);
    rows().splice(active, 1);
    delete source.images[r.image];
    for (const map of [cfg.motion, cfg.words, cfg.images, cfg.keysByLayer])
      if (map) delete map[r.id];
    if (!rows().length) {
      source.pages.splice(page, 1);
      if (source.pages.length === 1) source = blank();
    }
    go(Math.min(page, source.pages.length - 1));
  });
}
function refresh() {
  const f = $("file");
  f.value = "";
  f.multiple = true;
  f.accept = "image/png,image/jpeg,image/webp,image/gif";
  f.onchange = async () => {
    try {
      const images = {},
        layers = [];
      for (const file of [...f.files].sort((a, b) =>
        a.name.localeCompare(b.name, "en", { numeric: true }),
      )) {
        if (file.size > 15000000) throw Error("单张图片请控制在 15 MB 内");
        const url = await new Promise((ok, no) => {
          const reader = new FileReader();
          reader.onload = () => ok(reader.result);
          reader.onerror = no;
          reader.readAsDataURL(file);
        });
        if (!validImage(url)) throw Error("图片格式不支持");
        const im = new Image();
        im.src = url;
        await im.decode();
        const id = crypto.randomUUID(),
          scale = Math.min(1, 750 / im.naturalWidth, 1624 / im.naturalHeight),
          w = Math.round(im.naturalWidth * scale) || 1,
          h = Math.round(im.naturalHeight * scale) || 1;
        images[id] = url;
        layers.push({
          name: file.name,
          id,
          image: id,
          rect: [Math.round((750 - w) / 2), Math.round((1624 - h) / 2), w, h],
        });
      }
      if (!layers.length) return;
      mark();
      source = structuredClone(source);
      Object.assign(source.images, images);
      rows().push(...layers);
      active = rows().length - 1;
      rebuild();
      seek(end());
    } catch (e) {
      msg(e.message);
    }
  };
  f.click();
}
if (edit) {
  $("clear").onclick = () => {
    if (!confirm("新建项目？请先保存当前方案。")) return;
    mark();
    source = blank();
    cfg = structuredClone(defaults);
    go(1);
  };
  $("newPage").onclick = () => {
    mark();
    source = structuredClone(source);
    source.pages.push(blank().pages[1]);
    go(source.pages.length - 1);
  };
  $("newText").onclick = () => {
    mark();
    source = structuredClone(source);
    rows().push(textLayer("新文本"));
    active = rows().length - 1;
    rebuild();
    seek(end());
  };
}
