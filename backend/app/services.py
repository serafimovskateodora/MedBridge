"""Server-only Vezilka gateway. No user account fields are sent."""
import time
from urllib.error import HTTPError
import base64, json, os, re, uuid
from urllib.request import Request, urlopen
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Literal
import numpy as np


router=APIRouter(prefix="/api")
BASE="https://litellm.vezilka.ai/v1/"

from threading import Lock
_queue=Lock()
def call(path,body,mime="application/json"):
    with _queue:
        return _send(path,body,mime)

def _send(path,body,mime="application/json"):
    key=os.getenv("VEZILKA_KEY")
    if not key:
        raise HTTPException(503,"Нема конфигуриран клуч за Везилка.")
    data=body if isinstance(body,bytes) else json.dumps(body,ensure_ascii=False).encode()
    req=Request(BASE+path,data,{"Content-Type":mime,"Authorization":"Bearer "+key})
    for attempt in range(3):
        try:
            with urlopen(req,timeout=28) as resp:
                result=resp.read()
                return result if path=="audio/speech" else json.loads(result)
        except HTTPError as err:
            if err.code not in (429, 500, 502, 503, 504):
                break
        except (TimeoutError, OSError, ValueError):
            break
        if attempt<2:
            time.sleep(attempt+1)
    raise HTTPException(503,"Моделот е недостапен. Обиди се повторно.") from None

def chat(model,content):
    p=dict(model=model,messages=[dict(role="user",content=content)],temperature=0)
    if model=="gliner-ner":
        p.pop("temperature")
    if model=="qwen4-7":
        p.update(chat_template_kwargs={"enable_thinking":False},max_tokens=350)
    return call("chat/completions",p)["choices"][0]["message"]["content"].strip()

def check(text):
    if re.search(r'@|(?:\d[ .+/-]*){7}',text):
        raise HTTPException(400,"Отстрани лични податоци и броеви.")
    entities=json.loads(chat("gliner-ner",text))["entities"]
    if any(e.get('score',1)>=0.75 and e['label'].lower() in ['person','email','phone','address','location','organization'] for e in entities):
        raise HTTPException(400,"GLiNER откри можни лични податоци. Отстрани имиња и локации.")

class Note(BaseModel):
    text:str=Field(min_length=3,max_length=600)

class Media(BaseModel):
    data:str=Field(max_length=5600000)
    model:Literal["whisper","moonshine-base","moonshine-tiny","dots.mocr","paddleocr-v8"]
@router.post("/read")
def read(b:Media):
    try:
        head,encoded=b.data.split(",",1)
        raw=base64.b64decode(encoded,validate=True)
        if not 0<len(raw)<=4194304:
            raise ValueError()
    except Exception:
        raise HTTPException(400,"Невалидна датотека или над 4 MB.")
    if b.model in ("dots.mocr","paddleocr-v8"):
        if head not in ("data:image/jpeg;base64","data:image/png;base64"):
            raise HTTPException(400,"Избери JPG или PNG.")
        if b.model=="paddleocr-v8":
            result=call("ocr",dict(model=b.model,document=dict(type="image_url",image_url=b.data)))
            text="\n".join(page.get("markdown","") for page in result.get("pages",[]))
        else:
            text=chat(b.model,[dict(type="image_url",image_url=dict(url=b.data)),dict(type="text",text="Extract the text content from this image.")])
    else:
        ext={"audio/mp4":"m4a","audio/mpeg":"mp3","audio/webm":"webm","audio/wav":"wav","audio/x-wav":"wav","audio/ogg":"ogg","audio/x-m4a":"m4a"}.get(head.split(";")[0][5:])
        if not ext:
            raise HTTPException(400,"Избери WAV, M4A, MP3, OGG или WebM.")
        boundary=uuid.uuid4().hex
        part='--'+boundary+'\r\nContent-Disposition: form-data; name="'
        form=(part+'model"\r\n\r\n'+b.model+'\r\n'+part+'file"; filename="sample.'+ext+'"\r\nContent-Type: application/octet-stream\r\n\r\n').encode()+raw+('\r\n--'+boundary+'--\r\n').encode()
        text=call('audio/transcriptions',form,'multipart/form-data; boundary='+boundary)['text']
    if not text.strip():
        raise HTTPException(422,"Не се препозна текст.")
    return dict(text=text)

def match(subjects,fields):
    check("Положени предмети: "+subjects)
    rows=call("embeddings",dict(model="qwen3-embedding-0.6b",input=[subjects,*fields]))['data']
    a=np.array([r['embedding'] for r in sorted(rows,key=lambda r:r['index'])],dtype=float)
    a/=np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-10)
    return [fields[i] for i in np.argsort(-(a[1:]@a[0]))[:3]]




