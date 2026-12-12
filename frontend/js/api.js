// Tanok API sloj + sostojba na sesijata (token vo sessionStorage: "neophodno", se brishe so zatvoranje na prebaruvachot)
const TOKEN_KEY = "mb_token";
const USER_KEY = "mb_user";
const listeners = new Set();

export const session = {
  get token() { return sessionStorage.getItem(TOKEN_KEY); },
  get user() { try { return JSON.parse(sessionStorage.getItem(USER_KEY)); } catch { return null; } },
  set(token, user) { sessionStorage.setItem(TOKEN_KEY, token); sessionStorage.setItem(USER_KEY, JSON.stringify(user)); listeners.forEach(f => f()); },
  clear() { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(USER_KEY); listeners.forEach(f => f()); },
  onChange(f) { listeners.add(f); },
};

async function call(method, path, body) {
  const headers = { "Content-Type": "application/json" };
  if (session.token) headers.Authorization = "Bearer " + session.token;
  const res = await fetch("/api" + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* prazen odgovor */ }
  if (!res.ok) {
    if (res.status === 401) session.clear();
    let msg = data && data.detail;
    if (Array.isArray(msg)) msg = msg.map(m => (m.loc ? m.loc.slice(1).join(".") + ": " : "") + m.msg).join("; ");
    const err = new Error(msg || "Грешка (" + res.status + ")");
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => call("GET", p),
  post: (p, b) => call("POST", p, b || {}),
  demo: async (role) => { const r = await call("POST", "/auth/demo/" + role); session.set(r.token, r.user); return r.user; },
  login: async (email, password) => { const r = await call("POST", "/auth/login", { email, password }); session.set(r.token, r.user); return r.user; },
  register: async (b) => { const r = await call("POST", "/auth/register", b); session.set(r.token, r.user); return r.user; },
};
