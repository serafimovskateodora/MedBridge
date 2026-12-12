"""Application snapshots, addressed review requests and atomic demo awards."""
import base64
import json
import secrets
from typing import Literal
from fastapi import Depends, HTTPException
from pydantic import BaseModel, Field
from . import db, services
from .fund import Profile, catalog, estimate, programs

class Application(Profile):
    professor: int = Field(gt=0)

class Feedback(BaseModel):
    text: str = Field(min_length=10,max_length=2000)
    verdict: Literal["Силно препорачувам","Препорачувам","Со резерва","Не препорачувам"]

class Decision(BaseModel):
    amount: int = Field(strict=True,gt=0,le=12000)
    version: int = Field(ge=0)

def professor(c,pid):
    if not c.execute("SELECT 1 FROM users WHERE role='professor' AND id=?",(pid,)).fetchone():
        raise HTTPException(404,"Непознат професор.")

def create(c,uid,key,b):
    professor(c,b.professor)
    row=next((r for r in estimate(b,c)["rows"] if r["key"]==key),None)
    if not row:
        raise HTTPException(400,"Невалидна програма.")
    old=c.execute("SELECT * FROM dossiers WHERE uid=? AND active=1",(uid,)).fetchone()
    if old and old["award"]:
        raise HTTPException(409,"За оваа пријава веќе има доделена стипендија.")
    profile=b.model_dump_json(exclude={"professor"})
    if old and profile==old["profile"] and old["program"]==key:
        raise HTTPException(409,"Истата пријава е веќе поднесена. За друг професор користи го досието.")
    c.execute("UPDATE dossiers SET active=0 WHERE uid=?",(uid,))
    c.execute("UPDATE users SET profile=? WHERE id=?",(profile,uid))
    did=c.execute("INSERT INTO dossiers(uid,program,profile,proposed,points,created) VALUES(?,?,?,?,?,?)",
                  (uid,key,profile,row["grant"],row["points"],db.now_iso())).lastrowid
    c.execute("INSERT INTO reviews(did,pid,requested) VALUES(?,?,?)",(did,b.professor,db.now_iso()))
    return did

def view(c,d,balances,only=None):
    result=dict(d)
    result.pop("officer")
    result["profile"]=json.loads(d["profile"])
    p=balances[d["program"]]
    result.update(city=p["city"],field=p["field"],available=p["available"],score=p["score"])
    result["reviews"]=[dict(r) for r in c.execute("""
        SELECT r.pid,u.name,r.requested,r.text,r.verdict,r.signed FROM reviews r
        JOIN users u ON u.id=r.pid WHERE r.did=? ORDER BY requested,pid
    """,(d["id"],)) if only is None or r["pid"]==only]
    return result

def balances(c):
    return {r["key"]:r for r in catalog(c)}

def examples(c):
    if c.execute("SELECT 1 FROM dossiers").fetchone():
        return
    pid=c.execute("SELECT id FROM users WHERE email='professor@demo.medbridge.mk'").fetchone()[0]
    for i,(key,avg,subjects,comment) in enumerate([
        ("debar-2",9.4,"Анатомија 10, Патологија 9, Онкологија 10","На вежбите внимателно ги анализира наодите и јасно го образложува секој заклучок. Самостојно подготви два приказа на случаи."),
        ("debar-2",8.9,"Хистологија 8, Интерна медицина 9, Онкологија 9","Одлично соработува во тим. Покажува особен интерес за превентивните прегледи во помалите општини."),
        ("kratovo-3",9.1,"Педијатрија 10, Физиологија 9",None)
    ]):
        salt,h=db.hash_pw(secrets.token_hex(24))
        uid=c.execute("INSERT INTO users(email,name,role,salt,pw_hash,created) VALUES(?,?,?,?,?,?)",
                      (f"example{i}@demo.medbridge.mk","Пример "+str(i+1),"student",salt,h,db.now_iso())).lastrowid
        b=Application(subjects=subjects,gpa=avg,completion=95-i,internships=2+i,projects=3,
                      hours=360-i*20,year=6,cost=9000,field=programs[key]["field"],professor=pid)
        did=create(c,uid,key,b)
        if comment:
            c.execute("UPDATE reviews SET text=?,verdict=?,signed=? WHERE did=?",
                      (comment,"Препорачувам" if i else "Силно препорачувам",db.now_iso(),did))

def attach(app,need):
    with db.connect() as c:
        c.executescript("""
            CREATE TABLE IF NOT EXISTS dossiers(
                id INTEGER PRIMARY KEY,uid INTEGER,program TEXT,profile TEXT,proposed INTEGER,
                points REAL,created TEXT,active INTEGER DEFAULT 1,award INTEGER DEFAULT 0,
                officer INTEGER,approved TEXT,version INTEGER DEFAULT 0);
            CREATE UNIQUE INDEX IF NOT EXISTS current_dossier ON dossiers(uid) WHERE active=1;
            CREATE TABLE IF NOT EXISTS reviews(
                did INTEGER,pid INTEGER,requested TEXT,text TEXT,verdict TEXT,signed TEXT,PRIMARY KEY(did,pid));
        """)
        examples(c)

    @app.get("/api/professors")
    def professors(u=Depends(need("student"))):
        with db.connect() as c:
            return [dict(r) for r in c.execute("SELECT id,name FROM users WHERE role='professor' ORDER BY id")]

    @app.post("/api/apply/{key}")
    def apply(key:str,b:Application,u=Depends(need("student"))):
        with db.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            did=create(c,u["id"],key,b)
            return {"id":did}

    @app.get("/api/dossiers")
    def dossiers(u=Depends(need("student","professor","foundation"))):
        with db.connect() as c:
            c.execute("BEGIN")
            funds=balances(c)
            sql="SELECT * FROM dossiers WHERE active=1"
            args=()
            only=None
            if u["role"]=="student":
                sql+=" AND uid=?"
                args=(u["id"],)
            if u["role"]=="professor":
                sql+=" AND id IN (SELECT did FROM reviews WHERE pid=?)"
                only=u["id"]
                args=(only,)
            return [view(c,d,funds,only) for d in c.execute(sql+" ORDER BY id DESC",args)]

    @app.post("/api/dossiers/{did}/ask/{pid}")
    def ask(did:int,pid:int,u=Depends(need("student"))):
        with db.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            professor(c,pid)
            if not c.execute("SELECT 1 FROM dossiers WHERE id=? AND active=1 AND uid=? AND award=0",(did,u["id"])).fetchone():
                raise HTTPException(403,"Недостапна пријава.")
            if not c.execute("INSERT OR IGNORE INTO reviews(did,pid,requested) VALUES(?,?,?)",(did,pid,db.now_iso())).rowcount:
                raise HTTPException(409,"Веќе е побарано мислење од овој професор.")
            c.execute("UPDATE dossiers SET version=version+1 WHERE id=?",(did,))
            return {"ok":True}

    @app.post("/api/dossiers/{did}/feedback")
    def feedback(did:int,b:Feedback,u=Depends(need("professor"))):
        if len(b.text.strip())<10:
            raise HTTPException(400,"Внеси подетално мислење.")
        with db.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            changed=c.execute("""UPDATE reviews SET text=?,verdict=?,signed=?
                WHERE did=? AND pid=? AND signed IS NULL AND EXISTS
                (SELECT 1 FROM dossiers WHERE id=? AND active=1 AND award=0)""",
                (b.text.strip(),b.verdict,db.now_iso(),did,u["id"],did)).rowcount
            if not changed:
                raise HTTPException(409,"Барањето е затворено или не е наменето за тебе.")
            c.execute("UPDATE dossiers SET version=version+1 WHERE id=?",(did,))
            return {"ok":True}

    @app.post("/api/dossiers/{did}/award")
    def award(did:int,b:Decision,u=Depends(need("foundation"))):
        with db.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            d=c.execute("SELECT * FROM dossiers WHERE id=? AND active=1",(did,)).fetchone()
            if not d or d["award"] or b.version!=d["version"]:
                raise HTTPException(409,"Досието е изменето или финансирано. Освежи ја листата.")
            if not c.execute("SELECT 1 FROM reviews WHERE did=? AND signed IS NOT NULL",(did,)).fetchone():
                raise HTTPException(409,"Потребно е потврдено мислење од професор.")
            limit=min(json.loads(d["profile"])["cost"],balances(c)[d["program"]]["available"])
            if b.amount>limit:
                raise HTTPException(409,f"Достапни се најмногу {limit} €. Освежи ја листата.")
            c.execute("UPDATE dossiers SET award=?,officer=?,approved=? WHERE id=?",(b.amount,u["id"],db.now_iso(),did))
            return {"amount":b.amount}

    @app.get("/api/dossiers/{did}/listen/{pid}")
    def listen(did:int,pid:int,u=Depends(need("student","professor","foundation"))):
        with db.connect() as c:
            r=c.execute("""SELECT d.uid,r.text FROM dossiers d JOIN reviews r ON d.id=r.did
                WHERE d.id=? AND r.pid=? AND d.active=1 AND r.signed IS NOT NULL""",(did,pid)).fetchone()
            if not r or (u["role"]=="student" and r["uid"]!=u["id"]) or (u["role"]=="professor" and pid!=u["id"]):
                raise HTTPException(403,"Недостапно мислење.")
            text=r["text"]
        audio=services.call("audio/speech",dict(model="omnivoice",voice="",input=text))
        return {"data":"data:audio/wav;base64,"+base64.b64encode(audio).decode()}

