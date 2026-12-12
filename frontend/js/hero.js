// Exploded view: proizvodot e podelen na pet sloevi; so skrolanje se razdvojuva pa se "zashtapuva" nazad.
import { h } from "./ui.js";

const SLABS = [
  { key: "data", name: "Податоци", sub: "MIMIC-IV Demo · демо-општини", color: "#231815" },
  { key: "ledger", name: "Фонд", sub: "донации по општина", color: "#4A2E27" },
  { key: "ml", name: "ML слој", sub: "говор · препораки · дефицит", color: "#A5BCD6" },
  { key: "contract", name: "Стипендија", sub: "профил и локални потреби", color: "#4D0E12" },
  { key: "ui", name: "Интерфејс", sub: "студент · професор · фондација", color: "#FBF8E2" },
];

const T = (x, y, t, fill, size = 9, extra = "") => `<text x="${x}" y="${y}" fill="${fill}" font-family="IBM Plex Mono,Consolas,monospace" font-size="${size}" ${extra}>${t}</text>`;

function face(key) {
  const w = 400, hh = 250;
  const open = `<svg viewBox="0 0 ${w} ${hh}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">`;
  if (key === "data") {
    let rows = "";
    for (let i = 0; i < 9; i++) rows += `<line x1="16" x2="384" y1="${52 + i * 20}" y2="${52 + i * 20}" stroke="#F5EFC6" stroke-opacity=".22"/>`;
    const dots = Array.from({ length: 27 }, (_, i) => `<rect x="${24 + (i % 9) * 40}" y="${60 + Math.floor(i / 9) * 60}" width="${14 + (i * 7) % 22}" height="6" fill="${i % 4 === 0 ? "#A5BCD6" : "#F5EFC6"}" opacity=".85"/>`).join("");
    return open + `<rect width="400" height="250" fill="#231815"/>` + rows + dots + T(14, 22, "01 · ПОДАТОЦИ", "#A5BCD6", 10, 'letter-spacing="2"') + T(14, 236, "општини · лекари · приеми · синтетички студенти", "#F5EFC6", 9) + `</svg>`;
  }
  if (key === "ledger") {
    let b = "";
    for (let i = 0; i < 4; i++) {
      const x = 18 + i * 92;
      b += `<rect x="${x}" y="70" width="78" height="110" fill="none" stroke="#F5EFC6" stroke-width="1.5"/>` + T(x + 8, 90, "#" + (257 + i), "#A5BCD6", 10) + T(x + 8, 112, "0x" + ["9f3c", "b42a", "1d07", "e5a1"][i], "#F5EFC6", 9) + T(x + 8, 130, "prev:" + ["0000", "9f3c", "b42a", "1d07"][i], "#F5EFC6", 8, 'opacity=".6"') + `<rect x="${x + 8}" y="150" width="${30 + i * 8}" height="5" fill="#A5BCD6"/>` + (i < 3 ? `<line x1="${x + 78}" x2="${x + 92}" y1="125" y2="125" stroke="#A5BCD6" stroke-width="2"/>` : "");
    }
    return open + `<rect width="400" height="250" fill="#4A2E27"/>` + b + T(14, 22, "02 · ФОНД", "#A5BCD6", 10, 'letter-spacing="2"') + T(14, 236, "секоја донација има избрана намена", "#F5EFC6", 9) + `</svg>`;
  }
  if (key === "ml") {
    const bars = [8, 14, 30, 52, 88, 120, 96, 60, 30, 12].map((v, i) => `<rect x="${24 + i * 24}" y="${190 - v}" width="20" height="${v}" fill="#231815" opacity="${i === 7 ? 1 : .75}"/>`).join("");
    return open + `<rect width="400" height="250" fill="#A5BCD6"/>` + bars + `<path d="M24 186 C 90 186 130 140 190 96 S 290 92 340 150" fill="none" stroke="#4D0E12" stroke-width="2.5"/>` + T(14, 22, "03 · ML СЛОЈ", "#231815", 10, 'letter-spacing="2"') + T(300, 52, "скор 82", "#4D0E12", 16, 'font-weight="600"') + T(14, 236, "Whisper · Qwen4 · Random Forest", "#231815", 9) + `</svg>`;
  }
  if (key === "contract") {
    const lines = ["01  Положени предмети", "02  Клиничка практика", "03  Избор на специјалност","04  Дефицит по општина","05  Професорска препорака","06  Одлука на фондацијата"];
    return open + `<rect width="400" height="250" fill="#4D0E12"/>` + lines.map((l, i) => T(20, 64 + i * 24, l.replace(/ /g, "&#160;"), i % 3 === 0 ? "#A5BCD6" : "#F5EFC6", 12)).join("") + T(14, 22, "04 · СТИПЕНДИЈА", "#A5BCD6", 10, 'letter-spacing="2"') + T(14, 236, "правилата се јавни и проверливи", "#F5EFC6", 9) + `</svg>`;
  }
  const cols = [["#4D0E12", "студент"], ["#6F8FB5", "професор"], ["#4A2E27", "фондација"]].map((c, i) => {
    const x = 18 + i * 124;
    return `<rect x="${x}" y="56" width="114" height="150" fill="#F5EFC6" stroke="#231815"/><rect x="${x}" y="56" width="114" height="22" fill="${c[0]}"/>` + T(x + 8, 71, c[1], "#FBF8E2", 10) + `<rect x="${x + 8}" y="92" width="70" height="6" fill="#231815" opacity=".8"/><rect x="${x + 8}" y="108" width="94" height="6" fill="#231815" opacity=".35"/><rect x="${x + 8}" y="124" width="84" height="6" fill="#231815" opacity=".35"/><rect x="${x + 8}" y="150" width="${40 + i * 14}" height="34" fill="${c[0]}" opacity=".85"/>`;
  }).join("");
  return open + `<rect width="400" height="250" fill="#FBF8E2"/>` + cols + T(14, 22, "05 · ИНТЕРФЕЈС", "#4D0E12", 10, 'letter-spacing="2"') + T(14, 236, "три улоги, еден тек на парите и грижата", "#4A2E27", 9) + `</svg>`;
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const outBack = (t) => { const c1 = .8, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

export function buildHero() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stack = h("div", { class: "stack3d", "aria-hidden": "true" });
  const slabs = SLABS.map((sl) => {
    const d = h("div", { class: "slab", style: { background: sl.color }, html: face(sl.key) });
    stack.append(d);
    return d;
  });
  const labels = h("div", { class: "hero-labels", "aria-hidden": "true" });
  const labelEls = SLABS.map((sl) => {
    const el = h("div", { class: "hlabel" }, h("i"), h("div", null, sl.name, h("small", null, sl.sub)));
    labels.append(el);
    return el;
  });
  const phase = h("div", { class: "hero-phase" });
  const bar = h("div", { class: "hero-bar" }, h("i"));
  const view = h("div", { class: "hero-view" }, stack, labels);
  const copy = h("div", { class: "hero-copy" },
    h("div", { class: "eyebrow" }, "Менторство · дијаспора · стипендии"),
    h("h1", null, "Лекар таму каде што е ", h("em", null, "најпотребен.")),
    h("p", { class: "lead" }, "Дијаспората финансира специјализации во општините каде што недостигаат лекари. Студентите поднесуваат пријави, професорите даваат препораки, а фондацијата избира кого да поддржи."),
    h("div", { class: "row", style: { marginTop: "26px" } },
      h("a", { class: "btn red", href: "#/student" }, "Јас сум студент-лекар"),
      h("a", { class: "btn line", href: "#/professor" }, "Јас сум професор"),
      h("a", { class: "btn line", href: "#/foundation" }, "Фондација и донации")),
    h("div", { class: "hero-meta" },
      h("span", null, h("b", null, "20"), "општини во радарот"),
      h("span", null, h("b", null, "3"), "поврзани улоги"),
      h("span", null, h("b", null, "МК"), "гласовна препорака")));
  const cap = h("div", { class: "hero-cap" }, h("div", null, phase, bar), h("div", { class: "scrollhint" }, "скролај"));
  const stage = h("div", { class: "hero-stage" }, copy, view, cap);
  const track = h("section", { class: "hero-track", style: reduce ? { height: "auto" } : null }, stage);

  let mx = .5, raf = 0;
  const GAP = 98;
  function render() {
    raf = 0;
    const rect = track.getBoundingClientRect();
    const total = Math.max(1, track.offsetHeight - innerHeight);
    const p = reduce ? .5 : clamp(-rect.top / total);
    let e, txt;
    if (reduce) { e = .35; txt = "Една платформа"; }
    else if (p < .30) { e = lerp(.9, 1.4, inOut(p / .30)); txt = "<b>01</b> / пет слоја, секој со своја задача"; }
    else if (p < .46) { const t = (p - .30) / .16; e = Math.max(-.05, 1.4 * (1 - outBack(t))); txt = "<b>02</b> / ги спојуваме"; }
    else { e = 0; txt = "<b>03</b> / една платформа: студент, професор, фондација"; }
    const rz = -38 + (reduce ? 0 : 16 * inOut(clamp(p / .9))) + (mx - .5) * 8;
    stack.style.transform = `rotateX(62deg) rotateZ(${rz}deg) scale(${innerWidth < 960 ? .46 : 1})`;
    slabs.forEach((d, i) => { d.style.transform = `translateZ(${(i - 2) * GAP * e}px)`; });
    const vh = view.clientHeight, cy = vh / 2;
    labelEls.forEach((el, i) => {
      const z = (i - 2) * GAP * e;
      el.style.top = (cy - z * .86 + 8) + "px";
      const o = clamp((e - .12) * 3);
      el.style.setProperty("--o", o);
      el.querySelector("i").style.setProperty("--w", (50 + 36 * clamp(e)) + "px");
    });
    phase.innerHTML = txt;
    bar.firstChild.style.width = (p * 100) + "%";
  }
  const req = () => { if (!raf) raf = requestAnimationFrame(render); };
  const onMove = (ev) => { mx = ev.clientX / innerWidth; req(); };
  addEventListener("scroll", req, { passive: true });
  addEventListener("resize", req);
  addEventListener("mousemove", onMove, { passive: true });
  requestAnimationFrame(render);
  return { el: track, destroy() { removeEventListener("scroll", req); removeEventListener("resize", req); removeEventListener("mousemove", onMove); } };
}
