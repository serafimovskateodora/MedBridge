// UI helperi: DOM builder, formatiranje, toast, modal, SVG grafikoni
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props && (Array.isArray(props) || props.nodeType || typeof props !== "object")) { kids.unshift(props); props = null; }
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "html") el.innerHTML = v;
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}
export function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

const nf = new Intl.NumberFormat("de-DE");
export const fmt = (n, d = 0) => (n == null || isNaN(n)) ? "n/a" : new Intl.NumberFormat("de-DE", { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
export const eur = (n) => fmt(n) + " EUR";
export const pct = (x, d = 0) => fmt(x * 100, d) + "%";
export const dateMk = (iso) => { try { return new Date(iso).toLocaleDateString("mk-MK", { day: "numeric", month: "short", year: "numeric" }); } catch { return iso; } };

export function toast(msg, err = false) {
  const t = h("div", { class: "toast" + (err ? " err" : ""), role: "status" }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 4200);
}

export function modal(content, { onClose } = {}) {
  const bg = h("div", { class: "modal-bg", role: "dialog", "aria-modal": "true" });
  const box = h("div", { class: "modal" }, content);
  bg.append(box);
  const close = () => { bg.remove(); document.removeEventListener("keydown", esc); onClose && onClose(); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  bg.addEventListener("mousedown", (e) => { if (e.target === bg) close(); });
  document.addEventListener("keydown", esc);
  document.body.append(bg);
  return { close, box };
}

export function sliderField({ label, min, max, step = 1, value, fmtv = (v) => v, onInput }) {
  const out = h("output", null, fmtv(value));
  const inp = h("input", { type: "range", min, max, step, value, "aria-label": label });
  inp.addEventListener("input", () => { out.textContent = fmtv(+inp.value); onInput && onInput(+inp.value); });
  const wrap = h("div", { class: "slider" }, h("div", { class: "top" }, h("span", { class: "lab" }, label), out), inp);
  wrap.get = () => +inp.value;
  wrap.set = (v) => { inp.value = v; out.textContent = fmtv(+v); };
  return wrap;
}

export function badge(text, cls = "line") { return h("span", { class: "badge " + cls }, text); }
export const tierBadge = (t) => t ? badge(t.label, t.key === "red" ? "red" : t.key === "orange" ? "clay" : "blue") : badge("Национален", "line");
export const TIER_COLOR = { red: "#4D0E12", orange: "#A5584A", green: "#A5BCD6" };
export const URG_LABEL = { itno: "Итно", brzo: "Брзо", planirano: "Закажано", samopomosh: "Самопомош" };

export function emptyNote(text) { return h("p", { class: "muted small" }, text); }
export function loading(text = "Се вчитува…") { return h("p", { class: "muted" }, h("span", { class: "spin" }), " ", text); }

export function problemTable(rows, cols = ["Проблем", "Како го решаваме", "Зошто ти користи"]) {
  return h("div", { class: "pst reveal" },
    h("div", { class: "h" }, h("div", null, "№"), ...cols.map(c => h("div", null, c))),
    ...rows.map((r, i) => h("div", { class: "r" },
      h("div", { class: "n" }, String(i + 1).padStart(2, "0")),
      h("div", { class: "p" }, r[0]),
      h("div", { class: "s" }, r[1], r[2] ? h("em", null, r[2]) : null),
      h("div", { class: "b" }, r[3]))));
}

// ---------------------------------------------------------------- SVG
const NS = "http://www.w3.org/2000/svg";
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}

function scale(d0, d1, r0, r1) { return (v) => r0 + (v - d0) / ((d1 - d0) || 1) * (r1 - r0); }
const niceTicks = (lo, hi, n = 5) => { const st = (hi - lo) / n; return Array.from({ length: n + 1 }, (_, i) => lo + st * i); };

/** lineChart: series=[{name,color,points:[[x,y]],dash,width}], bands=[{points:[[x,y0,y1]],color,opacity}] */
export function lineChart({ series = [], bands = [], w = 640, hgt = 320, xlabel = "", ylabel = "", xmin, xmax, ymin, ymax, yfmt = (v) => v, xfmt = (v) => v, xticks, legend = true, annotations = [] }) {
  const m = { l: 56, r: 18, t: 16, b: 46 };
  const allX = [...series.flatMap(a => a.points.map(p => p[0])), ...bands.flatMap(b => b.points.map(p => p[0]))];
  const allY = [...series.flatMap(a => a.points.map(p => p[1])), ...bands.flatMap(b => b.points.flatMap(p => [p[1], p[2]]))];
  const x0 = xmin ?? Math.min(...allX), x1 = xmax ?? Math.max(...allX);
  const y0 = ymin ?? Math.min(0, ...allY), y1 = ymax ?? Math.max(...allY) * 1.05;
  const X = scale(x0, x1, m.l, w - m.r), Y = scale(y0, y1, hgt - m.b, m.t);
  const svg = s("svg", { viewBox: `0 0 ${w} ${hgt}`, class: "chart", role: "img", "aria-label": ylabel + " / " + xlabel });
  niceTicks(y0, y1, 5).forEach(t => {
    svg.append(s("line", { x1: m.l, x2: w - m.r, y1: Y(t), y2: Y(t), class: "grid" }), s("text", { x: m.l - 8, y: Y(t) + 4, "text-anchor": "end" }, yfmt(t)));
  });
  (xticks || niceTicks(x0, x1, Math.min(8, Math.round(x1 - x0)))).forEach(t => svg.append(s("text", { x: X(t), y: hgt - m.b + 18, "text-anchor": "middle" }, xfmt(t))));
  svg.append(s("line", { x1: m.l, x2: w - m.r, y1: hgt - m.b, y2: hgt - m.b, class: "axis" }), s("line", { x1: m.l, x2: m.l, y1: m.t, y2: hgt - m.b, class: "axis" }));
  svg.append(s("text", { x: (m.l + w - m.r) / 2, y: hgt - 6, "text-anchor": "middle" }, xlabel));
  const yl = s("text", { x: 14, y: (m.t + hgt - m.b) / 2, "text-anchor": "middle", transform: `rotate(-90 14 ${(m.t + hgt - m.b) / 2})` }, ylabel); svg.append(yl);
  bands.forEach(b => {
    const top = b.points.map(p => `${X(p[0])},${Y(p[2])}`), bot = b.points.slice().reverse().map(p => `${X(p[0])},${Y(p[1])}`);
    svg.append(s("polygon", { points: [...top, ...bot].join(" "), fill: b.color, opacity: b.opacity ?? .25 }));
  });
  series.forEach(a => {
    const pts = a.points.map(p => `${X(p[0])},${Y(p[1])}`).join(" ");
    svg.append(s("polyline", { points: pts, fill: "none", stroke: a.color, "stroke-width": a.width || 2.5, "stroke-dasharray": a.dash || null, "stroke-linejoin": "round" }));
    if (a.dots) a.points.forEach(p => svg.append(s("circle", { cx: X(p[0]), cy: Y(p[1]), r: 3.5, fill: a.color })));
  });
  annotations.forEach(a => {
    svg.append(s("line", { x1: X(a.x), x2: X(a.x), y1: m.t, y2: hgt - m.b, stroke: a.color || "#231815", "stroke-dasharray": "4 4" }), s("text", { x: X(a.x) + 6, y: m.t + 12, class: "lbl" }, a.text));
  });
  const wrap = h("div", null, svg);
  if (legend && series.length > 1) wrap.append(h("div", { class: "legend", style: { marginTop: "8px" } }, series.map(a => h("span", null, h("i", { style: { background: a.color } }), a.name))));
  return wrap;
}

export function barChart({ items, w = 560, hgt = 260, color = "#4D0E12", yfmt = (v) => v, horizontal = false, max }) {
  const svg = s("svg", { viewBox: `0 0 ${w} ${hgt}`, class: "chart", role: "img" });
  const m = { l: horizontal ? 215 : 40, r: 14, t: 12, b: horizontal ? 24 : 40 };
  const mx = max ?? Math.max(...items.map(i => i.value), 1);
  if (horizontal) {
    const bh = (hgt - m.t - m.b) / items.length;
    items.forEach((it, i) => {
      const y = m.t + i * bh, bw = (w - m.l - m.r) * it.value / mx;
      svg.append(s("text", { x: m.l - 8, y: y + bh / 2 + 4, "text-anchor": "end", class: "lbl" }, it.label),
        s("rect", { x: m.l, y: y + 4, width: Math.max(1, bw), height: bh - 8, fill: it.color || color }),
        s("text", { x: m.l + bw + 6, y: y + bh / 2 + 4 }, yfmt(it.value)));
    });
  } else {
    const bw = (w - m.l - m.r) / items.length;
    niceTicks(0, mx, 4).forEach(t => { const y = hgt - m.b - (hgt - m.t - m.b) * t / mx; svg.append(s("line", { x1: m.l, x2: w - m.r, y1: y, y2: y, class: "grid" }), s("text", { x: m.l - 6, y: y + 4, "text-anchor": "end" }, yfmt(t))); });
    items.forEach((it, i) => {
      const bh = (hgt - m.t - m.b) * it.value / mx, x = m.l + i * bw;
      svg.append(s("rect", { x: x + 3, y: hgt - m.b - bh, width: bw - 6, height: Math.max(0, bh), fill: it.color || color }), s("text", { x: x + bw / 2, y: hgt - m.b + 16, "text-anchor": "middle" }, it.label));
    });
    svg.append(s("line", { x1: m.l, x2: w - m.r, y1: hgt - m.b, y2: hgt - m.b, class: "axis" }));
  }
  return svg;
}

/** diverging bars (prilog na faktori kon skorot) */
export function divergingBars(items, { w = 560, rowH = 30, fmtv = (v) => (v > 0 ? "+" : "") + v.toFixed(2) } = {}) {
  const mx = Math.max(...items.map(i => Math.abs(i.value)), .01);
  const labelW = 200, hgt = items.length * rowH + 10, mid = labelW + (w - labelW) / 2, half = (w - labelW) / 2 - 48;
  const svg = s("svg", { viewBox: `0 0 ${w} ${hgt}`, class: "chart", role: "img" });
  svg.append(s("line", { x1: mid, x2: mid, y1: 0, y2: hgt, class: "axis" }));
  items.forEach((it, i) => {
    const y = i * rowH + 5, len = half * Math.abs(it.value) / mx, pos = it.value >= 0;
    svg.append(s("text", { x: 0, y: y + rowH / 2 + 3, "text-anchor": "start", class: "lbl" }, it.label),
      s("rect", { x: pos ? mid : mid - len, y: y + 5, width: Math.max(1, len), height: rowH - 12, fill: pos ? "#6F8FB5" : "#4D0E12" }),
      s("text", { x: pos ? mid + len + 6 : mid - len - 6, y: y + rowH / 2 + 3, "text-anchor": pos ? "start" : "end" }, fmtv(it.value)));
  });
  return svg;
}

export function gauge(value, { w = 260, label = "скор" } = {}) {
  const r = 100, cx = w / 2, cy = 120, svg = s("svg", { viewBox: `0 0 ${w} 150`, class: "chart", role: "img", "aria-label": `${label} ${value}` });
  const arc = (a0, a1, col, sw) => {
    const p = (a) => [cx + r * Math.cos(Math.PI * (1 - a)), cy - r * Math.sin(Math.PI * (1 - a))];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return s("path", { d: `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`, fill: "none", stroke: col, "stroke-width": sw });
  };
  svg.append(arc(0, 1, "#EBE3AE", 18), arc(0, value / 100, value >= 70 ? "#6F8FB5" : value >= 50 ? "#A5584A" : "#4D0E12", 18));
  svg.append(s("text", { x: cx, y: cy - 8, "text-anchor": "middle", style: "font:600 44px 'Source Serif 4',Georgia,serif;fill:#231815" }, Math.round(value)),
    s("text", { x: cx, y: cy + 16, "text-anchor": "middle" }, "од 100"));
  return svg;
}

export function histogram(counts, edges, { w = 560, hgt = 220, color = "#6F8FB5", compare, compareColor = "#4D0E12" } = {}) {
  const items = counts.map((c, i) => ({ label: edges[i] + "", value: c / counts.reduce((a, b) => a + b, 0), color }));
  const svg = barChart({ items, w, hgt, color, yfmt: (v) => Math.round(v * 100) + "%" });
  if (compare) {
    const tot = compare.reduce((a, b) => a + b, 0), m = { l: 40, r: 14, t: 12, b: 40 }, bw = (w - m.l - m.r) / counts.length;
    const mx = Math.max(...items.map(i => i.value), 1e-9);
    const pts = compare.map((c, i) => `${m.l + i * bw + bw / 2},${hgt - m.b - (hgt - m.t - m.b) * (c / tot) / mx}`).join(" ");
    svg.append(s("polyline", { points: pts, fill: "none", stroke: compareColor, "stroke-width": 2.5 }));
  }
  return svg;
}

export function scatterLine({ points, diag = true, w = 360, hgt = 320, xlabel, ylabel, color = "#4D0E12" }) {
  const m = { l: 48, r: 14, t: 14, b: 44 }, X = scale(0, 1, m.l, w - m.r), Y = scale(0, 1, hgt - m.b, m.t);
  const svg = s("svg", { viewBox: `0 0 ${w} ${hgt}`, class: "chart", role: "img" });
  [0, .25, .5, .75, 1].forEach(t => svg.append(s("line", { x1: m.l, x2: w - m.r, y1: Y(t), y2: Y(t), class: "grid" }), s("text", { x: m.l - 6, y: Y(t) + 4, "text-anchor": "end" }, t), s("text", { x: X(t), y: hgt - m.b + 16, "text-anchor": "middle" }, t)));
  svg.append(s("line", { x1: m.l, x2: w - m.r, y1: hgt - m.b, y2: hgt - m.b, class: "axis" }), s("line", { x1: m.l, x2: m.l, y1: m.t, y2: hgt - m.b, class: "axis" }));
  if (diag) svg.append(s("line", { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: "#6B5A4E", "stroke-dasharray": "5 4" }));
  svg.append(s("polyline", { points: points.map(p => `${X(p[0])},${Y(p[1])}`).join(" "), fill: "none", stroke: color, "stroke-width": 2.5 }));
  points.forEach(p => svg.append(s("circle", { cx: X(p[0]), cy: Y(p[1]), r: 3, fill: color })));
  svg.append(s("text", { x: (m.l + w - m.r) / 2, y: hgt - 6, "text-anchor": "middle" }, xlabel), s("text", { x: 12, y: hgt / 2, "text-anchor": "middle", transform: `rotate(-90 12 ${hgt / 2})` }, ylabel));
  return svg;
}

export function heatTable(labels, matrix) {
  const mx = Math.max(...matrix.flat(), 1);
  const bg = (v) => `rgba(77,14,18,${(0.06 + 0.8 * v / mx).toFixed(2)})`;
  return h("div", { class: "tbl" }, h("table", null,
    h("thead", null, h("tr", null, h("th", null, "реално ↓ / предвидено →"), ...labels.map(l => h("th", { class: "num" }, l)))),
    h("tbody", null, ...matrix.map((row, i) => h("tr", null, h("th", null, labels[i]), ...row.map(v => h("td", { class: "num", style: { background: bg(v), color: v / mx > .5 ? "#F5EFC6" : "#231815" } }, v)))))));
}

export function observe(root = document) {
  const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
  $$(".reveal", root).forEach(el => io.observe(el));
}

export function loginPrompt(role, label, onDone) {
  const names = { student: "студент", professor: "професор", foundation: "фондација" };
  return h("div", { class: "callout blue" },
    h("b", null, "Потребна е најава како " + (names[role] || role) + ". "),
    "Ова е демо: ",
    h("button", { class: "linkbtn", onclick: async () => { const { api } = await import("./api.js"); await api.demo(role); onDone && onDone(); } }, "влези со демо-профил"),
    " (без лозинка, само синтетички податоци).", label ? " " + label : "");
}
