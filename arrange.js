// A draft is isolated from undo history and the saved project until Apply.
if (edit) {
  const modal = $("orchestrator"),
    menu = $("recipe"),
    sliders = ["power", "spanMs", "spread"];
  let rules = { gap: 100, curves: [], presets: [] },
    original,
    oldTime,
    inputs,
    external = null,
    busy = false;
  const linked =
    location.hostname === "127.0.0.1" && location.protocol === "http:";
  const frame = (ms, values = {}) => ({
    ms,
    x: 0,
    y: 0,
    zoom: 100,
    alpha: 100,
    angle: 0,
    bez: [...handles.out],
    ...values,
  });
  function check(data) {
    if (
      !/^\d+\.\d+\.\d+([+-][\w.-]+)?$/.test(data.version) ||
      !Number.isInteger(data.gap) ||
      data.gap < 0 ||
      data.gap > 500 ||
      !Array.isArray(data.curves) ||
      !data.curves.length
    )
      throw Error();
    const presets = data.presets ?? [];
    if (!Array.isArray(presets) || presets.length + data.curves.length > 100)
      throw Error();
    for (const p of [...data.curves, ...presets])
      if (typeof p.name !== "string" || !p.name.trim() || p.name.length > 40)
        throw Error();
    for (const c of data.curves)
      if (!validKeys({ keysByLayer: { check: [frame(0, { bez: c.bez })] } }))
        throw Error();
    for (const p of presets) {
      if (
        !Array.isArray(p.frames) ||
        p.frames.length < 2 ||
        p.frames.length > 60 ||
        p.frames[0].at !== 0 ||
        p.frames.at(-1).at !== 1
      )
        throw Error();
      const a = p.frames.map((f, i) => {
        if (!Number.isFinite(f.at) || (i && f.at - p.frames[i - 1].at < 0.01))
          throw Error();
        return frame(Math.round(f.at * 1000), f);
      });
      if (!validKeys({ keysByLayer: { check: a } })) throw Error();
    }
    return { ...data, presets };
  }
  function status(note) {
    $("linkState").textContent = note;
    if (!modal.open) $("syncState").textContent = note;
  }
  async function syncRules() {
    if (!linked || busy || modal.open) return;
    busy = true;
    try {
      const res = await fetch("/motion-rules", {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) throw Error();
      const next = check(await res.json());
      if (modal.open) return;
      rules = next;
      try {
        localStorage.setItem("motion-rules-v1", JSON.stringify(next));
      } catch {}
      status("Vibe Motion " + rules.version + " · 已连接");
    } catch {
      status(
        rules.version
          ? "沿用 " + rules.version + " · 请检查连接或格式"
          : "内置规则 · 未能同步",
      );
    } finally {
      busy = false;
    }
  }
  if (linked) {
    try {
      rules = check(JSON.parse(localStorage.getItem("motion-rules-v1")));
    } catch {}
    $("arrange").disabled = true;
    syncRules().finally(() => ($("arrange").disabled = false));
    setInterval(syncRules, 10000);
    window.addEventListener("focus", syncRules);
  }
  function compose() {
    if (external) return external;
    const selected = inputs.flatMap((input, i) => (input.checked ? [i] : []));
    const [power, d, g] = sliders.map((k) => +$(k).value),
      amount = power / 100;
    const gap = Math.min(
      g,
      Math.floor((4000 - d) / Math.max(1, selected.length - 1)),
    );
    $("powerLabel").value = power + "%";
    $("timeLabel").value = d + " ms";
    $("gapLabel").value = gap + " ms";
    const index = menu.selectedIndex,
      curve = rules.curves[index - 3],
      preset = rules.presets[index - 3 - rules.curves.length];
    const out = {};
    selected.forEach((i, j) => {
      const r = rows()[i],
        text = !!r.style,
        s = j * gap;
      const f = (at, values) => frame(s + Math.round(at * d), values);
      const easeIn =
        rules.curves.find((c) => c.name.includes("刹停"))?.bez || handles.out;
      let a;
      if (preset)
        a = preset.frames.map(({ at, ...values }) => {
          const key = f(at, values);
          for (const k of ["x", "y", "angle", "zoom"]) {
            const origin = k === "zoom" ? 100 : 0;
            key[k] = clampD(
              origin + (key[k] - origin) * amount,
              ...limits[k].slice(1),
            );
          }
          return key;
        });
      else if (index === 1 && !text)
        a = [
          f(0, { zoom: 100 - 18 * amount, alpha: 0, bez: easeIn }),
          f(0.68, { zoom: 100 + 4 * amount, bez: handles.smooth }),
          f(1),
        ];
      else if (index === 2 && !text)
        a = [
          f(0, {
            x: -65 * amount,
            y: 18 * amount,
            angle: -5 * amount,
            alpha: 0,
            bez: easeIn,
          }),
          f(0.75, { x: 5 * amount, angle: amount, bez: handles.smooth }),
          f(1),
        ];
      else
        a = [
          f(0, {
            y: (text ? 18 : 36) * amount,
            alpha: 0,
            bez: curve?.bez || easeIn,
          }),
          f(1),
        ];
      out[r.id] = a;
    });
    return out;
  }
  function update(playNow = false) {
    const keys = compose(),
      ids = Object.keys(keys);
    const warnings = ids.filter(
      (id) => original.keysByLayer?.[id]?.length,
    ).length;
    $("summary").textContent = ids.length
      ? ids.length +
        " 层 · " +
        Math.max(...Object.values(keys).map((a) => a.at(-1).ms)) +
        " ms · " +
        (warnings ? "将覆盖 " + warnings + " 层已有关键帧" : "应用后可单步撤销")
      : "请勾选要编排的图层";
    for (const k of ["commitMotion", "audition", "sendMotion"])
      $(k).disabled = !ids.length;
    cfg = {
      ...original,
      motion: { ...original.motion },
      keysByLayer: { ...original.keysByLayer, ...structuredClone(keys) },
    };
    for (const id of ids) {
      const a = keys[id];
      cfg.motion[id] = {
        s: a[0].ms,
        d: a.at(-1).ms - a[0].ms,
        type: "still",
        a: 0,
        e: "linear",
      };
    }
    rebuild(String(active));
    if (playNow && ids.length) play(true);
    else seek(end());
  }
  function resetExternal() {
    external = null;
    for (const k of sliders) $(k).disabled = false;
    inputs.forEach((input) => (input.disabled = false));
    if (menu.value === "external") menu.selectedIndex = 0;
    menu.querySelector('[value="external"]')?.remove();
  }
  $("arrange").onclick = () => {
    stop();
    original = cfg;
    oldTime = t;
    external = null;
    $("syncState").textContent = $("linkState").textContent;
    menu.replaceChildren(
      ...[
        "轻柔上移",
        "弹性落位",
        "侧滑回正",
        ...rules.curves.map((c) => "曲线 · " + c.name),
        ...rules.presets.map((p) => "联动 · " + p.name),
      ].map((v, i) => new Option(v, i)),
    );
    $("spread").value = rules.gap;
    $("targets").replaceChildren();
    inputs = rows().map((r, i) => {
      const l = el($("targets"), "label"),
        input = el(l, "input");
      input.type = "checkbox";
      const note = framesFor(String(i)).length
        ? "已有关键帧"
        : imported(String(i))?.period
          ? "动图"
          : r.style
            ? "文字"
            : !i || /背景|background|^bg\b/i.test(r.name)
              ? "背景"
              : tracks[i].type === "still"
                ? "静止"
                : "图片";
      input.checked =
        ["图片", "文字"].includes(note) && tracks[i].type !== "still";
      el(l, "span").textContent = r.name;
      el(l, "small").textContent = note;
      input.onchange = () => update();
      return input;
    });
    resetExternal();
    modal.showModal();
    update();
  };
  menu.onchange = () => {
    resetExternal();
    update(true);
  };
  sliders.forEach((k) => {
    $(k).oninput = () => update();
    $(k).onchange = () => update(true);
  });
  $("only").onclick = () => {
    resetExternal();
    inputs.forEach((n, i) => (n.checked = i === active));
    update(true);
  };
  $("audition").onclick = () => update(true);
  function finish(apply) {
    stop();
    const draft = cfg;
    cfg = original;
    t = oldTime;
    if (apply) {
      mark();
      cfg = draft;
    }
    modal.close();
    rebuild(String(active));
    if (apply) play(true);
    original = null;
    external = null;
    syncRules();
  }
  modal.oncancel = (e) => {
    e.preventDefault();
    finish(false);
  };
  $("discard").onclick = () => finish(false);
  $("commitMotion").onclick = () => finish(true);
  $("sendMotion").onclick = () =>
    download(
      "motion-" + page + ".json",
      JSON.stringify({ schema: 1, keysByLayer: compose() }, null, 2),
      "application/json",
    );
  $("readMotion").onclick = () => {
    $("motionFile").value = "";
    $("motionFile").click();
  };
  $("motionFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const current = inputs;
    try {
      if (file.size > 1000000) throw Error();
      const v = JSON.parse(await file.text()),
        keys = v.keysByLayer;
      if (!modal.open || current !== inputs) return;
      if (
        v.schema !== 1 ||
        !keys ||
        !Object.keys(keys).length ||
        !validKeys(v) ||
        !Object.entries(keys).every(
          ([id, a]) =>
            rows().some((r) => r.id === id) &&
            a.length >= 2 &&
            a.at(-1).ms - a[0].ms >= 100,
        )
      )
        throw Error();
      resetExternal();
      external = Object.fromEntries(
        Object.entries(keys).map(([id, frames]) => [
          id,
          frames.map(({ ms, x, y, angle, zoom, alpha, bez }) => ({
            ms,
            x,
            y,
            angle,
            zoom,
            alpha,
            bez,
          })),
        ]),
      );
      menu.add(new Option("导入的参数", "external"));
      menu.value = "external";
      sliders.forEach((k) => ($(k).disabled = true));
      inputs.forEach((input, i) => {
        input.checked = Object.hasOwn(keys, rows()[i].id);
        input.disabled = true;
      });
      update(true);
    } catch {
      $("summary").textContent = "参数无效或图层 ID 不匹配，未导入";
    }
  };
}
