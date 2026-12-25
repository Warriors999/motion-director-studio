let picked = null,
  directorStamp = "",
  packing = false,
  offsetNodes = [],
  dragging = false;
const handles = {
  smooth: [0.42, 0, 0.58, 1],
  out: [0.16, 1, 0.3, 1],
  linear: [0, 0, 1, 1],
  back: [0.3, 1.45, 0.6, 1],
};
const limits = {
  x: ["X 偏移", -1500, 1500],
  y: ["Y 偏移", -2500, 2500],
  zoom: ["缩放 %", 1, 400],
  angle: ["旋转 °", -720, 720],
  alpha: ["不透明 %", 0, 100],
};
const clampD = (v, l, h) => Math.min(h, Math.max(l, v));
function layerIds() {
  return rows().map((_, i) => String(i));
}
function ident(k) {
  return rows()[k].id;
}
function titleFor(k) {
  return rows()[k].name;
}
function boxFor(k) {
  return rows()[k].rect;
}
const visibleKeys = layerIds;
function framesFor(k) {
  return cfg.keysByLayer?.[ident(k)] || [];
}
function validKeys(v) {
  return Object.values(v.keysByLayer || {}).every(
    (a) =>
      Array.isArray(a) &&
      a.every(
        (f, i) =>
          Number.isInteger(f.ms) &&
          f.ms >= 0 &&
          f.ms <= 4000 &&
          (!i || a[i - 1].ms < f.ms) &&
          Object.entries(limits).every(
            ([k, [, l, h]]) => Number.isFinite(f[k]) && f[k] >= l && f[k] <= h,
          ) &&
          Array.isArray(f.bez) &&
          f.bez.length === 4 &&
          f.bez.every(
            (x, j) =>
              Number.isFinite(x) &&
              (j % 2 ? x >= -0.5 && x <= 1.5 : x >= 0 && x <= 1),
          ),
      ),
  );
}
function sampleKeys(a, ms) {
  if (!a.length)
    return { x: 0, y: 0, zoom: 100, alpha: 100, angle: 0, bez: handles.smooth };
  let j = a.findIndex((f) => f.ms >= ms);
  if (j <= 0) return a[j === 0 ? 0 : a.length - 1];
  const l = a[j - 1],
    r = a[j],
    u = anime.easing("cubicBezier(" + l.bez.join(",") + ")")(
      (ms - l.ms) / (r.ms - l.ms),
    ),
    o = { bez: l.bez };
  for (const k in limits)
    o[k] = clampD(l[k] + (r[k] - l[k]) * u, ...limits[k].slice(1));
  return o;
}
function clearOffsets() {
  for (const [n, m, o] of offsetNodes) {
    n.style.transform = m;
    n.style.opacity = o;
  }
  offsetNodes = [];
}
function applyOffsets() {
  if (!cfg.keysByLayer) return;
  for (let k of layerIds()) {
    const a = framesFor(k),
      n = nodes[k];
    if (!a.length || !n) continue;
    const f = sampleKeys(a, t),
      s = n.style;
    offsetNodes.push([n, s.transform, s.opacity]);
    const [ox, oy] = getComputedStyle(n)
      .transformOrigin.split(" ")
      .map(parseFloat);
    const dx = parseFloat(s.width) / 2 - ox,
      dy = parseFloat(s.height) / 2 - oy;
    s.transform =
      "translate(" +
      (f.x + dx) +
      "px," +
      (f.y + dy) +
      "px) rotate(" +
      f.angle +
      "deg) scale(" +
      f.zoom / 100 +
      ") translate(" +
      -dx +
      "px," +
      -dy +
      "px) " +
      (s.transform === "none" ? "" : s.transform);
    s.opacity = ((s.opacity === "" ? 1 : Number(s.opacity)) * f.alpha) / 100;
  }
}
function chooseLayer(k) {
  picked = k;
  directorStamp = "";
  updateDirector();
  $("right").scrollTop = 0;
}
function pickAsset(k) {
  select(+k);
}
function currentFrame() {
  return framesFor(picked).find((f) => f.ms === Math.round(t));
}
function refreshKeys() {
  directorStamp = "";
  sync();
  list();
  draw();
}
function adjustRail() {
  const r = document.querySelector("#timeline .vis-panel.vis-center");
  if (r && r.clientWidth) {
    const x = r.getBoundingClientRect();
    $("keyRail").style.left = x.left + 1 + "px";
    $("keyRail").style.right =
      Math.max(1, document.body.offsetWidth - x.right) + "px";
  }
}
function putKey() {
  if (currentFrame()) return;
  mark();
  const a = ((cfg.keysByLayer ??= {})[ident(picked)] ??= []);
  a.push({ ...structuredClone(sampleKeys(a, t)), ms: Math.round(t) });
  a.sort((x, y) => x.ms - y.ms);
  seek(Math.round(t));
  refreshKeys();
}
function plot(f) {
  let [x, y, u, v] = f.bez,
    [a, b, c, d] = [20 + 220 * x, 90 - 56 * y, 20 + 220 * u, 90 - 56 * v];
  $("curvePlot").innerHTML =
    '<path d="M20 34H240V90H20Z M130 34V90 M20 62H240" fill="none" stroke="#353b47" stroke-dasharray="3 3"/><path d="M20 90L' +
    a +
    " " +
    b +
    " M240 34L" +
    c +
    " " +
    d +
    '" stroke="#9aa7bb"/><path d="M20 90C' +
    [a, b, c, d, 240, 34].join(" ") +
    '" fill="none" stroke="#bdf473" stroke-width="2.5"/><circle data-p="0" cx="' +
    a +
    '" cy="' +
    b +
    '" r="6" fill="#bdf473"/><circle data-p="2" cx="' +
    c +
    '" cy="' +
    d +
    '" r="6" fill="#a9dbff"/>';
  $("bezNums").textContent = "cubic-bezier(" + f.bez.join(", ") + ")";
  $("curveMode").value =
    Object.keys(handles).find((k) => String(handles[k]) === String(f.bez)) ||
    "custom";
}
function updateDirector() {
  const ids = visibleKeys();
  if (!ids.includes(picked)) picked = String(active);
  const n = nodes[picked];
  if (!n) return;
  const a = framesFor(picked),
    f = currentFrame(),
    s = [page, front, picked, f?.ms, a.length].join("/");
  const outline = $("selectionBox");
  outline.hidden = !document.body.classList.contains("picking") || n.hidden;
  if (!outline.hidden) {
    const r = n.getBoundingClientRect(),
      q = phone.getBoundingClientRect();
    Object.assign(outline.style, {
      left: r.left - q.left + "px",
      top: r.top - q.top + "px",
      width: r.width + "px",
      height: r.height + "px",
    });
  }
  if (dragging) return;
  if (s !== directorStamp) {
    const changed =
      s.split("/").slice(0, 3).join("/") !==
      directorStamp.split("/").slice(0, 3).join("/");
    directorStamp = s;
    if (changed) {
      const menu = $("pickLayer");
      menu.replaceChildren();
      for (const k of ids) menu.add(new Option(titleFor(k), k));
      menu.value = picked;
      $("layerSize").textContent = boxFor(picked)
        .slice(2)
        .map(Math.round)
        .join(" × ");
      $("lengthMs").value = durationFor(picked);
    }
    const rail = $("keyRail");
    rail.replaceChildren();
    el(rail, "div").id = "needle";
    for (const key of a) {
      const b = el(rail, "button", "diamond" + (key === f ? " chosen" : ""));
      b.style.left = key.ms / 40 + "%";
      b.title = key.ms + " ms";
      b.dataset.ms = key.ms;
    }
    $("kfFields").replaceChildren();
    $("delKey").disabled = !f;
    $("addKey").disabled = !!f;
    $("kfTip").textContent = f
      ? "第 " + (a.indexOf(f) + 1) + " / " + a.length + " 帧"
      : a.length
        ? "已添加 " + a.length + " 帧"
        : "在下方时间轴添加";
    $("curveBox").hidden = !f || f === a.at(-1);
    if (f) {
      for (const [k, [label, min, max]] of Object.entries({
        ms: ["时间 ms", 0, 4000],
        ...limits,
      })) {
        let l = el($("kfFields"), "label");
        l.textContent = label;
        let inp = el(l, "input");
        Object.assign(inp, {
          type: "number",
          min,
          max,
          value: +f[k].toFixed(2),
          id: "key-" + k,
        });
        inp.onchange = () => {
          let val = clampD(+inp.value, min, max);
          if (k === "ms") {
            val = Math.round(val);
            if (a.some((o) => o !== f && o.ms === val)) {
              inp.value = f.ms;
              return msg("该时刻已有关键帧");
            }
          }
          mark();
          f[k] = val;
          a.sort((x, y) => x.ms - y.ms);
          seek(f.ms);
          refreshKeys();
        };
      }
      if (!$("curveBox").hidden) plot(f);
    }
    $("gifInfo").textContent = motionName(picked);
  }
  $("needle").style.left = t / 40 + "%";
}
function installDirector() {
  $("pickLayer").onchange = (e) => pickAsset(e.target.value);
  $("pickMode").onclick = () => {
    const on = document.body.classList.toggle("picking");
    $("pickMode").classList.toggle("active", on);
    $("pickMode").textContent = on ? "✓ 点选中" : "⌖ 点选素材";
    updateDirector();
  };
  const picking = () =>
    document.body.classList.contains("picking") &&
    !document.body.classList.contains("show");
  phone.addEventListener(
    "click",
    (e) => {
      if (!picking()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const hits = visibleKeys()
        .reverse()
        .filter((k) => {
          const n = nodes[k],
            r = n.getBoundingClientRect(),
            x = (e.clientX - r.left) / r.width,
            y = (e.clientY - r.top) / r.height;
          if (
            x < 0 ||
            x >= 1 ||
            y < 0 ||
            y >= 1 ||
            n.hidden ||
            +getComputedStyle(n).opacity < 0.01
          )
            return false;
          const im = n.querySelector("img");
          if (!im || !im.naturalWidth || n.querySelector("canvas")) return true;
          const c = document.createElement("canvas");
          c.width = c.height = 1;
          const ctx = c.getContext("2d");
          ctx.drawImage(
            im,
            Math.floor(x * im.naturalWidth),
            Math.floor(y * im.naturalHeight),
            1,
            1,
            0,
            0,
            1,
            1,
          );
          return ctx.getImageData(0, 0, 1, 1).data[3] > 10;
        });
      if (hits.length)
        pickAsset(
          hits[e.altKey ? (hits.indexOf(picked) + 1) % hits.length : 0],
        );
    },
    true,
  );
  phone.addEventListener(
    "pointerup",
    (e) => {
      if (picking()) e.stopImmediatePropagation();
    },
    true,
  );
  $("addKey").onclick = () => {
    stop();
    putKey();
  };
  $("delKey").onclick = () => {
    const a = framesFor(picked),
      f = currentFrame();
    if (f) {
      mark();
      a.splice(a.indexOf(f), 1);
      refreshKeys();
    }
  };
  for (const [id, dir] of [
    ["prevKey", -1],
    ["nextKey", 1],
  ])
    $(id).onclick = () => {
      let a = framesFor(picked).slice();
      if (dir < 0) a.reverse();
      seek(a.find((f) => dir * (f.ms - t) > 0)?.ms ?? (dir < 0 ? 0 : 4000));
    };
  const rail = $("keyRail");
  function railTime(e) {
    let b = rail.getBoundingClientRect();
    return clampD(
      Math.round((400 * (e.clientX - b.left)) / b.width) * 10,
      0,
      4000,
    );
  }
  rail.ondblclick = (e) => {
    if (!e.target.dataset.ms) {
      seek(railTime(e));
      putKey();
    }
  };
  rail.onpointerdown = (e) => {
    if (e.target.dataset.ms == null) {
      seek(railTime(e));
      return;
    }
    seek(+e.target.dataset.ms);
    const f = currentFrame(),
      a = framesFor(picked),
      j = a.indexOf(f);
    if (!f) return;
    dragging = true;
    rail.setPointerCapture(e.pointerId);
    let changed = false;
    rail.onpointermove = (ev) => {
      if (!changed) {
        mark();
        changed = true;
      }
      f.ms = clampD(
        railTime(ev),
        (a[j - 1]?.ms ?? -1) + 1,
        (a[j + 1]?.ms ?? 4001) - 1,
      );
      rail.querySelectorAll(".diamond")[j].style.left = f.ms / 40 + "%";
      seek(f.ms);
    };
    rail.onlostpointercapture = () => {
      rail.onpointermove = null;
      dragging = false;
      refreshKeys();
    };
  };
  $("curveMode").onchange = (e) => {
    const f = currentFrame();
    if (f && handles[e.target.value]) {
      mark();
      f.bez = handles[e.target.value].slice();
      plot(f);
      draw();
    }
  };
  const svg = $("curvePlot");
  svg.onpointerdown = (e) => {
    if (!e.target.dataset.p) return;
    const f = currentFrame(),
      j = +e.target.dataset.p;
    if (!f) return;
    mark();
    svg.setPointerCapture(e.pointerId);
    svg.onpointermove = (ev) => {
      const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
        svg.getScreenCTM().inverse(),
      );
      f.bez[j] = +clampD((p.x - 20) / 220, 0, 1).toFixed(2);
      f.bez[j + 1] = +clampD((90 - p.y) / 56, -0.5, 1.5).toFixed(2);
      plot(f);
    };
    svg.onlostpointercapture = () => {
      svg.onpointermove = null;
      draw();
    };
  };
  $("gifOut").onclick = exportLayer;
  $("specOut").onclick = showSpec;
}
const gifTimings = new Map();
function imported(k) {
  const data = cfg.images[ident(k)] || source.images[rows()[k].image];
  if (!data?.startsWith("data:image/gif;")) return null;
  if (gifTimings.has(data)) return gifTimings.get(data);
  const bytes = Uint8Array.from(atob(data.split(",")[1]), (c) =>
    c.charCodeAt(0),
  );
  let pos = 13 + (bytes[10] & 128 ? 6 << (bytes[10] & 7) : 0),
    delay = 100,
    period = 0;
  const ends = [];
  const skip = () => {
    while (pos < bytes.length && bytes[pos]) pos += bytes[pos] + 1;
    pos++;
  };
  while (pos < bytes.length) {
    const tag = bytes[pos++];
    if (tag === 33) {
      if (bytes[pos++] === 249)
        delay = Math.max(
          20,
          10 * (bytes[pos + 2] + 256 * bytes[pos + 3]) || 100,
        );
      skip();
    } else if (tag === 44) {
      const flags = bytes[pos + 8];
      pos += 9 + (flags & 128 ? 6 << (flags & 7) : 0) + 1;
      skip();
      ends.push((period += delay));
      delay = 100;
    } else break;
  }
  const result = { bytes, ends, period: ends.length > 1 ? period : 0 };
  if (gifTimings.size >= 5) gifTimings.clear();
  gifTimings.set(data, result);
  return result;
}
function assetInfo(k) {
  return {
    pg: page,
    n: nodes[k],
    preset: tracks[k],
    speed: 1,
    a: framesFor(k),
    period: 0,
  };
}
function motionName(k) {
  const { a, preset: v } = assetInfo(k);
  return a.length
    ? "自定关键帧"
    : imported(k)?.period
      ? "导入动图"
      : types[v.type];
}
function durationFor(k) {
  const { a, preset: v, period, speed } = assetInfo(k);
  return Math.min(
    12000,
    Math.round(
      Math.max(
        imported(k)?.period || 0,
        a.at(-1)?.ms || 0,
        v && v.type !== "still" ? v.s + v.d : 0,
        speed ? period / speed : 0,
      ) || 1000,
    ),
  );
}
function fileStem(k) {
  return (
    String(assetInfo(k).pg).padStart(2, "0") +
    "-" +
    titleFor(k)
      .replace(/[^\p{L}\p{N}_-]+/gu, "-")
      .slice(0, 36)
  );
}
function optionsFor(k) {
  const { period, speed, preset: v, a } = assetInfo(k),
    ms = clampD(+$("lengthMs").value || durationFor(k), 100, 12000),
    fps = +$("fps").value || 20;

  const ext = imported(k);
  const passthrough = !!(
    ext &&
    (!ext.period || ext.period === ms) &&
    !a.length &&
    !period &&
    (!v || v.type === "still") &&
    !+$("fps").value &&
    +$("resolution").value === 1 &&
    !$("matte").value &&
    !+$("repeatGif").value
  );
  const count = passthrough
    ? ext.ends.length
    : !ext?.period &&
        !a.length &&
        (!v || v.type === "still") &&
        (!period || !speed)
      ? 1
      : Math.max(2, Math.round((ms * fps) / 1000));
  return {
    ms,
    fps,
    count,
    passthrough,
    ratio: +$("resolution").value,
    matte: $("matte").value,
    repeat: +$("repeatGif").value,
  };
}
function planFor(k) {
  const { n, preset: v, a, speed } = assetInfo(k),
    opt = optionsFor(k),
    img = n.querySelector("img");
  const w = parseFloat(n.style.width),
    h = parseFloat(n.style.height),
    x = parseFloat(n.style.left),
    y = parseFloat(n.style.top);
  let rect = [0, 0, w, h],
    sourceEl = img;
  if (img && img.style.objectFit === "contain" && img.naturalWidth) {
    const z = Math.min(w / img.naturalWidth, h / img.naturalHeight),
      iw = img.naturalWidth * z,
      ih = img.naturalHeight * z;
    rect = [
      (w - iw) / 2,
      img.style.objectPosition === "bottom" ? h - ih : (h - ih) / 2,
      iw,
      ih,
    ];
  }
  let l = Infinity,
    r = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  const frames = [];
  for (let i = 0; i < opt.count; i++) {
    const ms = (i * opt.ms) / opt.count,
      at = i === opt.count - 1 && !periodic(k) ? opt.ms : ms;
    let m = new DOMMatrix();
    const f = sampleKeys(a, at);
    let alpha = f.alpha / 100;
    m.translateSelf(w / 2 + f.x, h / 2 + f.y)
      .rotateSelf(f.angle)
      .scaleSelf(f.zoom / 100);
    const [ox, oy] = getComputedStyle(n)
      .transformOrigin.split(" ")
      .map(parseFloat);
    m.translateSelf(ox - w / 2, oy - h / 2);
    let count = null;
    if (v && v.type !== "still") {
      const p = clampD((at - v.s) / v.d, 0, 1),
        q = anime.easing(v.e, v.d)(p),
        delta = v.a * (1 - q),
        wave = Math.sin((Math.PI * 2 * Math.max(0, at - v.s)) / v.d);
      if (v.type === "rise") m.translateSelf(0, delta);
      if (v.type === "slide") m.translateSelf(delta, 0);
      if (v.type === "pop") m.scaleSelf(1 - delta / 100);
      if (v.type === "pulse") m.scaleSelf(1 + (wave * v.a) / 100);
      if (v.type === "float") m.translateSelf(0, wave * v.a);
      if (v.type === "count") count = clampD(q, 0, 1);
      else
        alpha *=
          v.type === "pulse" || v.type === "float" ? Math.min(1, p * 6) : p;
    }
    m.translateSelf(-ox, -oy);
    const [rx, ry, rw, rh] = rect;
    for (const ax of [rx, rx + rw])
      for (const ay of [ry, ry + rh]) {
        const pt = m.transformPoint({ x: ax, y: ay });
        l = Math.min(l, pt.x);
        r = Math.max(r, pt.x);
        top = Math.min(top, pt.y);
        bottom = Math.max(bottom, pt.y);
      }
    frames.push({ ms, m, alpha, count });
  }

  const pad = 0;
  l = Math.floor(l + 0.0001) - pad;
  top = Math.floor(top + 0.0001) - pad;
  r = Math.ceil(r - 0.0001) + pad;
  bottom = Math.ceil(bottom - 0.0001) + pad;
  return {
    x,
    y,
    w,
    h,
    rect,
    sourceEl,
    frames,
    opt,
    l,
    top,
    width: r - l,
    height: bottom - top,
  };
}
function periodic(k) {
  const q = assetInfo(k);
  return !!(
    imported(k)?.period ||
    q.period ||
    ["float", "pulse"].includes(q.preset?.type)
  );
}
function specFor(k, plan) {
  const { pg, a, speed, anim, period, preset, n } = assetInfo(k);
  const { x, y, w, h, opt, l, top, width, height } = plan;
  return {
    画板: pg,
    画板名称: namesOfPages[pg - 1],
    设计尺寸: [750, 1624],
    图层: titleFor(k),
    图层ID: ident(k),
    位置基准: "左上角，单位 px",
    图层范围XYWH: [x, y, w, h],
    导出放置XYWH: [x + l, y + top, width, height],
    输出尺寸: opt.passthrough
      ? [n.firstElementChild.naturalWidth, n.firstElementChild.naturalHeight]
      : [
          Math.max(1, Math.round(width * opt.ratio)),
          Math.max(1, Math.round(height * opt.ratio)),
        ],
    动效: motionName(k),
    触发: "页面进入",
    导出时长ms: opt.ms,
    帧数: opt.count,
    循环: opt.repeat === 0,
    底色: opt.matte || "透明",
    播放帧率: opt.count === 1 ? null : opt.fps,
    帧间隔ms: opt.passthrough
      ? imported(k).ends.map((e, i, a) => e - (a[i - 1] || 0))
      : Math.round(opt.ms / opt.count),
    素材文件: fileStem(k) + ".gif",
    图层循环ms: speed ? Math.round(period / speed) : 0,
    场景速度: speed,
    关键帧锚点: [w / 2, h / 2],
    场景变换锚点: getComputedStyle(n).transformOrigin,
    预设: preset,
    关键帧: a,
    字段说明:
      "ms 毫秒，x/y 相对原位像素，zoom/alpha 百分比，angle 角度，bez 为到下一帧的 cubic-bezier。预设 s/d/a/e 为开始毫秒、时长毫秒、幅度、缓动。",
    说明: "独立素材不包含跨页过渡、其他图层与背景附加装饰。",
  };
}
function showSpec() {
  const k = picked,
    d = $("directorModal"),
    obj = specFor(k, planFor(k)),
    txt = JSON.stringify(obj, null, 2);
  d.replaceChildren();
  el(d, "h2").textContent = "开发标注 · " + titleFor(k);
  el(d, "pre").textContent = txt;
  let bar = el(d, "div", "duo");
  btn(bar, "下载 JSON", () =>
    download(fileStem(k) + ".json", txt, "application/json"),
  ).className = "accent";
  btn(bar, "关闭", () => d.close());
  d.showModal();
}
function drawWords(ctx, n, w, h, k, amount) {
  const st = getComputedStyle(n);
  ctx.fillStyle = st.color;
  ctx.font = st.fontWeight + " " + st.fontSize + " " + st.fontFamily;
  ctx.textBaseline = "middle";
  const leading = parseFloat(st.lineHeight) || parseFloat(st.fontSize) * 1.2;
  let text = n.textContent;
  if (amount != null) {
    let row = rows()[k];
    text = (cfg.words[row.id] ?? row.text).replace(/\d+(?:\.\d+)?/, (m) =>
      amount >= 1 ? m : (+m * amount).toFixed((m.split(".")[1] || "").length),
    );
  }
  let y = leading / 2;
  ctx.textAlign = st.textAlign;
  const x =
    st.textAlign === "center" ? w / 2 : st.textAlign === "right" ? w : 0;
  for (const line of text.split("\n")) {
    let word = "";
    for (const c of line) {
      if (word && ctx.measureText(word + c).width > w) {
        ctx.fillText(word, x, y);
        y += leading;
        word = "";
      }
      word += c;
    }
    ctx.fillText(word, x, y);
    y += leading;
  }
}
async function exportLayer() {
  if (packing) return;
  const k = picked,
    { n, speed } = assetInfo(k),
    d = $("directorModal");
  let cancelled = false,
    decoder,
    decoded,
    decodedIndex = -1;
  stop();
  packing = true;
  d.replaceChildren();
  el(d, "h2").textContent = "导出 · " + titleFor(k);
  let status = el(d, "small"),
    progress = el(d, "progress");
  progress.value = 0;
  btn(d, "取消", () => (cancelled = true));
  d.oncancel = (e) => {
    e.preventDefault();
    cancelled = true;
  };
  d.showModal();
  try {
    await Promise.all([...n.querySelectorAll("img")].map((im) => im.decode()));
    const plan = planFor(k),
      { opt, l, top, frames, rect, sourceEl, w, h } = plan;
    const ext = imported(k);
    if (opt.passthrough) {
      download(fileStem(k) + ".gif", ext.bytes, "image/gif");
      msg("已导出原始 GIF");
      return;
    }
    if (ext?.period) {
      if (!window.ImageDecoder) throw Error("请在 Chrome 中导出经过编辑的动图");
      decoder = new ImageDecoder({ type: "image/gif", data: ext.bytes });
      await decoder.tracks.ready;
    }
    const [width, height] = specFor(k, plan).输出尺寸;
    if (width * height > 4200000 || width * height * opt.count > 160000000)
      throw Error("请改用半尺寸或降低帧率");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true }),
      gif = gifKit.GIFEncoder();
    let palette,
      seen = false;
    for (let i = 0; i < frames.length; i++) {
      if (cancelled) return;
      const { m, ms, alpha, count } = frames[i];
      let im = sourceEl;
      if (decoder) {
        const idx = ext.ends.findIndex((end) => end > ms % ext.period);
        if (idx !== decodedIndex) {
          decoded?.image.close();
          decoded = await decoder.decode({ frameIndex: idx });
          decodedIndex = idx;
        }
        im = decoded.image;
      }
      ctx.clearRect(0, 0, width, height);
      if (opt.matte) {
        ctx.fillStyle = opt.matte;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.save();
      ctx.scale(width / plan.width, height / plan.height);
      ctx.translate(-l, -top);
      ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      ctx.globalAlpha = alpha;
      if (im) ctx.drawImage(im, ...rect);
      else drawWords(ctx, n, w, h, k, count);
      ctx.restore();
      const pixels = ctx.getImageData(0, 0, width, height).data;
      if (!palette || decoder || opt.matte || alpha < 0.99)
        palette = gifKit.quantize(pixels, 255, { format: "rgb444" });
      const clearPalette = alpha < 0.99;
      const indices = gifKit.applyPalette(pixels, palette, "rgb444");
      for (let j = 0; j < indices.length; j++) {
        if (pixels[j * 4 + 3] < 128) indices[j] = 0;
        else {
          indices[j]++;
          seen = true;
        }
      }
      const delay =
        10 *
        (Math.round(((i + 1) * opt.ms) / frames.length / 10) -
          Math.round((i * opt.ms) / frames.length / 10));
      gif.writeFrame(indices, width, height, {
        palette: [[0, 0, 0], ...palette],
        transparent: !opt.matte,
        transparentIndex: 0,
        dispose: 2,
        delay,
        repeat: opt.repeat,
      });
      if (clearPalette) palette = null;
      status.textContent =
        width +
        " × " +
        height +
        " px　·　" +
        (i + 1) +
        " / " +
        frames.length +
        " 帧";
      progress.value = (i + 1) / frames.length;
      if (i % 3 === 0 || width * height > 200000)
        await new Promise((res) => setTimeout(res, 0));
    }
    if (cancelled) return;
    if (!seen) throw Error("当前时段完全透明，请延长时长或选择实色底");
    gif.finish();
    download(fileStem(k) + ".gif", gif.bytes(), "image/gif");
    msg("GIF 已生成 · " + width + " × " + height + " px");
  } catch (e) {
    console.error(e);
    msg("未能导出 · " + e.message);
  } finally {
    decoded?.image.close();
    decoder?.close();
    d.oncancel = null;
    d.close();
    packing = false;
    draw();
  }
}
if (edit) installDirector();
