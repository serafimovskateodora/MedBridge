from pathlib import Path
import json
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from fastapi import Depends, HTTPException
from pydantic import BaseModel,Field
from . import db,services
from .data import MUNICIPALITIES

# Synthetic planning scenario only. No real vacancy counts or applicant outcomes.
rng=np.random.default_rng(41)
X=rng.uniform([5,0,5,1,0],[55,50,30,5,1],(2500,5))
density,distance,older,gaps,attrition=X.T
future=np.clip(35*(1-density/55)+distance*.46+older*.6+gaps*3+attrition*10+rng.normal(0,3,len(X)),0,100)
forest=RandomForestRegressor(n_estimators=60,min_samples_leaf=6,random_state=41).fit(X,future)
programs={}
for m in MUNICIPALITIES:
    for j,s in enumerate(m["missing"]):
        key=m["id"]+"-"+str(j)
        turnover=round(float(rng.random()),2)
        features=[m["doctors_per_10k"],m["distance_km"],m["elderly_pct"],len(m["missing"]),turnover]
        risk=round(float(forest.predict([features])[0]),1)
        programs[key]=dict(key=key,city=m["name"],field=s,score=risk,density=features[0],km=features[1],older=features[2],
                           turnover=turnover,goal=12000,seed=int(rng.integers(20,95))*120)
fields=sorted({p["field"] for p in programs.values()})

class Profile(BaseModel):
    subjects:str=Field(min_length=3,max_length=600,pattern=r"\S")
    gpa:float=Field(ge=6,le=10)
    completion:float=Field(gt=0,le=100)
    internships:int=Field(ge=0,le=50)
    projects:int=Field(ge=0,le=50)
    hours:int=Field(ge=0,le=5000)
    year:int=Field(ge=1,le=6)
    cost:int=Field(ge=100,le=100000)
    field:str

class Donation(BaseModel):
    key:str
    amount:int=Field(ge=1,le=12000)

def catalog(c):
    totals=dict(c.execute("SELECT program,SUM(amount) FROM gifts GROUP BY program"))
    used=dict(c.execute("SELECT program,SUM(award) FROM dossiers GROUP BY program"))
    return sorted([dict(p,raised=p["seed"]+totals.get(k,0),available=p["seed"]+totals.get(k,0)-used.get(k,0)) for k,p in programs.items()],key=lambda p:-p["score"])

def estimate(b,c):
    rows=[p for p in catalog(c) if p["field"]==b.field]
    if not rows:
        raise HTTPException(400,"Нема таква програма.")
    parts={"Просек":(b.gpa-6)*7.5,"Положен дел":b.completion*.2,"Пракси":min(b.internships*2,6),
           "Проекти":min(b.projects,4),"Клинички часови":min(10,b.hours/40),"Година":b.year*5/6}
    for p in rows:
        p["need"]=p["score"]/4
        p["points"]=round(sum(parts.values())+p["need"],1)
        p["grant"]=min(round(b.cost*p["points"]/100),p["available"])
    return dict(parts=parts,rows=rows)

def install(app,need):
    with db.connect() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS gifts(id INTEGER PRIMARY KEY,uid INTEGER,program TEXT,amount INTEGER,created TEXT);

        """)
    from .dossiers import attach
    attach(app,need)
    @app.get("/api/fund")
    def fund():
        with db.connect() as c:
            return dict(rows=catalog(c),fields=fields,capacity=json.loads(Path(__file__).parents[1].joinpath('capacity.json').read_text()))
    @app.post("/api/match")
    def match(b:services.Note,u=Depends(need("student"))):
        return services.match(b.text,fields)
    @app.post("/api/estimate")
    def preview(b:Profile,u=Depends(need("student"))):
        with db.connect() as c:
            return estimate(b,c)
    @app.post("/api/gifts")
    def give(b:Donation,u=Depends(need("foundation"))):
        with db.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            row=next((p for p in catalog(c) if p["key"]==b.key),None)
            if not row or row["raised"]+b.amount>row["goal"]:
                raise HTTPException(409,"Износот ја надминува преостанатата цел.")
            ident=c.execute("INSERT INTO gifts(uid,program,amount,created) VALUES(?,?,?,?)",(u["id"],b.key,b.amount,db.now_iso())).lastrowid
            return dict(id=ident)
    @app.get("/api/gifts")
    def history(u=Depends(need("foundation"))):
        with db.connect() as c:
            return [dict(r) for r in c.execute("SELECT * FROM gifts WHERE uid=? ORDER BY id DESC",(u["id"],))]
    @app.get("/api/advisor/{key}")
    def advisor(key:str,u=Depends(need("foundation"))):
        with db.connect() as c:
            p=next((p for p in catalog(c) if p["key"]==key),None)
        if not p:
            raise HTTPException(404)
        facts={k:p[k] for k in ["city","field","km","density","score","raised","goal"]}
        return dict(text=services.chat("qwen4-7","Напиши точно две кратки реченици на македонски за донатор. Објасни ја потребата само според овие измислени податоци. Без ветувања, без пресметки. km е растојание до болница, density се лекари на десет илјади жители, score е индекс на дефицит од 100. "+json.dumps(facts,ensure_ascii=False)))

