"use strict";
const $ = (s) => document.getElementById(s),
  edit = document.documentElement.dataset.mode === "edit";
const raw = edit ? document.documentElement.outerHTML : "";
let source = JSON.parse($("source").textContent) || demo();
const colors = ["#a9db78", "#ffc379", "#75cced", "#bba9ff"];
const defaults = { version: 1, images: {}, motion: {}, words: {} };
const ease = {
  easeInOutSine: "柔和进出",
  easeOutQuad: "减速",
  easeOutBack: "回弹",
  linear: "线性",
  easeInOutCubic: "先慢后快再慢",
};
let cfg = JSON.parse($("initial").textContent) || structuredClone(defaults),
  active = 0,
  t = 0,
  playing = false,
  historyList = [],
  future = [],
  timeline,
  items,
  stamp = 0,
  notice,
  autoTimer;
document.body.className = edit ? "edit" : "show";
function msg(v) {
  $("toast").textContent = v;
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").textContent = ""), 2400);
}
function snapshot() {
  return { cfg: structuredClone(cfg), source, page, active, t, picked };
}
function mark() {
  historyList.push(snapshot());
  if (historyList.length > 25) historyList.shift();
  future = [];
  $("dirty").textContent = "有未保存修改";
  buttons();
}
function buttons() {
  $("undo").disabled = !historyList.length;
  $("redo").disabled = !future.length;
}
function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  ({ cfg, source, page, active, t, picked } = from.pop());
  $("dirty").textContent = "有未保存修改";
  rebuild(picked);
}
function el(parent, tag, cl = "") {
  let e = document.createElement(tag);
  e.className = cl;
  parent.append(e);
  return e;
}
let nodes = {},
  front = false;
function scene() {
  directorStamp = "";
  basicScene();
}
function fit() {
  const c = $("canvas"),
    pad = document.body.classList.contains("show") ? 0 : 40;
  const scale = Math.min(
    (c.clientHeight - pad) / 1624,
    (c.clientWidth - pad) / 750,
  );
  $("phone").style.width = 750 * scale + "px";
  $("phone").style.height = 1624 * scale + "px";
  $("stage").style.transform = "scale(" + scale + ")";
}
window.onresize = fit;
let curves = [];
function calc() {
  curves = tracks.map((v) => anime.easing(v.e, v.d));
}
function progress(i) {
  let v = tracks[i];
  return Math.min(1, Math.max(0, (t - v.s) / v.d));
}
function draw() {
  clearOffsets();
  basicDraw();
  applyOffsets();
  if (edit && !packing) updateDirector();
  if (edit && !packing) {
    $("clock").textContent = (t / 1000).toFixed(2) + " s";
    if (timeline) timeline.setCustomTime(new Date(t), "cursor");
  }
}
function end() {
  return Math.max(
    ...tracks.map((v) => v.s + v.d),
    ...layerIds().map((k) => framesFor(k).at(-1)?.ms || 0),
  );
}
function stop() {
  rest = performance.now();
  playing = false;
  clearTimeout(autoTimer);
  $("play").textContent = "▶ 播放";
}
function seek(v) {
  stop();
  t = Math.max(0, Math.min(4000, v));
  draw();
}
function play(restart = false) {
  clearTimeout(autoTimer);
  if (restart || t >= end()) t = 0;
  playing = true;
  stamp = performance.now();
  $("play").textContent = "Ⅱ 暂停";
}
function loop(now) {
  if (packing) {
    requestAnimationFrame(loop);
    return;
  }
  if (playing) {
    t = Math.min(
      end(),
      t + Math.max(0, now - stamp) * (edit ? +$("speed").value : 1),
    );
    stamp = now;
    draw();
    if (t >= end()) stop();
  } else if (document.body.classList.contains("show")) draw();
  requestAnimationFrame(loop);
}
function enter() {
  document.body.classList.add("show");
  fit();
  play(true);
}
function exit() {
  if (!edit) return;
  stop();
  document.body.classList.remove("show");
  fit();
  timeline.redraw();
  draw();
}
let page = 1,
  tracks = [],
  names = [],
  base = 0,
  namesOfPages = [];
const types = {
  rise: "上移淡入",
  pop: "弹性缩放",
  fade: "淡入",
  slide: "横向进入",
  float: "漂浮循环",
  pulse: "呼吸循环",
  still: "静止",
};
function rows() {
  return source.pages[page];
}
function setup() {
  let order = 0;
  tracks = rows().map((r, i) => {
    const fixed = !i && r.kind !== "text";
    const type = fixed ? "still" : r.kind === "text" ? "rise" : "pop";
    return (cfg.motion[r.id] ??= {
      s: fixed ? 0 : Math.min(1700, 100 + order++ * 85),
      d: 560,
      a: fixed ? 0 : type === "pop" ? 12 : 32,
      e: type === "pop" ? "easeOutBack" : "easeOutQuad",
      type,
    });
  });
  names = rows().map((r) => r.name.replace(/\s+/g, " ").slice(0, 16));
}
function go(n, run = false) {
  stop();
  page = Math.max(1, Math.min(n, source.pages.length - 1));
  active = rows().length > 1 ? 1 : 0;
  setup();
  t = run ? 0 : end();
  rebuild();
  if (run) {
    play(true);
    $("stage").animate(
      [
        { opacity: 0.48, translate: "0 4%" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 320, easing: "ease-out" },
    );
  }
}
function basicScene() {
  const st = $("stage");
  st.replaceChildren();
  nodes = {};
  st.style.cursor = "pointer";
  rows().forEach((r, i) => {
    const n = (nodes[i] = el(st, "div")),
      [x, y, w, h] = r.rect;
    Object.assign(n.style, {
      left: x + "px",
      top: y + "px",
      width: w + "px",
      height: h + "px",
    });
    if (r.style) {
      const q = r.style,
        [left, top, w, h] = q.box;
      n.className = "text";
      n.textContent = cfg.words[r.id] ?? r.text;
      Object.assign(n.style, {
        left: left + "px",
        top: top + "px",
        width: w + 2 + "px",
        height: h + "px",
        fontSize: q.size + "px",
        lineHeight: q.line + "px",
        color: q.color,
        fontWeight: q.weight,
        textAlign: ["left", "right", "center"][q.align] || "left",
        overflowWrap: "anywhere",
      });
    } else el(n, "img").src = cfg.images[r.id] || source.images[r.image];
  });
  fit();
  draw();
}
function basicDraw() {
  front = false;
  tracks.forEach((v, i) => {
    let n = nodes[i],
      p = curves[i](progress(i)),
      d = v.a * (1 - p),
      style = "",
      opacity = progress(i);
    let clock = t;
    if (!playing && document.body.classList.contains("show") && t >= end())
      clock += performance.now() - rest;
    let wave = Math.sin((2 * Math.PI * Math.max(0, clock - v.s)) / v.d);
    switch (v.type) {
      case "count": {
        const r = rows()[i],
          word = cfg.words[r.id] ?? r.text;
        n.textContent = word.replace(/\d+(?:\.\d+)?/, (m) =>
          progress(i) >= 1
            ? m
            : (+m * Math.min(1, Math.max(0, p))).toFixed(
                (m.split(".")[1] || "").length,
              ),
        );
        opacity = 1;
        break;
      }
      case "still":
        opacity = 1;
        break;
      case "rise":
        style = "translateY(" + d + "px)";
        break;
      case "slide":
        style = "translateX(" + d + "px)";
        break;
      case "pop":
        style = "scale(" + (1 - d / 100) + ")";
        break;
      case "float":
        style = "translateY(" + wave * v.a + "px)";
        opacity = Math.min(1, opacity * 6);
        break;
      case "pulse":
        style = "scale(" + (1 + (wave * v.a) / 100) + ")";
        opacity = Math.min(1, opacity * 6);
        break;
    }
    n.style.transform = style;
    n.style.opacity = opacity;
  });
}
let rest = 0,
  startY;
const phone = $("phone");
phone.onpointerdown = (e) => {
  startY = e.clientY;
  swiped = false;
};
phone.onpointerup = (e) => {
  if (!document.body.classList.contains("show")) return;
  const dy = startY - e.clientY;
  go(dy < -35 ? page - 1 : page + 1, true);
};
function btn(parent, label, fn) {
  let b = el(parent, "button");
  b.textContent = label;
  b.onclick = fn;
  return b;
}
function field(title, obj, k, min, max, step = 1) {
  let l = el($("props"), "label");
  l.textContent = title;
  let n = el(l, "input"),
    r = el($("props"), "input");
  n.type = "number";
  r.type = "range";
  for (let x of [n, r]) {
    Object.assign(x, { min, max, step, value: obj[k] });
    x.onfocus = () => (x.dataset.started = "");
    x.oninput = () => {
      if (!x.dataset.started) {
        mark();
        x.dataset.started = "1";
      }
      if (x.value === "") return;
      obj[k] = Math.max(min, Math.min(max, Math.round(+x.value / step) * step));
      if (x === r) n.value = +obj[k].toFixed(2);
      else r.value = obj[k];
      if (k === "s") obj.d = Math.min(obj.d, 4000 - obj.s);
      sync();
      seek(Math.min(4000, tracks[active].s + tracks[active].d * 0.6));
    };
    x.onchange = () => {
      x.dataset.started = "";
      props();
      list();
    };
  }
}
function choice(dict, key, title) {
  let l = el($("props"), "label");
  l.textContent = title;
  let s = el($("props"), "select");
  Object.entries(dict).forEach(([v, n]) => s.add(new Option(n, v)));
  s.value = tracks[active][key];
  s.onchange = () => {
    mark();
    tracks[active][key] = s.value;
    calc();
    props();
    sync();
    list();
    scene();
    play(true);
  };
}
function props() {
  const v = tracks[active];
  $("props").replaceChildren();
  $("num").textContent = String(active + 1).padStart(2, "0");
  $("name").textContent = names[active];
  choice(
    rows()[active].style ? { ...types, count: "首个数字递增" } : types,
    "type",
    "动画预设",
  );
  if (v.type !== "still") {
    field("开始 · 毫秒", v, "s", 0, 3900, 10);
    field("时长 · 毫秒", v, "d", 100, 4000 - v.s, 10);
    if (!["fade", "count"].includes(v.type))
      field(
        /pop|pulse/.test(v.type) ? "缩放幅度 · %" : "位移 · px",
        v,
        "a",
        0,
        /pop|pulse/.test(v.type) ? 90 : 300,
      );
    if (!["pulse", "float"].includes(v.type)) choice(ease, "e", "缓动曲线");
  }

  const panel = $("assets");
  panel.replaceChildren();
  geometry(panel);
  function replace(k, title) {
    btn(panel, title, () =>
      pick("image/png,image/jpeg,image/webp,image/gif", async (f) => {
        if (f.size > 15000000) throw Error("请选择 15 MB 内的图片");
        const url = await new Promise((ok, no) => {
          let r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = no;
          r.readAsDataURL(f);
        });
        let im = new Image();
        im.src = url;
        await im.decode();
        mark();
        cfg.images[k] = url;
        rebuild();
      }),
    );
    if (cfg.images[k])
      btn(panel, "恢复", () => {
        mark();
        delete cfg.images[k];
        rebuild();
      });
  }
  {
    const r = rows()[active];
    if (r.style) {
      const input = el(panel, "textarea");
      input.rows = 3;
      input.value = cfg.words[r.id] ?? r.text;
      input.onchange = () => {
        mark();
        cfg.words[r.id] = input.value;
        scene();
        seek(end());
      };
      btn(panel, "还原文字", () => {
        mark();
        delete cfg.words[r.id];
        if (v.type === "count") v.type = "rise";
        rebuild();
      });
      el(panel, "p").textContent =
        "改字后采用首段字样近似排版，请核对换行和数字宽度。";
      return;
    }
    replace(r.id, "替换当前图层");
  }
  el(panel, "p").textContent =
    "替换时沿用原图层边界，建议使用相同比例的透明素材。";
}
function list() {
  $("list").replaceChildren();
  names.forEach((v, i) => {
    let b = btn($("list"), "", () => select(i));
    b.className = "row" + (i === active ? " active" : "");
    el(b, "span").style.background = colors[i % 4];
    el(b, "strong").textContent = v;
    el(b, "small").textContent = trackTitle(i);
  });
}
function select(i) {
  if (edit) chooseLayer(String(i));
  active = i;
  list();
  props();
  if (i < base || i >= base + 4) makeTimeline();
  else timeline.setSelection([i]);
}
function trackTitle(i) {
  const row = rows()[i],
    a = framesFor(String(i));
  if (a.length) return a.length + " 帧";
  if (tracks[i].type !== "still") return tracks[i].d + " ms";
  return "静止";
}
function item(i) {
  let v = tracks[i];
  return {
    id: i,
    group: i,
    start: new Date(v.s),
    end: new Date(v.s + v.d),
    content: trackTitle(i),
    style: "background:" + colors[i % 4],
  };
}
function sync() {
  if (items) items.update(item(active));
}
function makeTimeline() {
  if (timeline) {
    timeline.destroy();
    timeline = null;
  }
  base = Math.min(Math.floor(active / 4) * 4, Math.max(0, tracks.length - 4));
  const group = names.slice(base, base + 4).map((v, j) => ({
    id: j + base,
    content: v.slice(0, 10).replace(/[<>&]/g, " "),
  }));
  items = new vis.DataSet(group.map((g) => item(g.id)));
  timeline = new vis.Timeline($("timeline"), items, group, {
    rtl: false,
    min: new Date(0),
    max: new Date(4000),
    start: new Date(0),
    end: new Date(4000),
    showCurrentTime: false,
    orientation: "top",
    zoomable: false,
    itemsAlwaysDraggable: { item: true },
    moveable: false,
    stack: false,
    groupOrder: "id",
    showMajorLabels: false,
    timeAxis: { scale: "millisecond", step: 500 },
    format: { minorLabels: (date) => (date.valueOf() / 1000).toFixed(1) + "s" },
    margin: { item: 10, axis: 5 },
    editable: {
      updateTime: true,
      updateGroup: false,
      remove: false,
      add: false,
    },
    snap: (d) => new Date(Math.round(+d / 10) * 10),
    onMove: (it, done) => {
      let s = Math.max(0, +it.start),
        d = Math.min(4000, +it.end) - s;
      if (d < 100) return done(null);
      const old = tracks[it.id],
        keys = framesFor(String(it.id));
      // A generated clip has no extra preset. Keep its keyframes attached when dragged.
      if (
        old.type === "still" &&
        keys.length >= 2 &&
        keys[0].ms === old.s &&
        keys.at(-1).ms === old.s + old.d
      ) {
        const times = keys.map((key) =>
          Math.round(s + ((key.ms - old.s) * d) / old.d),
        );
        if (times.some((ms, i) => i && times[i - 1] >= ms)) return done(null);
        mark();
        keys.forEach((key, i) => (key.ms = times[i]));
        directorStamp = "";
      } else mark();
      Object.assign(tracks[it.id], { s, d });
      done(item(it.id));
      select(it.id);
      seek(s + d * 0.55);
    },
  });
  timeline.addCustomTime(new Date(t), "cursor");
  timeline.setCustomTimeTitle("拖动预览", "cursor");
  timeline.setSelection([active]);
  timeline.on("changed", adjustRail);
  requestAnimationFrame(adjustRail);
  timeline.on("select", (e) => {
    if (e.items.length) select(e.items[0]);
  });
  timeline.on("click", (e) => {
    if (e.time && e.item == null) seek(+e.time);
  });
  timeline.on("timechange", (e) => seek(+e.time));
}
function rebuild(retain = null) {
  picked = retain;
  stop();
  setup();
  calc();
  if (edit) {
    namesOfPages = source.pages.slice(1).map((_, i) => "画板 " + (i + 1));
    $("total").textContent = namesOfPages.length;
    $("pages").replaceChildren(
      ...namesOfPages.map((v, i) => new Option(v, i + 1)),
    );
    $("pages").value = page;
    buttons();
    list();
    props();
    makeTimeline();
  }
  scene();
}
function download(name, content, type) {
  let link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function pick(accept, fn) {
  let f = $("file");
  f.value = "";
  f.multiple = false;
  f.accept = accept;
  f.onchange = async () => {
    if (!f.files.length) return;
    try {
      await fn(f.files[0]);
    } catch (e) {
      msg("读取失败 · " + e.message);
    }
  };
  f.click();
}
function validImage(v) {
  return (
    typeof v === "string" &&
    /^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(v)
  );
}
function validTrack(v) {
  return (
    v &&
    [v.s, v.d, v.a].every(Number.isFinite) &&
    v.s >= 0 &&
    v.d >= 100 &&
    v.s + v.d <= 4000 &&
    v.a >= 0 &&
    v.a <= 300 &&
    Object.hasOwn(ease, v.e)
  );
}
function save() {
  download(
    "Motion Director-动画方案.json",
    JSON.stringify({ cfg, source, page, t, active, picked }),
    "application/json",
  );
  $("dirty").textContent = "方案已导出";
}
function load() {
  pick(".json", async (f) => {
    let {
      cfg: v,
      source: data,
      page: n,
      t: time,
      active: index,
      picked: selection,
    } = JSON.parse(await f.text());
    validate(data, v, n, index, time);
    mark();
    source = data;
    cfg = v;
    page = n;
    active = index;
    t = time;
    rebuild(selection);
    msg("动画方案已载入");
  });
}
function publish() {
  let doc = new DOMParser().parseFromString(raw, "text/html");
  doc.documentElement.dataset.mode = "show";
  for (let [id, obj] of [
    ["source", source],
    ["initial", cfg],
  ])
    doc.getElementById(id).textContent = JSON.stringify(obj).replace(
      /</g,
      "\\u003c",
    );
  doc.querySelector("title").textContent = "Motion Director · 交互预演";
  download(
    "Motion Director-交互预演.html",
    "<!doctype html>" + doc.documentElement.outerHTML,
    "text/html",
  );
}
if (edit) {
  $("pages").onchange = (e) => go(+e.target.value);
  $("refresh").onclick = refresh;
  $("saveConfig").onclick = save;
  $("load").onclick = load;
  $("publish").onclick = publish;
  $("undo").onclick = () => restore(historyList, future);
  $("redo").onclick = () => restore(future, historyList);
  $("play").onclick = () => (playing ? stop() : play());
  $("reset").onclick = () => seek(0);
  $("full").onclick = enter;
  $("exit").onclick = exit;
}
window.onkeydown = (e) => {
  if (
    packing ||
    $("directorModal").open ||
    $("orchestrator").open ||
    /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
  )
    return;
  if (e.key === "Escape") exit();
  if (e.code === "Space") {
    e.preventDefault();
    playing ? stop() : play();
  }
  if (e.key === "ArrowRight") go(page + 1, true);
  if (e.key === "ArrowLeft") go(page - 1, true);
};
/*STUDIO_MODULES*/
go(1, !edit);
requestAnimationFrame(loop);
