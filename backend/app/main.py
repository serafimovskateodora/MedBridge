"""MedBridge MK: FastAPI backend (API + staticki frontend)."""
import json
import os
import time
from collections import defaultdict, deque
from datetime import date, datetime, timedelta

import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import db

from .services import router

app = FastAPI(title="MedBridge MK API", version="1.0")
CONN = db.init_db()

FRONTEND = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend")

# ------------------------------------------------------------------ bezbednost: zaglavija i limit na baranja
_hits: dict[str, deque] = defaultdict(deque)


@app.middleware("http")
async def security(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        ip = request.client.host if request.client else "x"
        q = _hits[ip]
        now = time.time()
        while q and now - q[0] > 60:
            q.popleft()
        q.append(now)
        if len(q) > 240:
            return JSONResponse({"detail": "Премногу барања. Обиди се повторно за минута."}, status_code=429)
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(self), geolocation=()"
    resp.headers["Content-Security-Policy"] = ("default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                                               "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; media-src 'self' blob: data:")
    if request.url.path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


# ------------------------------------------------------------------ avtentikacija
class RegisterIn(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=8, max_length=100)
    name: str = Field(min_length=2, max_length=80)
    role: str


class LoginIn(BaseModel):
    email: str
    password: str


def user_out(u):
    return dict(id=u["id"], name=u["name"], role=u["role"], email=u["email"], profile=json.loads(u["profile"] or "{}"))


def current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Потребна е најава")
    data = db.read_token(authorization[7:])
    if not data:
        raise HTTPException(401, "Сесијата истече")
    u = CONN.execute("SELECT * FROM users WHERE id=?", (data["uid"],)).fetchone()
    if not u:
        raise HTTPException(401, "Непознат корисник")
    return u


def optional_user(authorization: str | None = Header(default=None)):
    try:
        return current_user(authorization)
    except HTTPException:
        return None


def need(*roles):
    def dep(u=Depends(current_user)):
        if u["role"] not in roles:
            raise HTTPException(403, "Оваа функција не е достапна за вашата улога")
        return u
    return dep


@app.post("/api/auth/register")
def register(b: RegisterIn):
    if b.role not in ("student", "professor", "foundation"):
        raise HTTPException(400, "Непозната улога")
    if "@" not in b.email:
        raise HTTPException(400, "Невалидна е-пошта")
    if CONN.execute("SELECT 1 FROM users WHERE email=?", (b.email.lower(),)).fetchone():
        raise HTTPException(409, "Е-поштата е веќе регистрирана")
    salt, h = db.hash_pw(b.password)
    cur = CONN.execute("INSERT INTO users(email,name,role,salt,pw_hash,created) VALUES(?,?,?,?,?,?)",
                       (b.email.lower(), b.name.strip(), b.role, salt, h, db.now_iso()))
    CONN.commit()
    u = CONN.execute("SELECT * FROM users WHERE id=?", (cur.lastrowid,)).fetchone()
    return dict(token=db.make_token(u["id"], u["role"]), user=user_out(u))


@app.post("/api/auth/login")
def login(b: LoginIn):
    u = CONN.execute("SELECT * FROM users WHERE email=?", (b.email.lower(),)).fetchone()
    if not u:
        raise HTTPException(401, "Погрешна е-пошта или лозинка")
    _, h = db.hash_pw(b.password, u["salt"])
    if h != u["pw_hash"]:
        raise HTTPException(401, "Погрешна е-пошта или лозинка")
    return dict(token=db.make_token(u["id"], u["role"]), user=user_out(u))


@app.post("/api/auth/demo/{role}")
def demo_login(role: str):
    if role not in ("student","professor","foundation"):
        raise HTTPException(404,"Непозната улога")
    u = CONN.execute("SELECT * FROM users WHERE email=?", (f"{role}@demo.medbridge.mk",)).fetchone()
    if not u:
        raise HTTPException(404, "Непозната улога")
    return dict(token=db.make_token(u["id"], u["role"]), user=user_out(u), demo=True)


@app.get("/api/auth/me")
def me(u=Depends(current_user)):
    return user_out(u)


# ------------------------------------------------------------------ radar
app.mount("/css", StaticFiles(directory=os.path.join(FRONTEND, "css")), name="css")
app.mount("/js", StaticFiles(directory=os.path.join(FRONTEND, "js")), name="js")


@app.get("/")
def index():
    return FileResponse(os.path.join(FRONTEND,"index.html"))

from .bridge import router as bridge_router
app.include_router(bridge_router)

@app.get("/classic")
def classic():
    return FileResponse(os.path.join(FRONTEND, "index.html"))
app.include_router(router,dependencies=[Depends(current_user)])
from .fund import install
install(app, need)

