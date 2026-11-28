/* The Kyber Files — interactions & charts (no dependencies) */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  /* ================= DATA (from the papers) ================= */
  const LEVELS = ["512", "768", "1024"];

  // Software profiling on ARM Cortex-A9 (% of cycles): symmetric, polynomial, other
  const PROFILE = { "512": [48.0, 44.5, 7.5], "768": [49.5, 42.0, 8.5], "1024": [52.0, 39.5, 8.5] };

  // PYNQ-Z2 standalone primitives, kilo-cycles: [software, hw exec, hw total incl. launch]
  const PRIMS = {
    names: ["Keccak", "NTT", "Inverse NTT", "Multiply", "Add", "Reduce"],
    "512": [[32.4, 1.6, 4.9], [77.8, 11.3, 14.5], [101.8, 11.3, 14.5], [57.5, 2.9, 6.1], [24.7, 2.9, 6.1], [27.5, 3.0, 6.1]],
    "768": [[30.3, 1.6, 4.7], [108.3, 15.8, 19.0], [143.8, 15.8, 19.0], [71.4, 3.2, 6.4], [43.1, 4.8, 8.9], [42.4, 3.4, 7.5]],
    "1024": [[32.7, 1.6, 4.8], [138.6, 20.6, 23.9], [200.6, 20.5, 23.8], [86.8, 4.2, 7.4], [27.5, 4.2, 7.4], [37.9, 4.2, 7.4]]
  };

  // PYNQ-Z2 integrated KEM operations, ms: [software, co-design]
  const PYNQ_E2E = {
    "512": [[1.24, 0.97], [1.45, 1.10], [1.81, 1.48]],
    "768": [[2.03, 1.52], [2.35, 1.69], [2.82, 2.20]],
    "1024": [[3.20, 2.33], [3.52, 2.54], [4.12, 3.19]]
  };

  // Alveo U50, µs: sw, then [exec, total] for v1, v2, v3. Ops: keygen, encaps, decaps
  const ALVEO = {
    "512": [[28.5, [181.4, 234.4], [73.2, 127.0], [67.0, 118.1]],
            [35.9, [314.9, 379.6], [95.5, 160.3], [94.2, 160.0]],
            [46.9, [472.0, 522.3], [141.4, 190.4], [141.0, 190.1]]],
    "768": [[46.9, [324.3, 386.0], [116.1, 169.6], [111.3, 163.5]],
            [57.0, [478.9, 553.5], [151.0, 216.6], [138.2, 202.3]],
            [71.0, [688.1, 747.1], [201.6, 255.6], [261.1, 311.7]]],
    "1024": [[76.7, [471.5, 533.3], [184.3, 239.2], [165.8, 219.1]],
             [90.5, [658.0, 729.6], [209.1, 275.0], [246.6, 314.3]],
             [109.6, [925.4, 984.9], [283.3, 336.4], [260.3, 311.6]]]
  };
  const CPU_GHZ = 4.4, FPGA_GHZ = 0.5;
  const OPS = ["KeyGen", "Encaps", "Decaps"];

  // Systematic review: counts out of 61 studies
  const REVIEW = [
    ["Accelerate only the NTT (polynomial math)", 30],
    ["Implement a full ML-KEM system", 23],
    ["Describe how the accelerator talks to a host", 14],
    ["Report power or energy at all", 8],
    ["Share their source code", 6],
    ["Focus on hashing (Keccak) or randomness", 6],
    ["Use High-Level Synthesis (HLS)", 4],
    ["Measure energy with real on-board sensors", 1]
  ];

  const GLOSSARY = {
    key: ["Secret key", "A random string of bits that two parties share so they can encrypt and decrypt messages to each other."],
    kem: ["KEM", "Key-Encapsulation Mechanism: a way for two parties to agree on a shared secret key over a public channel. It has three steps: KeyGen, Encaps and Decaps."],
    mlkem: ["ML-KEM", "Module-Lattice-based KEM, the post-quantum standard FIPS 203 (2024), formerly called CRYSTALS-Kyber. Comes in three strengths: 512, 768 and 1024."],
    pqc: ["Post-quantum cryptography", "Encryption built on math problems believed to be hard even for quantum computers."],
    lattice: ["Lattice", "A regular grid of points in many dimensions. Finding the right point when some noise was added is extremely hard. That is the basis of ML-KEM."],
    keccak: ["Keccak / SHA-3", "The hash function family used by ML-KEM to mix randomness and derive keys. Its core is a 1600-bit 'permutation' that scrambles data in 24 rounds."],
    ntt: ["NTT", "Number Theoretic Transform: a cousin of the Fourier transform that makes multiplying big polynomials much faster."],
    fpga: ["FPGA", "Field-Programmable Gate Array: a chip whose circuits can be rewired after manufacturing, so you can build custom hardware without making a new chip."],
    hls: ["HLS", "High-Level Synthesis: a tool flow that converts C/C++ code into a hardware circuit description, guided by optimization hints (pragmas)."],
    soc: ["SoC", "System-on-Chip: a processor and other components (here, an FPGA) on the same chip, sharing memory."],
    pcie: ["PCIe", "The high-speed slot used to plug cards (like graphics cards or the Alveo U50) into a computer. Fast, but each exchange has a startup cost."],
    cycle: ["Clock cycle", "One 'tick' of a chip's clock. Fewer cycles means less work; time = cycles ÷ clock frequency."],
    latency: ["Latency", "How long one operation takes from start to finish."],
    speedup: ["Speedup", "How many times faster (or how many times fewer cycles) the accelerated version is compared with plain software."],
    lut: ["LUT", "Look-Up Table: the basic logic building block of an FPGA. LUT count is the usual measure of how much chip area a design uses."],
    bram: ["BRAM", "Block RAM: small memory blocks inside the FPGA used to store data close to the circuit."],
    dsp: ["DSP", "Dedicated multiplier blocks inside the FPGA, great for arithmetic."],
    hbm: ["HBM", "High-Bandwidth Memory: stacked memory on the Alveo card with 32 independent channels."],
    pipeline: ["Pipelining", "Like a laundry line: start the next item before the previous one is done, so several are in progress at once."],
    unroll: ["Loop unrolling", "Copying the hardware of a loop so several iterations run at the same time, trading chip area for speed."],
    kat: ["KAT", "Known-Answer Tests: official input/output pairs. If the hardware reproduces them byte for byte, it is computing ML-KEM correctly."],
    batching: ["Batching", "Sending many operations to the accelerator at once so the fixed cost of each launch is shared."]
  };

  /* ================= TOOLTIP ================= */
  const tip = $("#tooltip");
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
    tip.style.left = Math.max(8, left) + "px"; tip.style.top = Math.max(8, top) + "px";
  }
  const hideTip = () => { tip.hidden = true; };
  function bindTip(el, htmlFn) {
    el.addEventListener("pointermove", (e) => showTip(htmlFn(), e.clientX, e.clientY));
    el.addEventListener("pointerleave", hideTip);
    el.addEventListener("focus", () => { const r = el.getBoundingClientRect(); showTip(htmlFn(), r.left + r.width / 2, r.bottom); });
    el.addEventListener("blur", hideTip);
  }
  window.addEventListener("scroll", hideTip, { passive: true });

  /* ================= NAV, PROGRESS ================= */
  const bar = $("#progress-bar");
  window.addEventListener("scroll", () => {
    const h = document.documentElement;
    bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
  }, { passive: true });

  const menuBtn = $(".menu-btn"), nav = $("#nav-links");
  menuBtn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  $$("#nav-links a").forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", false); }));

  const navMap = new Map($$("#nav-links a").map((a) => [a.getAttribute("href").slice(1), a]));
  const secObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting && navMap.has(en.target.id)) {
        navMap.forEach((a) => a.classList.remove("active"));
        navMap.get(en.target.id).classList.add("active");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("section[id]").forEach((s) => secObs.observe(s));

  /* ================= TYPEWRITER + STAMP ================= */
  const tw = $("#typewriter"), phrase = "The keys are out there.";
  if (reduceMotion) { tw.textContent = phrase; $(".stamp-hero").classList.add("slam"); }
  else {
    let i = 0;
    const type = () => {
      tw.textContent = phrase.slice(0, ++i);
      if (i < phrase.length) setTimeout(type, 70 + Math.random() * 60);
      else setTimeout(() => $(".stamp-hero").classList.add("slam"), 300);
    };
    setTimeout(type, 500);
  }

  /* ================= FLASHLIGHT ================= */
  const fl = $("#flashlight");
  const setLight = (x, y, r) => { fl.style.setProperty("--x", x + "px"); fl.style.setProperty("--y", y + "px"); fl.style.setProperty("--r", r + "px"); };
  fl.addEventListener("pointermove", (e) => { const b = fl.getBoundingClientRect(); setLight(e.clientX - b.left, e.clientY - b.top, 70); fl.classList.add("on"); });
  fl.addEventListener("pointerleave", () => setLight(0, 0, 0));
  fl.addEventListener("pointerdown", (e) => { const b = fl.getBoundingClientRect(); setLight(e.clientX - b.left, e.clientY - b.top, 400); fl.classList.add("on"); });
  fl.addEventListener("focus", () => { const b = fl.getBoundingClientRect(); setLight(b.width / 2, b.height / 2, 400); fl.classList.add("on"); });
  fl.addEventListener("blur", () => setLight(0, 0, 0));

  /* ================= REVEAL + COUNT-UP ================= */
  function countUp(el) {
    const target = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0;
    if (reduceMotion) { el.textContent = target.toFixed(dec); return; }
    const t0 = performance.now(), dur = 1300;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const revObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("visible");
      $$("[data-count]", en.target).forEach(countUp);
      revObs.unobserve(en.target);
    });
  }, { threshold: 0.08 });
  $$(".reveal").forEach((s) => revObs.observe(s));

  /* ================= GLOSSARY ================= */
  const gl = $("#glossary-list");
  const glossDl = document.createElement("div");
  Object.entries(GLOSSARY).forEach(([k, [t, d]]) => {
    const item = document.createElement("dl");
    item.className = "gloss"; item.id = "g-" + k;
    item.innerHTML = `<dt>${t}</dt><dd>${d}</dd>`;
    glossDl.appendChild(item);
  });
  gl.append(...glossDl.children);
  $$(".term").forEach((el) => {
    const k = el.dataset.term; if (!GLOSSARY[k]) return;
    el.tabIndex = 0;
    bindTip(el, () => `<b>${GLOSSARY[k][0]}</b><br>${GLOSSARY[k][1]}`);
    el.addEventListener("click", () => {
      const g = $("#g-" + k); g.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      g.classList.remove("flash"); void g.offsetWidth; g.classList.add("flash");
    });
  });

  /* ================= KEM EXPLAINER ================= */
  const KEM_STEPS = [
    { bob: [["🗝️ secret key", "secret"], ["🔓 public key", ""]], alice: [["🔓 public key", ""]],
      parcel: "🔓 public key", dir: "to-alice",
      text: "<b>Key generation.</b> Bob builds a matched pair: an <b>open padlock</b> (public key) that anyone may have, and the <b>only key</b> that opens it (secret key), which never leaves his hands. He mails the padlock in the open." },
    { bob: [["🗝️ secret key", "secret"], ["🔓 public key", ""]], alice: [["🔓 public key", ""], ["💎 shared secret", "shared"]],
      parcel: "📦🔒 ciphertext", dir: "to-bob",
      text: "<b>Encapsulation.</b> Alice invents a fresh random <b>shared secret</b>, puts it in a box and snaps Bob's padlock shut on it. The locked box (the <b>ciphertext</b>) travels back. Without Bob's key, nobody can open it, not even Alice." },
    { bob: [["🗝️ secret key", "secret"], ["🔓 public key", ""], ["💎 shared secret", "shared"]], alice: [["🔓 public key", ""], ["💎 shared secret", "shared"]],
      parcel: "", dir: "",
      text: "<b>Decapsulation.</b> Bob opens the box with his secret key and finds the same <b>shared secret</b>. Both agents now hold it and switch to fast everyday encryption. The eavesdropper only ever saw an open padlock and a locked box. 🔐" }
  ];
  const parcel = $("#parcel");
  function renderKem(i) {
    const s = KEM_STEPS[i];
    $$(".kem-steps button").forEach((b) => b.setAttribute("aria-selected", +b.dataset.step === i));
    const fill = (el, items) => { el.innerHTML = items.map(([t, c]) => `<span class="item ${c}">${t}</span>`).join(""); };
    fill($("#inv-bob"), s.bob);
    fill($("#inv-alice"), i === 0 ? [] : s.alice);
    $("#kem-caption").innerHTML = s.text;
    if (!s.parcel) { parcel.className = "parcel hidden"; return; }
    parcel.textContent = s.parcel;
    parcel.className = "parcel " + (s.dir === "to-alice" ? "to-bob" : "to-alice");
    void parcel.offsetWidth;
    parcel.className = "parcel " + s.dir;
    if (i === 0) setTimeout(() => fill($("#inv-alice"), s.alice), reduceMotion ? 0 : 900);
  }
  $$(".kem-steps button").forEach((b) => b.addEventListener("click", () => renderKem(+b.dataset.step)));
  renderKem(0);

  /* ================= METHOD FLOW ================= */
  const flowTip = $("#flow-tip");
  $$(".flow-step").forEach((st) => {
    const act = () => { $$(".flow-step").forEach((x) => x.classList.remove("active")); st.classList.add("active"); flowTip.innerHTML = `<b>${st.textContent.replace(/^\d+/, "").trim()}:</b> ${st.dataset.tip}`; };
    st.addEventListener("mouseenter", act); st.addEventListener("focus", act); st.addEventListener("click", act);
  });

  /* ================= PYNQ DIAGRAM PACKET ================= */
  const packet = $("#pynq-packet");
  if (packet && !reduceMotion) {
    const pts = [[102, 92], [102, 235], [317, 165], [317, 165], [102, 235], [102, 92], [102, 92]];
    const segT = 900; let t0 = null, running = false;
    const anim = (t) => {
      if (!running) return;
      if (t0 === null) t0 = t;
      const total = segT * (pts.length - 1), p = ((t - t0) % total) / segT;
      const i = Math.floor(p), f = p - i, a = pts[i], b = pts[i + 1];
      const e = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      packet.setAttribute("cx", a[0] + (b[0] - a[0]) * e); packet.setAttribute("cy", a[1] + (b[1] - a[1]) * e);
      requestAnimationFrame(anim);
    };
    new IntersectionObserver(([en]) => { running = en.isIntersecting; if (running) { t0 = null; requestAnimationFrame(anim); } }).observe(packet.ownerSVGElement);
  } else if (packet) { packet.setAttribute("cx", 317); packet.setAttribute("cy", 165); }

  /* ================= CHART HELPERS ================= */
  function el(tag, attrs = {}, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function niceStep(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
    const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return m * p;
  }
  // bar with rounded top corners (r) anchored at the baseline
  function barPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  function legend(container, items) {
    const lg = document.createElement("div"); lg.className = "legend";
    lg.innerHTML = items.map((it) => `<span><i class="${it.hatch ? "hatch" : ""}" style="background:${it.color}"></i>${it.name}</span>`).join("");
    container.appendChild(lg);
  }

  /**
   * Grouped vertical bars.
   * cfg: { cats, series:[{name,color,vals,ext?,extName?}], fmt, axisLabel, tipFn(ci,si), labels }
   */
  function groupedBars(container, cfg) {
    container.innerHTML = "";
    const leg = cfg.series.map((s) => ({ name: s.name, color: s.color }));
    if (cfg.extLegend) leg.push(cfg.extLegend);
    legend(container, leg);
    const W = Math.round(Math.max(300, Math.min(640, container.clientWidth || 640))), H = W < 480 ? 250 : 270, m = { l: 56, r: 8, t: 30, b: 34 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": cfg.aria || "" }, container);
    const defs = el("defs", {}, svg);
    let max = 0;
    cfg.series.forEach((s) => s.vals.forEach((v, i) => { max = Math.max(max, v + (s.ext ? s.ext[i] : 0)); }));
    const stepV = niceStep((max * 1.08) / 4), nT = Math.ceil((max * 1.08) / stepV), yMax = stepV * nT;
    const y = (v) => m.t + ih - (v / yMax) * ih;
    for (let k = 0; k <= nT; k++) {
      const v = stepV * k, yy = y(v);
      el("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: k ? "grid-line" : "base-line" }, svg);
      el("text", { x: m.l - 8, y: yy + 4, "text-anchor": "end", class: "ax-text" }, svg).textContent = cfg.fmt(v);
    }
    if (cfg.axisLabel) el("text", { x: 0, y: 10, class: "ax-text" }, svg).textContent = cfg.axisLabel;
    const nC = cfg.cats.length, nS = cfg.series.length, gw = iw / nC, pad = gw * 0.16, bw = (gw - 2 * pad - (nS - 1) * 2) / nS;
    const cats = W < 480 && cfg.shortCats ? cfg.shortCats : cfg.cats;
    cfg.cats.forEach((c, ci) => {
      const gx = m.l + ci * gw;
      el("text", { x: gx + gw / 2, y: H - 10, "text-anchor": "middle", class: "ax-cat" }, svg).textContent = cats[ci];
      cfg.series.forEach((s, si) => {
        const x = gx + pad + si * (bw + 2), v = s.vals[ci], ext = s.ext ? s.ext[ci] : 0;
        const g = el("g", { class: "bar-group", tabindex: 0 }, svg);
        const hy = y(v), base = y(0);
        if (ext > 0) {
          el("path", { d: `M${x},${base}V${hy}H${x + bw}V${base}Z`, fill: s.color, class: "bar" }, g);
          const pid = "hatch-" + s.color.replace("#", "");
          if (!svg.querySelector("#" + pid)) {
            const p = el("pattern", { id: pid, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
            el("rect", { width: 6, height: 6, fill: s.color, opacity: .35 }, p);
            el("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: s.color, "stroke-width": 3 }, p);
          }
          const ey = y(v + ext);
          el("path", { d: barPath(x, ey, bw, Math.max(0, hy - ey - 2), 4), fill: `url(#${pid})`, class: "bar" }, g);
        } else {
          el("path", { d: barPath(x, hy, bw, base - hy, 4), fill: s.color, class: "bar" }, g);
        }
        if (cfg.labels && (W >= 480 || nS <= 2)) {
          el("text", { x: x + bw / 2, y: y(v + ext) - 5, "text-anchor": "middle", class: "val-text" }, g).textContent = cfg.fmt(v + ext, true);
        }
        // generous hit target
        el("rect", { x: x - 1, y: m.t, width: bw + 2, height: ih, fill: "transparent" }, g);
        bindTip(g, () => cfg.tipFn(ci, si));
      });
    });
  }

  function wireToggle(target, render) {
    const state = { level: "768", mode: "cycles" };
    $$(`.toggle[data-target="${target}"]`).forEach((tg) => {
      $$("button", tg).forEach((b) => b.addEventListener("click", () => {
        $$("button", tg).forEach((x) => x.setAttribute("aria-pressed", x === b));
        if (b.dataset.level) state.level = b.dataset.level;
        if (b.dataset.mode) state.mode = b.dataset.mode;
        render(state);
      }));
    });
    render(state);
    let lastW = window.innerWidth, tmr;
    window.addEventListener("resize", () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; render(state); } }, 150);
    });
  }

  const fx = (v, d = 1) => (+v).toFixed(d);

  /* ================= CHART: profiling (100% stacked rows) ================= */
  (function profileChart() {
    const c = $("#chart-profile");
    const cats = [["Symmetric crypto (Keccak/SHA-3)", css("--s-blue")], ["Polynomial math (NTT, reductions)", css("--s-sw")], ["Other (sampling, packing, memory)", css("--s-hw")]];
    legend(c, cats.map(([n, col]) => ({ name: n, color: col })));
    const wrap = document.createElement("div"); wrap.style.cssText = "display:grid;gap:.7rem;margin-top:.9rem";
    LEVELS.forEach((lv) => {
      const row = document.createElement("div");
      row.style.cssText = "display:grid;grid-template-columns:6.2rem 1fr;align-items:center;gap:.6rem";
      row.innerHTML = `<span style="font-weight:800;font-size:.9rem">ML-KEM-${lv}</span>`;
      const track = document.createElement("div"); track.style.cssText = "display:flex;gap:2px;height:34px";
      PROFILE[lv].forEach((p, i) => {
        const seg = document.createElement("div");
        seg.tabIndex = 0;
        seg.style.cssText = `width:${p}%;background:${cats[i][1]};display:grid;place-items:center;color:#fff;font-weight:800;font-size:.8rem;border-radius:${i === 0 ? "4px 0 0 4px" : i === 2 ? "0 4px 4px 0" : "0"};transition:filter .15s;cursor:default`;
        seg.textContent = p >= 9 ? p + "%" : "";
        seg.addEventListener("mouseenter", () => (seg.style.filter = "brightness(1.08)"));
        seg.addEventListener("mouseleave", () => (seg.style.filter = ""));
        bindTip(seg, () => `<b>ML-KEM-${lv}</b><br>${cats[i][0]}: <b>${p}%</b> of CPU cycles`);
        track.appendChild(seg);
      });
      row.appendChild(track); wrap.appendChild(row);
    });
    c.appendChild(wrap);
  })();

  /* ================= CHART: PYNQ primitives speed-up ================= */
  wireToggle("chart-prims", (st) => {
    const d = PRIMS[st.level];
    groupedBars($("#chart-prims"), {
      aria: "Cycle speedup per primitive",
      cats: PRIMS.names,
      shortCats: ["Keccak", "NTT", "INTT", "Mult.", "Add", "Red."],
      series: [
        { name: "Hardware only (execution)", color: css("--s-hw"), vals: d.map((r) => r[0] / r[1]) },
        { name: "Including call overhead (launch + polling)", color: css("--s-blue"), vals: d.map((r) => r[0] / r[2]) }
      ],
      fmt: (v) => fx(v, Number.isInteger(v) ? 0 : 1) + "×",
      labels: false,
      axisLabel: "speed-up (×)",
      tipFn: (ci, si) => {
        const r = d[ci];
        return `<b>${PRIMS.names[ci]}</b> · ML-KEM-${st.level}<br>ARM software: ${fx(r[0])}k cycles<br>Hardware execution: ${fx(r[1])}k cycles → <b>${fx(r[0] / r[1])}×</b><br>With call overhead: ${fx(r[2])}k cycles → <b>${fx(r[0] / r[2])}×</b>`;
      }
    });
  });

  /* ================= CHART: PYNQ end-to-end ================= */
  wireToggle("chart-pynq-e2e", (st) => {
    const d = PYNQ_E2E[st.level];
    groupedBars($("#chart-pynq-e2e"), {
      aria: "End-to-end latency software vs co-design",
      cats: OPS,
      series: [
        { name: "Software only (ARM Cortex-A9)", color: css("--s-sw"), vals: d.map((r) => r[0]) },
        { name: "Hardware/software co-design", color: css("--s-hw"), vals: d.map((r) => r[1]) }
      ],
      fmt: (v, lbl) => lbl ? fx(v, 2) + " ms" : fx(v, Number.isInteger(v) ? 0 : 1) + " ms",
      labels: true,
      tipFn: (ci) => {
        const r = d[ci];
        return `<b>${OPS[ci]}</b> · ML-KEM-${st.level}<br>Software: ${fx(r[0], 2)} ms (${Math.round(1000 / r[0])} ops/s)<br>Co-design: ${fx(r[1], 2)} ms (${Math.round(1000 / r[1])} ops/s)<br>Speed-up: <b>${fx(r[0] / r[1], 2)}×</b>`;
      }
    });
  });

  /* ================= CHART: Alveo cycles vs time ================= */
  wireToggle("chart-alveo", (st) => {
    const d = ALVEO[st.level], isT = st.mode === "time";
    const vName = ["v1 · direct port", "v2 · loops unleashed", "v3 · wider memory"], vCol = [css("--s-v1"), css("--s-v2"), css("--s-v3")];
    const series = [{ name: "Intel CPU (software)", color: css("--s-sw"), vals: d.map((r) => isT ? r[0] : r[0] * CPU_GHZ) }];
    [1, 2, 3].forEach((v) => series.push({
      name: "FPGA " + vName[v - 1], color: vCol[v - 1],
      vals: d.map((r) => isT ? r[v][0] : r[v][0] * FPGA_GHZ),
      ext: isT ? d.map((r) => r[v][1] - r[v][0]) : null
    }));
    groupedBars($("#chart-alveo"), {
      aria: isT ? "Wall-clock time per operation" : "Clock cycles per operation",
      cats: OPS, series,
      extLegend: isT ? { name: "PCIe transfers + launch (hatched)", color: "#7d7a86", hatch: true } : null,
      fmt: (v) => isT ? Math.round(v) + " µs" : Math.round(v) + "k",
      axisLabel: isT ? "time per operation (µs)" : "thousands of clock cycles",
      tipFn: (ci, si) => {
        const r = d[ci], sw = r[0];
        if (si === 0) return `<b>Intel Core i5 @ 4.4 GHz</b> · ${OPS[ci]}-${st.level}<br>${fx(sw * CPU_GHZ)}k cycles · <b>${fx(sw)} µs</b>`;
        const [e, t] = r[si];
        return `<b>FPGA ${vName[si - 1]}</b> @ 500 MHz · ${OPS[ci]}-${st.level}<br>${fx(e * FPGA_GHZ)}k cycles (<b>${fx(sw * CPU_GHZ / (e * FPGA_GHZ), 2)}×</b> fewer than CPU)<br>Kernel time: ${fx(e)} µs · with PCIe: ${fx(t)} µs<br>CPU is <b>${fx(t / sw, 1)}×</b> faster end-to-end`;
      }
    });
    // dynamic takeaway
    const best = d.map((r) => [1, 2, 3].reduce((b, v) => (r[v][0] < r[b][0] ? v : b), 1));
    const cyc = d.map((r, i) => (r[0] * CPU_GHZ) / (r[best[i]][0] * FPGA_GHZ));
    const slow = d.map((r, i) => r[best[i]][0] / r[0]);
    const rng = (a, k = 1) => `${fx(Math.min(...a), k)}–${fx(Math.max(...a), k)}×`;
    $("#alveo-foot").innerHTML = isT
      ? `➜ But the CPU ticks <b>8.8× faster</b>. At ML-KEM-${st.level}, the best kernels take <b>${rng(slow)}</b> longer than software, even before the PCIe toll (hatched).`
      : `➜ At ML-KEM-${st.level}, the best hardware version needs <b>${rng(cyc)} fewer cycles</b> than the CPU. Now switch to <i>wall-clock time</i>…`;
  });

  /* ================= CHART: review (horizontal) ================= */
  (function reviewChart() {
    const c = $("#chart-review");
    const wrap = document.createElement("div"); wrap.style.cssText = "display:grid;gap:.55rem";
    REVIEW.forEach(([label, n]) => {
      const row = document.createElement("div");
      row.style.cssText = "display:grid;grid-template-columns:minmax(12rem,20rem) 1fr 4.2rem;align-items:center;gap:.7rem";
      row.innerHTML = `<span style="font-size:.9rem;font-weight:700">${label}</span>
        <div style="height:20px;background:#f1eadb;border-radius:4px;overflow:hidden"><div class="rv-bar" data-w="${(n / 61) * 100}" style="height:100%;width:0;background:${css("--s-hw")};border-radius:0 4px 4px 0;transition:width 1s cubic-bezier(.2,.9,.3,1)"></div></div>
        <span style="font-size:.88rem;color:var(--ink-2);font-variant-numeric:tabular-nums"><b style="color:var(--ink)">${n}</b> / 61</span>`;
      row.tabIndex = 0;
      bindTip(row, () => `<b>${n} of 61</b> studies (${fx((n / 61) * 100, 0)}%)<br>${label}`);
      wrap.appendChild(row);
    });
    c.appendChild(wrap);
    new IntersectionObserver(([en], o) => {
      if (!en.isIntersecting) return;
      $$(".rv-bar", c).forEach((b, i) => setTimeout(() => (b.style.width = b.dataset.w + "%"), reduceMotion ? 0 : i * 90));
      o.disconnect();
    }, { threshold: .3 }).observe(c);
    if (window.matchMedia("(max-width:720px)").matches) {
      Array.from(wrap.children).forEach((r) => { r.style.gridTemplateColumns = "1fr 3.6rem"; r.firstElementChild.style.gridColumn = "1 / -1"; });
    }
  })();

  /* ================= CLOCK RACE ================= */
  (function race() {
    const CPU_T = 57.0, EXEC_T = 138.2, PCIE_T = 202.3 - 138.2, END = 202.3, MS_PER_US = 20;
    const cpu = $("#run-cpu"), fpga = $("#run-fpga"), pcie = $("#run-pcie"), btn = $("#race-btn"), res = $("#race-result");
    const sCpu = $("#stat-cpu"), sF = $("#stat-fpga");
    let raf = null;
    function frame(t) {
      const w = (v) => (v / END) * 100 + "%";
      cpu.style.width = w(Math.min(t, CPU_T));
      fpga.style.width = w(Math.min(t, EXEC_T));
      pcie.style.width = w(Math.max(0, Math.min(t - EXEC_T, PCIE_T)));
      sCpu.textContent = `${fx(Math.min(t, CPU_T) * CPU_GHZ, 1)}k cycles · ${fx(Math.min(t, CPU_T), 0)} µs${t >= CPU_T ? " ✔ done" : ""}`;
      sF.textContent = t <= EXEC_T
        ? `${fx(t * FPGA_GHZ, 1)}k cycles · ${fx(t, 0)} µs`
        : `69.1k cycles ✔ · ${fx(EXEC_T, 0)} µs + PCIe ${fx(Math.min(t - EXEC_T, PCIE_T), 0)} µs${t >= END ? " ✔ done" : ""}`;
      if (t >= CPU_T && !res.dataset.cpu) { res.dataset.cpu = 1; res.textContent = "🖥️ The CPU crosses the line first, after 250.9k fast ticks…"; }
      if (t >= END) res.innerHTML = "🏁 The FPGA did <b>3.6× less work</b> but finished <b>3.5× later</b>. That's why the host matters!";
    }
    btn.addEventListener("click", () => {
      cancelAnimationFrame(raf); delete res.dataset.cpu; res.textContent = "";
      if (reduceMotion) { frame(END); return; }
      const t0 = performance.now();
      const loop = (now) => { const t = Math.min(END, (now - t0) / MS_PER_US); frame(t); if (t < END) raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
      btn.textContent = "↻ Race again";
    });
  })();
})();
