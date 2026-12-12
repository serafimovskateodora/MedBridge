"""Synthetic Macedonian examples. Use --live only with approved team access."""
import json,sys,time,os,base64
from pathlib import Path
from app import services as s,bridge
terms=['кардиологија','педијатрија','радиологија','онкологија','неврологија','интерна медицина','физиологија','патофизиологија','фармакологија','анатомија']
cases=[dict(id=i,review=f"Кандидатот покажа интерес за {t} и самостојност на пракса.",subjects=f"{t.capitalize()} {6+i%5}",pii=f"Контакт test{i}@example.org") for i,t in enumerate(terms,1)]
if __name__=='__main__':
    if '--live' not in sys.argv:
        print(json.dumps(cases,ensure_ascii=False,indent=2))
        sys.exit()
    if not os.getenv('VEZILKA_KEY'):sys.exit('Set VEZILKA_KEY locally first.')
    def run(name,fn):
        start=time.monotonic()
        try: result=fn()
        except Exception as err: result=type(err).__name__
        print(name,round(time.monotonic()-start,2),result)
    for i in cases:
        run(('gliner-ner',i['id']),lambda:s.chat('gliner-ner',i['pii']))
        run(('draft',i['id']),lambda:bridge.draft(s.Note(text=i['review'])))
    for file,mime,models in [('subjects.png','image/png',['dots.mocr','paddleocr-v8']),('recommendation.wav','audio/wav',['whisper','moonshine-base','moonshine-tiny'])]:
        data='data:'+mime+';base64,'+base64.b64encode((Path(__file__).resolve().parents[1]/'examples'/file).read_bytes()).decode()
        for model in models:
            run(model,lambda:s.read(s.Media(data=data,model=model)))
    run('match',lambda:bridge.match(s.Note(text='Анатомија 9, Физиологија 10')))
