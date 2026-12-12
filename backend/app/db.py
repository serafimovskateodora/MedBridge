import hashlib
import hmac
import json
import os
import random
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

DB_PATH = os.environ.get("MEDBRIDGE_DB", os.path.join(os.path.dirname(os.path.dirname(__file__)), "scholar.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, role TEXT, salt TEXT, pw_hash TEXT,
  profile TEXT DEFAULT '{}', created TEXT);
"""

def _load_secret():
    if os.environ.get("MEDBRIDGE_SECRET"):
        return os.environ["MEDBRIDGE_SECRET"]
    p = os.path.join(os.path.dirname(DB_PATH), ".secret")
    if os.path.exists(p):
        return open(p).read().strip()
    s = secrets.token_hex(32)
    open(p, "w").write(s)
    return s


SECRET = _load_secret()


def connect():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def now_iso():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def hash_pw(password: str, salt: str | None = None):
    salt = salt or secrets.token_hex(8)
    h = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120_000).hex()
    return salt, h


def make_token(user_id: int, role: str, ttl_h: int = 12) -> str:
    import base64
    exp = int((datetime.now(timezone.utc) + timedelta(hours=ttl_h)).timestamp())
    body = base64.urlsafe_b64encode(json.dumps(dict(uid=user_id, role=role, exp=exp)).encode()).decode().rstrip("=")
    sig = hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def read_token(token: str):
    import base64
    try:
        body, sig = token.split(".")
        if not hmac.compare_digest(sig, hmac.new(SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()):
            return None
        data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if data["exp"] < datetime.now(timezone.utc).timestamp():
            return None
        return data
    except Exception:
        return None


# ------------------------------------------------------------------ init + seed
def init_db():
    conn = connect()
    conn.executescript(SCHEMA)
    if conn.execute("SELECT COUNT(*) c FROM users").fetchone()["c"] == 0:
        seed(conn)
    conn.commit()
    return conn


def seed(conn):
    for role in ['student','professor','foundation']:
        salt,h=hash_pw(secrets.token_hex(24))
        conn.execute("INSERT INTO users(email,name,role,salt,pw_hash,created) VALUES(?,?,?,?,?,?)",
                     (role+'@demo.medbridge.mk',{"professor":"Проф. Мила Стојановска","student":"Демо студент","foundation":"Фондација"}[role],role,salt,h,now_iso()))
