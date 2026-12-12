import {programView} from "./programs.js";
import { h, $, clear, modal, toast, observe } from "./ui.js";
import { api, session } from "./api.js";
const workspace=i=>async()=>({title:"Програми",default:()=>programView(i)});
const ROUTES = {
  "/regions":workspace(0), "/clinic":workspace(1), "/apply":workspace(2), "/review":workspace(3), "/support":workspace(4),
  "/": () => import("./views/home.js"),
  "/student": () => import("./views/student.js"),
  "/professor": () => import("./views/professor.js"),
  "/foundation": () => import("./views/foundation.js")
};
const NAV = [["/", "Почетна"], ["/student", "Студент"], ["/professor", "Професор"], ["/foundation", "Фондација"], ["/clinic","Установа"], ["/regions","Региони"]];
const ROLE_NAME = { student: "студент", professor: "професор", foundation: "фондација" };

function path() { return (location.hash.replace(/^#/, "") || "/").split("?")[0]; }

function renderNav() {
  const p = path();
  const u = session.user;
  const links = h("nav", { class: "nav-links", id: "navlinks", "aria-label": "Главна навигација" },
    NAV.map(([href, label]) => h("a", { href: "#" + href, class: p === href ? "on" : "", onclick: () => $("#navlinks").classList.remove("open") }, label)),
    u ? h("div", { class: "nav-user" }, h("span", { class: "badge blue" }, ROLE_NAME[u.role] || u.role), h("button", { class: "btn line sm", onclick: () => { session.clear(); toast("Одјавен си."); route(); } }, "Одјава"))
      : h("button", { class: "btn sm red", onclick: () => openAuth() }, "Најава / демо"));
  const bar = h("div", { class: "wrap nav-in" },
    h("a", { class: "brand", href: "#/", "aria-label": "MedBridge МК почетна" },
      h("svg", { width: 30, height: 30, viewBox: "0 0 32 32", html: '<rect width="32" height="32" fill="#4D0E12"/><path d="M4 22 Q16 4 28 22" stroke="#F5EFC6" stroke-width="3" fill="none"/><rect x="14" y="14" width="4" height="12" fill="#F5EFC6"/>' }),
      "MedBridge", h("small", null, "МК")),
    h("button", { class: "burger", "aria-label": "Мени", onclick: () => $("#navlinks").classList.toggle("open") }, "☰"),
    links);
  clear($("#nav")).append(bar);
}

function renderFooter() {
  clear($("#footer")).append(h("div", { class: "wrap" },
    h("div", { class: "grid g4" },
      h("div", null, h("h4", null, "MedBridge МК"), h("p", { class: "small", style: { color: "#CFC5A8" } }, "Дијаспората поддржува специјализации во општини каде што недостигаат лекари.")),
      h("div", null, h("h4", null, "Интерфејси"), h("ul", null, ...NAV.slice(1, 6).map(([a, l]) => h("li", null, h("a", { href: "#" + a }, l))))),
      h("div",null,h("h4",null,"Приватност"),"Само синтетички или анонимизирани примери. Демо-профилите се заеднички и улогите се избираат слободно."),
      h("div",null,h("h4",null,"Везилка"),"Говор, документи и јазична анализа преку LiteLLM.")),
    h("div",{class:"disclaimer"},"Региони според ИЈЗ 2024 · Симулирани програми. Симулација без наплата, реална исплата или договор.")));
}
export function openAuth(role) {
  let mode = "demo";
  const body = h("div");
  const m = modal(body);
  const draw = () => {
    clear(body);
    const seg = h("div", { class: "seg", style: { marginBottom: "18px" } }, ["demo", "login", "register"].map(k => h("button", { class: mode === k ? "on" : "", onclick: () => { mode = k; draw(); } }, { demo: "Демо-профил", login: "Најава", register: "Регистрација" }[k])));
    body.append(h("h3", null, "Пристап"), seg);
    if (mode === "demo") {
      body.append(h("p", { class: "small muted" }, "Избери улога. Нема лозинка, податоците се синтетички."),
        h("div", { class: "stack" }, Object.entries(ROLE_NAME).map(([r, n]) => h("button", { class: "btn " + (r === role ? "red" : "line"), style: { width: "100%", justifyContent: "space-between" }, onclick: async () => { try { await api.demo(r); m.close(); toast("Влезе како " + n); location.hash="#/"+r; route(); } catch (e) { toast(e.message, true); } } }, "Влез како " + n, h("span", null, "→")))));
    } else {
      const f = { email: h("input", { type: "email", autocomplete: "email", required: true }), password: h("input", { type: "password", autocomplete: mode === "login" ? "current-password" : "new-password", minlength: 8 }), name: h("input", { type: "text", autocomplete: "name" }), role: h("select", null, ["student", "professor", "foundation"].map(r => h("option", { value: r }, ROLE_NAME[r]))) };
      const err = h("p", { class: "small", style: { color: "#4D0E12" } });
      body.append(h("form", { class: "stack", onsubmit: async (e) => {
        e.preventDefault();
        try {
          if (mode === "login") await api.login(f.email.value, f.password.value);
          else await api.register({ email: f.email.value, password: f.password.value, name: f.name.value, role: f.role.value });
          m.close(); toast("Успешна најава"); location.hash="#/"+session.user.role; route();
        } catch (ex) { err.textContent = ex.message; }
      } },
        mode === "register" ? h("div", { class: "field" }, h("label", null, "Име"), f.name) : null,
        h("div", { class: "field" }, h("label", null, "Е-пошта"), f.email),
        h("div", { class: "field" }, h("label", null, "Лозинка (минимум 8 знаци)"), f.password),
        mode === "register" ? h("div", { class: "field" }, h("label", null, "Улога"), f.role) : null,
        err, h("button", { class: "btn red", type: "submit" }, mode === "login" ? "Најави се" : "Креирај профил"),
        h("p", { class: "small muted" }, "Лозинките се чуваат како PBKDF2 хеш.")));
    }
  };
  draw();
}

let cleanup = null, revision = 0;
export async function route() {
  const request = ++revision;
  const p = path();
  const loader = ROUTES[p] || ROUTES["/"];
  renderNav();
  const main = $("#main");
  if (cleanup) { try { cleanup(); } catch { /* */ } cleanup = null; }
  clear(main).append(h("div", { class: "wrap", style: { padding: "80px 28px" } }, h("p", { class: "muted" }, "Се вчитува…")));
  try {
    const mod = await loader();
    if(request !== revision || p !== path()) return;
    const view = await mod.default({ navigate: (to) => { location.hash = "#" + to; }, refresh: route });
    if(request !== revision || p !== path()){ view.destroy?.(); return; }
    clear(main);
    main.append(view.el || view);
    cleanup = view.destroy || null;
    observe(main);
    window.scrollTo(0, 0);
    document.title = (mod.title ? mod.title + " · " : "") + "MedBridge МК";
  } catch (e) {
    if(request !== revision || p !== path()) return;
    console.error(e);
    clear(main).append(h("div", { class: "wrap", style: { padding: "80px 28px" } }, h("h2", null, "Грешка"), h("p", null, e.message)));
  }
}

session.onChange(renderNav);
addEventListener("hashchange", route);
renderFooter();
route();

