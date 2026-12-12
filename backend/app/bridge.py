import os
from fastapi import APIRouter, HTTPException, Response
from . import services as s

router = APIRouter(prefix="/api/bridge")
areas = {
    "Кардиологија":"срце, крвни садови, физиологија, ЕКГ",
    "Педијатрија":"развој и здравје на деца, неонатологија",
    "Радиологија":"анатомија, сликовна дијагностика, радиографија",
    "Онкологија":"тумори, патологија, фармакологија",
    "Неврологија":"нервен систем, мозок, невроанатомија",
    "Интерна медицина":"внатрешни органи, патофизиологија, клиничка медицина"
}
@router.get("/status")
def status():
    return {"enabled":bool(os.getenv("VEZILKA_KEY"))}

@router.post("/read")
def read(b:s.Media):
    return s.read(b)

@router.post("/match")
def match(b:s.Note):
    choices=s.match(b.text,[name+" — "+desc for name,desc in areas.items()])
    names=[x.split(" — ")[0] for x in choices]
    text=s.chat("qwen4-7","На македонски објасни ја поврзаноста со секоја област во една реченица. Користи само наведени предмети. Без оценки за способност. Области "+str(choices)+" Внес "+b.text)
    return dict(fields=names,text=" · ".join(names)+"\n"+text)

@router.post("/draft")
def draft(b:s.Note):
    s.check(b.text)
    result=s.chat("qwen4-7","Подреди ја препораката на македонски по компетенции. Коригирај правопис. Без нови факти, имиња, оценки или заклучоци. До 600 знаци. Текст за обработка "+b.text)
    return dict(text=result)

@router.post("/impact")
def impact(b:s.Note):
    return dict(text=s.chat("qwen4-7","Објасни ја симулацијата со една реченица на македонски, без нови бројки или ветувања. "+b.text))

@router.post("/voice")
def voice(b:s.Note):
    voice=os.getenv("OMNIVOICE_VOICE")
    if not voice:
        raise HTTPException(503,"Недостига потврден идентификатор на глас.")
    s.check(b.text)
    return Response(s.call("audio/speech",dict(model="omnivoice",voice=voice,input=b.text)),media_type="audio/mpeg")
