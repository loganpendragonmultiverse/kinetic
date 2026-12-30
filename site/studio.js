"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    canvas = $("canvas"),
    ctx = canvas.getContext("2d"),
    K = window.Kinetic;
  if (!ctx) {
    $("exportStatus").textContent =
      "Canvas 2D is unavailable in this browser. Open Kinetic in a browser with Canvas 2D support to generate and export motion.";
    $("status").textContent = "UNAVAILABLE";
    for (const e of document.querySelectorAll(
      "main button,main input,main select",
    ))
      e.disabled = true;
    return;
  }
  const fields = [
    "seed",
    "count",
    "gravity",
    "energy",
    "complexity",
    "palette",
    "variant",
    "trails",
    "stats",
    "caption",
    "effect",
    "sound",
    "duration",
    "format",
    "quality",
  ];
  const isCheck = (field) => field === "trails" || field === "stats";
  const supportsStats = (id) =>
    !!K.extra[id] ||
    [
      "gate",
      "split",
      "stars",
      "peel",
      "phase",
      "ring",
      "bounce",
      "merge",
      "race",
      "orbit",
      "spiral",
      "pinball",
      "billiards",
    ].includes(id);
  const aspectLabels = {
    "9:16": "9:16 / VERTICAL",
    1: "1:1 / SQUARE",
    "16:9": "16:9 / WIDE",
    "4:5": "4:5 / PORTRAIT",
  };
  for (const palette of K.palettes)
    $("palette").add(new Option(palette, palette));
  const T = Math.PI * 2;
  let sound;
  function note(k, mode) {
    return (
      [262, 330, 392, 494, 587, 784][Math.abs(k | 0) % 6] *
      (mode === 2 ? 0.5 : 1)
    );
  }
  function wave(k, mode) {
    let samples = new Float32Array(14400),
      f = note(k, mode);
    for (let j = 0; j < samples.length; j++) {
      let t = j / 48000;
      samples[j] =
        0.18 *
        Math.min(1, j / 80) *
        Math.exp(-17 * t) *
        (Math.sin(T * f * t) + 0.28 * Math.sin(T * 2 * f * t));
    }
    return samples;
  }
  let heard = -20;
  function tone(k) {
    let m = $("sound").selectedIndex;
    if (!sound || !m || !running || busy || sound.currentTime - heard < 0.069)
      return;
    heard = sound.currentTime;
    const b = sound.createBuffer(1, 14400, 48000);
    b.copyToChannel(wave(k, m), 0);
    let src = sound.createBufferSource();
    src.buffer = b;
    src.connect(sound.destination);
    src.start();
  }

  function speaker() {
    if (+$("sound").value && window.AudioContext) {
      sound ??= new AudioContext();
      sound.resume();
    }
  }
  function beat(s, hit) {
    let b = Math.floor(s.t * 2);
    if (s.beat !== b) {
      s.beat = b;
      if (+$("sound").value === 2 || !K.groups.physics.includes(s.s.family))
        hit([0, 2, 3, 5, 4, 3, 1, 2][b % 8]);
    }
  }
  const familyButtons = new Map();
  let mp4Capability = 0;
  let family = "stars",
    sim,
    running = false,
    busy = false,
    cancelled = false,
    last = 0,
    acc = 0,
    clear = true,
    record = null,
    activeStream = null,
    exportReason = "",
    debounce;
  const urls = new Set();
  let track,
    selectedGate = 0,
    dragRing = false,
    trialToken = 0,
    trialRecipes = [];
  const board = $("trackBoard"),
    pen = board.getContext("2d");
  const turn = 2 * Math.PI;
  for (let i = 0; i < 6; i++)
    $("ringNumber").add(new Option("Gate " + (i + 1), i));
  function angles() {
    const phase = K.rng(settings().seed)() * turn;
    return (
      track ||
      Array.from({ length: 6 }, (_, i) =>
        Math.atan2(Math.sin(phase + i * 1.12), Math.cos(phase + i * 1.12)),
      )
    );
  }
  function redraw() {
    $("tracks").hidden = family !== "gate";
    if (family !== "gate") return;
    pen.clearRect(0, 0, 500, 500);
    const values = angles();
    const degree = Math.round((values[selectedGate] * 180) / Math.PI);
    $("degrees").value = degree + "°";
    $("ringAngle").value = degree;
    const gap = K.startGap(settings());
    values.forEach((a, i) => {
      const radius = 83 + 29 * i;
      pen.strokeStyle = i === selectedGate ? "#d1fa67" : "#75c6f1";
      pen.lineWidth = i === selectedGate ? 9 : 5;
      pen.beginPath();
      pen.arc(250, 250, radius, a + gap, a + turn - gap);
      pen.stroke();
      pen.fillStyle = pen.strokeStyle;
      pen.beginPath();
      pen.arc(
        250 + Math.cos(a) * radius,
        250 + Math.sin(a) * radius,
        7,
        0,
        turn,
      );
      pen.fill();
    });
  }
  function rotateGate(e) {
    const rect = board.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 500) / rect.width - 250;
    const y = ((e.clientY - rect.top) * 500) / rect.height - 250;
    if (e.type === "pointerdown") {
      selectedGate = Math.min(
        5,
        Math.max(0, Math.round((Math.hypot(x, y) - 83) / 29)),
      );
      $("ringNumber").value = selectedGate;
    }
    const a = Math.atan2(y, x),
      step = $("snapGate").checked ? Math.PI / 12 : Math.PI / 180;
    track = angles().slice();
    track[selectedGate] = Math.round(a / step) * step;
    redraw();
  }
  board.onpointerdown = (e) => {
    if (busy) return;
    board.setPointerCapture(e.pointerId);
    dragRing = true;
    rotateGate(e);
  };
  board.onpointermove = (e) => {
    if (dragRing && !busy) rotateGate(e);
  };
  board.onlostpointercapture = () => {
    if (dragRing) {
      dragRing = false;
      reset();
    }
  };
  $("ringNumber").onchange = (e) => {
    selectedGate = Number(e.target.value);
    redraw();
  };
  $("ringAngle").oninput = (e) => {
    track = angles().slice();
    track[selectedGate] = (Number(e.target.value) * Math.PI) / 180;
    redraw();
  };
  $("ringAngle").onchange = () => reset();
  $("clearGates").onclick = () => {
    track = undefined;
    reset();
  };
  $("trials").onclick = async () => {
    const token = ++trialToken,
      base = settings(),
      n = Number($("runs").value);
    const wins = Array(Math.min(base.count, 6)).fill(0);
    let stuck = 0;
    $("trialResult").replaceChildren();
    trialRecipes = [];
    for (let i = 0; i < n; i++) {
      if (token !== trialToken || busy) return;
      const recipe = { ...base, seed: (base.seed + i) >>> 0 };
      const out = K.gateTrial(recipe);
      if (out.winner === null) stuck++;
      else wins[out.winner]++;
      $("trialResult").add(
        new Option(
          recipe.seed +
            " · " +
            (out.winner === null
              ? "timeout"
              : "#" +
                (out.winner + 1) +
                " · " +
                (out.steps / 120).toFixed(2) +
                "s"),
          i,
        ),
      );
      trialRecipes.push(recipe);
      $("odds").textContent =
        i +
        1 -
        stuck +
        "/" +
        (i + 1) +
        " finished · " +
        stuck +
        " stuck. Wins by start: " +
        wins.map((w, l) => "#" + (l + 1) + " " + w).join(", ") +
        ". Spread: " +
        (Math.max(...wins) - Math.min(...wins)) +
        " wins.";
      await new Promise(requestAnimationFrame);
    }
  };
  $("useSeed").onclick = () => {
    const recipe = trialRecipes[$("trialResult").selectedIndex];
    if (recipe && !busy) set(recipe);
  };
  function settings() {
    const s = { family, track };
    for (const f of fields) s[f] = isCheck(f) ? $(f).checked : $(f).value;
    return {
      ...K.normalize(s),
      duration: s.duration,
      format: s.format,
      quality: s.quality,
      sound: s.sound,
    };
  }
  function dimensions(
    base = Number($("quality").value),
    format = $("format").value,
  ) {
    if (format === "4:5") {
      const unit = Math.round(base / 8) * 2;
      return [unit * 4, unit * 5];
    }
    if (format === "16:9") return [Math.round((base * 16) / 9), base];
    if (format === "9:16") return [base, Math.round((base * 16) / 9)];
    return [base, base];
  }
  function resize() {
    [canvas.width, canvas.height] = dimensions(540);
    canvas.style.setProperty("--frame-ratio", canvas.width / canvas.height);
    $("frameLabel").textContent = aspectLabels[$("format").value];
    clear = true;
    paint();
  }
  function refresh() {
    for (const f of ["count", "gravity", "energy", "complexity"])
      $(f + "Value").value = $(f).value;
    if (family === "split")
      $("complexityValue").value = [128, 256, 384, 512][
        Math.min(3, Math.floor(+$("complexity").value / 25))
      ];
    for (const b of $("families").children)
      b.setAttribute("aria-pressed", String(b.dataset.family === family));
    $("title").textContent = K.families[family][0];
    $("description").textContent = K.families[family][1];
    $("category").textContent = K.meta[family][0];
    $("seedBadge").textContent = "SEED / " + settings().seed;
    const unused = K.inactive[family];
    $("category").textContent = {
      challenges: "VIDEO CHALLENGE",
      lab: "EXPERIMENT",
      archive: "CLASSIC",
    }[group(family)];
    $("gravity").min = family === "race" ? 18 : 0;
    $("energy").min = group(family) === "challenges" ? 50 : 20;
    $("energy").parentNode.hidden =
      K.inactive[family].includes("energy") ||
      (group(family) === "challenges" && $("duration").value !== "end");
    $("energy").parentNode.querySelector("label").textContent =
      group(family) === "challenges" ? "Playback speed" : "Energy";
    $("parameterHint").textContent = "";
    $("statsControl").hidden =
      !supportsStats(family) || $("effect").value !== "normal";
    for (const f of fields) $(f).disabled = busy || unused.includes(f);
    $("stats").disabled = busy || !supportsStats(family);
    $("variant").disabled = busy || !K.styles[family];
    $("parameterHint").textContent =
      group(family) === "challenges"
        ? $("duration").value === "end"
          ? "Stops after the outcome."
          : "The run is paced to finish in the selected time."
        : "Choose a length to record this experiment.";
    $("generate").textContent = busy ? "Generating…" : "Generate video";
    $("play").textContent = running
      ? "Pause"
      : sim?.finished
        ? "Replay"
        : "Play";
    $("play").setAttribute("aria-pressed", String(running));
    $("status").textContent = busy
      ? "EXPORTING"
      : running
        ? "PLAYING"
        : sim?.finished
          ? "FINISHED"
          : sim?.t
            ? "PAUSED"
            : "READY";
  }
  function paint() {
    $("time").textContent =
      (sim?.t || 0).toFixed(1) + " / " + (sim?.seconds || 0) + " s";
    if (sim) {
      sim.draw(ctx, canvas.width, canvas.height, clear);
      clear = false;
    }
  }
  function reset() {
    trialToken++;
    redraw();
    clearTimeout(debounce);
    debounce = null;
    running = false;
    sim = new K.Simulation(settings(), tone);
    acc = 0;
    clear = true;
    last = 0;
    refresh();
    paint();
    if (!busy && sim.seconds) {
      const poster = new K.Simulation(settings());
      for (
        let j = 0;
        j <
        Math.min(
          900,
          Math.round(
            poster.seconds *
              120 *
              ({ stars: 0.63, split: 0.79, gate: 0.38, ring: 0.22, peel: 0.3 }[
                family
              ] || 0.2),
          ),
        );
        j++
      )
        poster.step(1 / 120);
      poster.draw(ctx, canvas.width, canvas.height, true);
      clear = true;
    }
  }
  function setupVariant(value = "standard") {
    const style = K.styles[family];
    $("variantControl").hidden = !style;
    $("variant").replaceChildren();
    if (!style) return;
    $("variantLabel").textContent =
      { ring: "Gate rules", merge: "Merge rules", bounce: "Chamber rules" }[
        family
      ] || style.label;
    for (const [id, label] of style.options)
      $("variant").add(new Option(label, id));
    $("variant").value = value;
  }
  function set(s) {
    const extra = {};
    for (const f of ["duration", "format", "quality", "sound"])
      extra[f] = [...$(f).options].some((x) => x.value === String(s[f]))
        ? String(s[f])
        : $(f).value;
    s = { ...K.normalize(s), ...extra };
    track = s.track;
    family = s.family;
    setupVariant(s.variant);
    configure();
    for (const f of fields) {
      if (isCheck(f)) $(f).checked = s[f];
      else $(f).value = s[f];
    }
    $("familyFilter").value = group(family);
    syncDuration();
    filterLibrary();
    $("previewFrame").value = $("format").value;
    resize();
    reset();
    if (+$("sound").value) $("encoder").value = "mp4";
    speaker();
    capabilities();
  }
  function randomSeed() {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  function visibleFamilies() {
    return K.groups[$("familyFilter").value] || Object.keys(K.families);
  }
  function randomize(
    nextFamily = family,
    seed = randomSeed(),
    random = K.rng(seed),
  ) {
    const recipe = { ...settings(), family: nextFamily, seed };
    const choices = {
      count: 8 + Math.floor(random() * 30),
      gravity: 20 + Math.floor(random() * 60),
      energy: 65 + Math.floor(random() * 60),
      complexity: 20 + Math.floor(random() * 65),
      palette: K.palettes[Math.floor(random() * K.palettes.length)],
    };
    for (const [field, value] of Object.entries(choices)) {
      if (!K.inactive[nextFamily].includes(field)) recipe[field] = value;
    }
    const style = K.styles[nextFamily];
    if (style)
      recipe.variant =
        style.options[Math.floor(random() * style.options.length)][0];
    const opt = K.extra[nextFamily];
    if (opt && opt[3])
      recipe.count = opt[4] + Math.floor(random() * (opt[5] - opt[4] + 1));
    if (nextFamily === "ring" || nextFamily === "bounce")
      recipe.count = 1 + Math.floor(random() * 6);
    if (nextFamily === "split") recipe.count = 1 + Math.floor(random() * 4);
    if (nextFamily === "gate") recipe.count = 2 + Math.floor(random() * 5);
    set(recipe);
    if ($("autoRender").checked) $("generate").click();
  }
  function surprise() {
    const seed = randomSeed(),
      random = K.rng(seed);
    const choices = visibleFamilies().filter((id) => id !== family);
    randomize(choices[Math.floor(random() * choices.length)], seed, random);
  }
  let page = 0;
  const order = [...K.groups.challenges, ...K.groups.lab, ...K.groups.archive];
  function group(id) {
    return ["challenges", "lab", "archive"].find((k) =>
      K.groups[k].includes(id),
    );
  }
  function filterLibrary(focus = true) {
    const visible = order.filter((id) => visibleFamilies().includes(id));
    const pages = Math.ceil(visible.length / 8);
    if (focus) page = Math.max(0, Math.floor(visible.indexOf(family) / 8));
    page = (page + pages) % pages;
    const slice = visible.slice(page * 8, page * 8 + 8);
    for (const [id, b] of familyButtons) b.hidden = !slice.includes(id);
    document.querySelector(".pager").hidden = pages === 1;
    $("total").textContent = visible.length;
    for (const b of document.querySelectorAll("[data-group]"))
      b.setAttribute(
        "aria-pressed",
        b.dataset.group === $("familyFilter").value,
      );
    $("page").textContent = page + 1 + " / " + pages;
    $("prev").title = "Previous page";
    $("next").title = "Next page";
    $("discover").hidden =
      $("familyFilter").value !== "challenges" || page !== 0;
    $("prev").disabled = $("next").disabled = pages === 1;
  }
  $("discover").onclick = () => {
    page = 1;
    filterLibrary(false);
  };
  $("prev").onclick = () => {
    page--;
    filterLibrary(false);
  };
  $("next").onclick = () => {
    page++;
    filterLibrary(false);
  };
  function syncDuration() {
    const challenge = group(family) === "challenges";
    for (const o of $("duration").options)
      o.hidden = challenge
        ? !["15", "30", "45", "end"].includes(o.value)
        : o.value === "end";
    if ($("duration").selectedOptions[0]?.hidden)
      $("duration").value = challenge ? "end" : "8";
  }
  function configure() {
    $("gravity").min = family === "race" ? 18 : 0;
    $("energy").min = group(family) === "challenges" ? 50 : 20;
    syncDuration();
    const unused = K.inactive[family];
    for (const f of ["count", "gravity", "complexity", "energy", "trails"])
      $(f).parentNode.hidden = unused.includes(f);
    const opt = K.extra[family];
    $("count").max =
      opt?.[5] ||
      { gate: 6, ring: 6, split: 8, stars: 24, race: 12, bounce: 6, merge: 32 }[
        family
      ] ||
      80;
    $("count").min = opt?.[4] || { gate: 2, race: 2, merge: 6 }[family] || 1;
    document.querySelector("label[for=count]").textContent =
      opt?.[3] ||
      {
        gate: "Racers",
        split: "Starting balls",
        stars: "Drop rate",
        phase: "Trail length",
      }[family] ||
      "Objects";
    document.querySelector("label[for=complexity]").textContent =
      opt?.[7] ||
      {
        gate: "Gate difficulty",
        split: "Population limit",
        peel: "Spiral strength",
        phase: "Frequency gap",
        ring: "Gate difficulty",
      }[family] ||
      "Complexity";
    $("effect").parentNode.hidden =
      K.groups.physics.includes(family) || family === "phase";
    if ($("effect").parentNode.hidden) $("effect").value = "normal";
  }
  for (const [id, [name]] of order.map((id) => [id, K.families[id]])) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.family = id;
    b.setAttribute("aria-pressed", "false");
    const art = document.createElement("span");
    art.className = "thumb";
    art.setAttribute("aria-hidden", "true");
    const thumb = document.createElement("canvas");
    thumb.width = thumb.height = 108;
    art.append(thumb);
    const sample = new K.Simulation({
      family: id,
      count:
        K.extra[id]?.[6] ||
        (id === "gate" || id === "ring" ? 4 : id === "split" ? 1 : 10),
      complexity: 64,
      seed: 453,
      stats: false,
      duration: 8,
    });
    for (
      let i = 0;
      i < (id === "split" ? 680 : id === "stars" ? 540 : 160);
      i++
    )
      sample.step(1 / 120);
    sample.draw(thumb.getContext("2d"), 108, 108, true);
    const copy = document.createElement("span"),
      title = document.createElement("strong"),
      sub = document.createElement("small");
    title.textContent = name;
    sub.textContent = K.meta[id][2].toLowerCase();
    copy.append(title, sub);
    b.append(art, copy);
    b.onclick = () => {
      if (!busy) {
        family = id;
        configure();
        setupVariant();
        $("count").value =
          K.extra[id]?.[6] ||
          { ring: 3, race: 8, gate: 4, split: 1, stars: 9, bounce: 3 }[id] ||
          16;

        reset();
        if (innerWidth <= 710)
          document.querySelector(".stage").scrollIntoView();
      }
    };
    familyButtons.set(id, b);
    $("families").append(b);
  }
  for (const f of fields)
    $(f).addEventListener("input", () => {
      if (busy) return;
      if (f === "duration" || f === "format" || f === "quality") return;
      if (f === "sound") {
        speaker();
        if (+$("sound").value) {
          $("encoder").value = "mp4";
          capabilities();
        }
        return;
      }
      refresh();
      clearTimeout(debounce);
      debounce = setTimeout(reset, f === "seed" ? 160 : 40);
    });
  $("familyFilter").onchange = () => {
    page = 0;
    filterLibrary(false);
    familyButtons.get(visibleFamilies()[0]).click();
  };
  for (const b of document.querySelectorAll("[data-group]"))
    b.onclick = () => {
      if (!busy) {
        $("familyFilter").value = b.dataset.group;
        $("familyFilter").onchange();
      }
    };
  $("generate").onclick = () => {
    $("record").click();
    $("exportHeading").scrollIntoView({ block: "center" });
  };
  $("surprise").onclick = surprise;
  $("restart").onclick = () => {
    if (!busy) {
      reset();
      running = true;
      refresh();
    }
  };
  function toggle() {
    if (busy) return;
    if (sim.finished || !sim.t || debounce) reset();
    running = !running;
    last = 0;
    refresh();
  }
  $("play").onclick = toggle;
  $("random").onclick = () => {
    if (!busy) randomize();
  };
  $("seedRoll").onclick = () => {
    if (!busy) set({ ...settings(), seed: randomSeed() });
  };
  canvas.onkeydown = (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      toggle();
    }
    if (e.key.toLowerCase() === "r" && !busy) reset();
  };
  function makeURL(blob) {
    const u = URL.createObjectURL(blob);
    urls.add(u);
    return u;
  }
  function download(blob, name) {
    const a = document.createElement("a");
    const u = makeURL(blob);
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(u);
      urls.delete(u);
    }, 60000);
  }
  $("save").onclick = () =>
    download(
      new Blob([JSON.stringify({ version: 1, ...settings() }, null, 2)], {
        type: "application/json",
      }),
      "kinetic-" + family + "-" + settings().seed + ".json",
    );
  $("load").onchange = async (e) => {
    if (busy) return;
    try {
      const f = e.target.files[0];
      if (!f || f.size > 100000) throw Error("Choose a recipe under 100 KB.");
      const s = JSON.parse(await f.text());
      if (busy) return;
      if (
        !s ||
        typeof s !== "object" ||
        Array.isArray(s) ||
        !Object.prototype.hasOwnProperty.call(K.families, s.family) ||
        !Number.isFinite(Number(s.seed))
      )
        throw Error("This is not a Kinetic recipe.");
      set(s);
      $("exportStatus").textContent = "Recipe loaded.";
    } catch (err) {
      $("exportStatus").textContent = err.message;
    } finally {
      e.target.value = "";
    }
  };
  function frame(t) {
    if (running && !busy && !document.hidden) {
      acc += Math.min(0.08, (t - (last || t)) / 1000);
      while (acc >= 1 / 30) {
        for (let step = 0; step < 4; step++) sim.step(1 / 120);
        beat(sim, tone);
        acc -= 1 / 30;
        if (sim.finished) {
          running = false;
          acc = 0;
          refresh();
        }
        paint();
      }
    }
    last = t;
    requestAnimationFrame(frame);
  }
  for (const id of ["previewFrame", "format", "quality", "encoder", "duration"])
    $(id).onchange = () => {
      if (id === "previewFrame") $("format").value = $("previewFrame").value;
      else $("previewFrame").value = $("format").value;
      if (id === "previewFrame" || id === "format") {
        resize();
        if (!sim.t) reset();
      }
      if (id === "duration") reset();
      if (id === "encoder" && $("encoder").value !== "mp4")
        $("sound").value = "0";
      capabilities();
    };
  const avcTypes = [
    "video/mp4;codecs=avc1.420028",
    "video/mp4;codecs=avc1.4d0028",
    "video/mp4;codecs=avc1",
  ];
  function support(mp4Only = false) {
    if (!window.MediaRecorder || !canvas.captureStream) return null;
    const types = mp4Only
      ? avcTypes
      : [...avcTypes, "video/webm;codecs=vp8", "video/webm"];
    return types.find((type) => MediaRecorder.isTypeSupported(type)) || null;
  }
  async function capabilities() {
    const revision = ++mp4Capability;
    const mode = $("encoder").value;
    $("record").textContent = mode === "mp4" ? "Create MP4" : "Create video";
    if (mode === "avi" || (mode === "auto" && !support())) {
      $("capability").textContent =
        "AVI uses 360p at 12 fps for up to 15 seconds.";
    } else if (mode === "auto") {
      const type = support().includes("mp4") ? "MP4" : "WebM";
      $("capability").textContent =
        "This browser can record " + type + ". Keep this tab visible.";
    } else {
      $("capability").textContent = "Checking H.264 support…";
      const config = await KineticMP4.findConfig(...dimensions());
      if (revision !== mp4Capability) return;
      $("capability").textContent =
        config || support(true)
          ? "H.264 MP4 · 30 fps. Keep this tab open while Kinetic renders."
          : KineticMP4.unavailable;
    }
  }
  function lock(value) {
    busy = value;
    for (const e of document.querySelectorAll(
      ".workshop button,.workshop input,.workshop select,.export-grid select,#record,#tracks button,#tracks select,#tracks input,#batchTools button,#batchTools input",
    ))
      e.disabled = value;
    $("cancel").disabled = !value;
    refresh();
  }
  function abort(reason = "Cancelled. No video saved.") {
    cancelled = true;
    exportReason = reason;
    if (record && record.state !== "inactive") record.stop();
  }
  $("cancel").onclick = () => abort();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (busy)
        abort(
          "Export stopped because this tab was hidden. Keep Kinetic visible and try again.",
        );
      running = false;
      refresh();
    }
    last = 0;
  });
  window.addEventListener("pagehide", () => {
    abort();
    if (activeStream) activeStream.getTracks().forEach((t) => t.stop());
    for (const u of urls) URL.revokeObjectURL(u);
  });
  function progress(n, total, fps = 30) {
    $("progress").value = (n / total) * 100;
    $("exportStatus").textContent =
      "Creating video · " +
      Math.round((n / total) * 100) +
      "% · " +
      Math.max(0, Math.ceil((total - n) / fps)) +
      "s of motion remaining";
  }
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  function renderFrame(s, target, fc, fps, index) {
    if (index > 0) for (let j = 0; j < 120 / fps; j++) s.step(1 / 120);
    s.draw(fc, target.width, target.height, index === 0);
  }
  function checkCancelled() {
    if (cancelled) throw Error(exportReason);
  }
  async function mp4(recipe, seconds) {
    const target = document.createElement("canvas");
    [target.width, target.height] = dimensions(
      Number(recipe.quality),
      recipe.format,
    );
    const mode = +recipe.sound,
      pcm = mode ? new Float32Array(seconds * 48000) : null;
    let pos = 0,
      prev = -4800;
    function hit(k) {
      if (!pcm || pos - prev < 3500) return;
      prev = pos;
      let a = wave(k, mode);
      for (let j = 0; j < a.length && pos + j < pcm.length; j++)
        pcm[pos + j] += a[j];
    }
    const fc = target.getContext("2d"),
      s = new K.Simulation(recipe, hit);
    if (
      mode &&
      (!window.AudioEncoder ||
        !(
          await AudioEncoder.isConfigSupported({
            codec: "mp4a.40.2",
            sampleRate: 48000,
            numberOfChannels: 1,
            bitrate: 96000,
          })
        ).supported)
    )
      throw Error("AAC unavailable. Select Silent or use Edge on Windows.");
    const native = support(true);
    const config = await KineticMP4.findConfig(target.width, target.height);
    checkCancelled();
    if (config) {
      try {
        return await KineticMP4.render({
          canvas: target,
          pcm,
          seconds,
          config,
          check: checkCancelled,
          draw(index, total, fps) {
            pos = index * 1600;
            renderFrame(s, target, fc, fps, index);
            beat(s, hit);
            if (index % 4 === 0 || index === total - 1) {
              ctx.drawImage(target, 0, 0, canvas.width, canvas.height);
              progress(index + 1, total, fps);
            }
          },
        });
      } catch (error) {
        checkCancelled();
        if (mode)
          throw Error("MP4 with audio failed. Try a smaller size or Silent.");
        if (!native)
          throw Error(
            "H.264 encoding failed. Try Light size or use Automatic for a different video format.",
            { cause: error },
          );
        $("exportStatus").textContent =
          "Switching to your browser’s H.264 recorder. Keep this tab visible.";
      }
    }
    if (mode)
      throw Error(
        "Audio requires WebCodecs MP4. Choose Silent to use the fallback.",
      );
    if (native) return capture(recipe, seconds, native);
    throw Error(KineticMP4.unavailable);
  }
  async function compatibility(recipe, seconds) {
    const target = document.createElement("canvas");
    [target.width, target.height] = dimensions(360, recipe.format);
    const fc = target.getContext("2d"),
      s = new K.Simulation(recipe),
      frames = [],
      fps = 12,
      total = Math.min(seconds, 15) * fps;
    let size = 0;
    for (let i = 0; i < total; i++) {
      if (cancelled) throw Error(exportReason);
      renderFrame(s, target, fc, fps, i);
      const blob = await new Promise((resolve, reject) =>
        target.toBlob(
          (b) =>
            b
              ? resolve(b)
              : reject(Error("JPEG export is unavailable in this browser.")),
          "image/jpeg",
          0.82,
        ),
      );
      const frame = new Uint8Array(await blob.arrayBuffer());
      size += frame.length;
      if (size > 60 * 1024 * 1024)
        throw Error(
          "This clip exceeds the device memory budget. Choose a shorter duration.",
        );
      frames.push(frame);
      ctx.drawImage(target, 0, 0, canvas.width, canvas.height);
      progress(i + 1, total, fps);
      await delay(0);
    }
    if (cancelled) throw Error(exportReason);
    return {
      blob: KineticAVI.mux(frames, target.width, target.height, fps),
      ext: "avi",
      width: target.width,
      height: target.height,
      seconds: total / fps,
      fps,
    };
  }
  function capture(recipe, seconds, mime) {
    return new Promise((resolve, reject) => {
      const target = document.createElement("canvas");
      [target.width, target.height] = dimensions(
        Number(recipe.quality),
        recipe.format,
      );
      const fc = target.getContext("2d"),
        s = new K.Simulation(recipe),
        fps = 30,
        total = seconds * fps;
      let chunks = [],
        timer,
        frameTimer,
        start,
        done = false,
        frames = 0,
        bytes = 0,
        failed;
      function cleanup() {
        clearTimeout(timer);
        clearTimeout(frameTimer);
        if (activeStream) activeStream.getTracks().forEach((t) => t.stop());
        activeStream = null;
        record = null;
      }
      function finish() {
        if (done) return;
        done = true;
        cleanup();
        if (cancelled || failed) return reject(Error(exportReason || failed));
        const blob = new Blob(chunks, { type: mime.split(";")[0] });
        if (blob.size < 100)
          return reject(
            Error(
              "The browser produced an empty video. Try Compatibility AVI.",
            ),
          );
        resolve({
          blob,
          ext: mime.includes("mp4") ? "mp4" : "webm",
          width: target.width,
          height: target.height,
          seconds,
          fps,
        });
      }
      try {
        s.draw(fc, target.width, target.height, true);
        activeStream = target.captureStream(fps);
        record = new MediaRecorder(activeStream, {
          mimeType: mime,
          videoBitsPerSecond: 4000000,
        });
        record.ondataavailable = (e) => {
          if (e.data.size) {
            bytes += e.data.size;
            if (bytes > 60 * 1024 * 1024) {
              failed = "Export exceeded the memory budget. Try a shorter clip.";
              if (record && record.state !== "inactive") record.stop();
            } else chunks.push(e.data);
          }
        };
        record.onerror = () => {
          failed = "Browser recording failed. Try Compatibility AVI.";
          finish();
        };
        record.onstop = finish;
        record.start(500);
        start = performance.now();
        function next() {
          if (cancelled || !record || record.state === "inactive") return;
          const elapsed = performance.now() - start;
          if (elapsed - (frames * 1000) / fps > 1800) {
            failed =
              "This device is too slow for real-time recording. Choose Light size or Compatibility AVI.";
            record.stop();
            return;
          }
          renderFrame(s, target, fc, fps, frames);
          ctx.drawImage(target, 0, 0, canvas.width, canvas.height);
          frames++;
          progress(frames, total);
          if (frames >= total) {
            frameTimer = setTimeout(() => {
              if (record && record.state !== "inactive") record.stop();
            }, 1000 / fps);
            return;
          }
          frameTimer = setTimeout(
            next,
            Math.max(0, start + (frames * 1000) / fps - performance.now()),
          );
        }
        next();
        timer = setTimeout(
          () => {
            failed = "The browser recorder timed out. Try Compatibility AVI.";
            if (record && record.state !== "inactive") record.stop();
            else finish();
          },
          seconds * 1000 + 10000,
        );
      } catch (e) {
        cleanup();
        reject(e);
      }
    });
  }
  function showResult(result, recipe) {
    const results = $("results");
    while (results.children.length >= 3) {
      const old = results.lastElementChild;
      for (const e of old.querySelectorAll("[src],[href]")) {
        const u = e.src || e.href;
        if (urls.has(u)) {
          URL.revokeObjectURL(u);
          urls.delete(u);
        }
      }
      old.remove();
    }
    const box = document.createElement("article");
    box.className = "result";
    const u = makeURL(result.blob),
      name = K.replayId(recipe) + "." + result.ext;
    if (result.ext !== "avi") {
      const v = document.createElement("video");
      v.src = u;
      v.controls = true;
      v.playsInline = true;
      v.preload = "metadata";
      v.setAttribute(
        "aria-label",
        "Your exported " + K.families[recipe.family][0] + " video",
      );
      box.append(v);
    }
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    a.textContent =
      (result.ext === "mp4"
        ? "Download MP4"
        : "Download " + result.ext.toUpperCase()) +
      " · " +
      (result.blob.size / 1048576).toFixed(1) +
      " MB";
    const info = document.createElement("p");
    info.textContent =
      result.width +
      " × " +
      result.height +
      " · " +
      result.seconds +
      "s · " +
      result.fps +
      " fps · " +
      K.families[recipe.family][0] +
      " · Seed " +
      recipe.seed +
      " · Replay " +
      K.replayId(recipe) +
      (result.ext === "avi"
        ? " · Open with a Motion JPEG compatible player or editor."
        : "");
    const save = document.createElement("button");
    save.textContent = "Save this recipe";
    save.onclick = () =>
      download(
        new Blob(
          [
            JSON.stringify(
              { version: 1, ...recipe, replayId: K.replayId(recipe) },
              null,
              2,
            ),
          ],
          {
            type: "application/json",
          },
        ),
        "kinetic-" + recipe.family + "-" + recipe.seed + ".json",
      );
    box.append(a, info, save);
    if (result.ext === "mp4") {
      const file = new File([result.blob], name, { type: "video/mp4" });
      const link = document.createElement("a");
      link.href = "https://x.com/compose/post";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open X";
      box.append(link);
      function add(text, action) {
        const b = document.createElement("button");
        b.textContent = text;
        b.onclick = async () => {
          try {
            await action();
            if (text.startsWith("Copy")) b.textContent = "Copied";
          } catch (e) {
            $("exportStatus").textContent =
              "Download the MP4 and attach it manually.";
          }
        };
        box.append(b);
      }
      if (navigator.canShare?.({ files: [file] }))
        add("Share video", () => navigator.share({ files: [file] }));
      if (window.ClipboardItem?.supports?.("video/mp4"))
        add("Copy video", () =>
          navigator.clipboard.write([
            new ClipboardItem({ "video/mp4": result.blob }),
          ]),
        );
      if (recipe.caption)
        add("Copy caption", () =>
          navigator.clipboard.writeText(recipe.caption),
        );
    }
    results.prepend(box);
  }
  async function renderVideo(recipe, mode) {
    if (busy) return;
    clearTimeout(debounce);

    cancelled = false;
    exportReason = "";
    const before = running;
    lock(true);
    $("progress").value = 0;
    $("exportStatus").textContent = "Preparing video…";
    try {
      const seconds = new K.Simulation(recipe).seconds,
        mime = support();
      let result;
      if ((mode === "avi" || (mode === "auto" && !mime)) && seconds > 15)
        throw Error(
          "AVI supports up to 15 seconds. Select MP4 for longer runs.",
        );
      if (mode === "mp4") result = await mp4(recipe, seconds);
      else if (mode === "auto" && mime)
        result = await capture(recipe, seconds, mime);
      else result = await compatibility(recipe, seconds);
      if (cancelled) throw Error(exportReason);
      showResult(result, recipe);
      $("progress").value = 100;
      $("exportStatus").textContent = "Video ready. Preview or download below.";
      if (result.ext === "mp4")
        $("exportStatus").textContent =
          "MP4 ready. Download it to attach to an X post.";
      if (result.ext === "avi")
        $("exportStatus").textContent =
          "AVI ready. Download and open in a compatible video player or editor.";
      return true;
    } catch (e) {
      $("exportStatus").textContent =
        e.message || "Export failed. Try Compatibility AVI.";
    } finally {
      if (activeStream) activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
      record = null;
      running = before && !document.hidden;
      lock(false);
      reset();
    }
  }
  $("record").onclick = () => renderVideo(settings(), $("encoder").value);
  const queue = [];
  function showQueue() {
    $("jobs").replaceChildren();
    queue.forEach(({ recipe, mode }, index) => {
      const li = document.createElement("li");
      li.textContent =
        K.replayId(recipe) + " · " + recipe.format + " · " + mode + " ";
      const remove = document.createElement("button");
      remove.textContent = "Remove";
      remove.onclick = () => {
        if (!busy) {
          queue.splice(index, 1);
          showQueue();
        }
      };
      li.append(remove);
      $("jobs").append(li);
    });
    $("queueStatus").textContent = queue.length + " of 3 queued";
  }
  $("enqueue").onclick = () => {
    if (!busy && queue.length < 3) {
      const recipe = settings();
      if ($("vertical").checked) recipe.format = "9:16";
      queue.push({ recipe, mode: $("encoder").value });
      showQueue();
    }
  };
  $("batch").onclick = async () => {
    if (busy) return;
    while (queue.length) {
      const job = queue[0];
      if (!(await renderVideo(job.recipe, job.mode))) break;
      queue.shift();
      showQueue();
    }
  };
  showQueue();
  $("seed").value = randomSeed();
  configure();
  filterLibrary();
  setupVariant();
  resize();
  reset();
  capabilities();
  requestAnimationFrame(frame);
  window.KineticStudio = {
    settings,
    getState: () => ({ family, running, busy, time: sim.t, seed: sim.s.seed }),
    support,
  };
})();
