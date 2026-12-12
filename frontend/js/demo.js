const $=id=>document.getElementById(id), money=n=>n.toLocaleString('mk-MK')+' €', info=t=>$('msg').textContent=t
const roles=['Региони','Установа','Студент','Професор','Фондација']
const create=(region,field,raised=0,goal=12000)=>({region,field,raised,goal,stage:0,places:1,mentor:true,job:true,verified:false})
let list=[create(8,0,7000),create(3,1,9000),create(12,2,5500),create(8,3,8000),create(9,4,6800),create(1,5,4000)],p=list[0],r=8,tab=0,online=false
const label=x=>regions[x.region][0]+' · '+fields[x.field]
const options=(items,i=0)=>items.map((s,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+s+'</option>').join('')
const num=(id,title,v,min,max,step=1)=>'<label>'+title+'<input required type="number" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>'
const click=(id,f)=>$(id).onclick=f
const val=id=>+$(id).value
const act=(id,t)=>'<button id="'+id+'" class="primary">'+t+'</button>'
const note=t=>'<div class="note">'+t+'</div>'
const consent='<label><input id="ok" type="checkbox"> Се согласувам само измислени или анонимизирани примери да се испратат до VEZILKA.</label>'
const safe=t=>!/@|(?:\d[ .+-]*){7}/.test(t)
function show(i=tab){
 tab=i;info('');$('program').innerHTML=options(list.map(label),list.indexOf(p))
 $('state').textContent=(p.verified?'Потврдена во демото':'Симулација')+'  /  '+stages[p.stage]+'  ·  '+money(p.raised)+' од '+money(p.goal)+'  ·  '+p.places+' место/а'+(p.mentor?'  ·  менторство':'')+(p.job?'  ·  можно вработување':'')
 $('tabs').innerHTML=roles.map((v,j)=>'<button class="'+(j===i?'active':'')+'">'+v+'</button>').join('')
 Array.from($('tabs').children).forEach((b,j)=>b.onclick=()=>show(j))
 $('view').innerHTML='<article id="box"></article>';[map,clinic,student,professor,fund][i]()
}
$('program').onchange=()=>{p=list[val('program')];r=p.region;show()}
click('reset',()=>{if(confirm('Да се избришат промените од демото?'))location.reload()})
function map(){
 const [name,count,rate]=regions[r]
 $('view').innerHTML='<div class="grid"><article><small>ИЈЗ · 2024</small><h2>30 здравствени региони</h2><div id="map"></div><p>🟢 до 296 &nbsp; 🟠 до 500 &nbsp; 🔴 над 500 жители на лекар</p><select aria-label="Регион" id="region">'+options(regions.map(x=>x[0]),r)+'</select></article><article><small>ЖИТЕЛИ НА ЕДЕН ЛЕКАР</small><h2>'+name+'</h2><h1>'+rate.toLocaleString('mk-MK')+'</h1><p>'+count+' лекари · државен просек 296</p>'+note('Показателот е за сите лекари во регионот. Конкретните специјализации и средства се измислени.')+'<div id="links"></div>'+act('add','Пријави потреба')+'<p><a href="https://iph.mk/Upload/Editor_Upload/1%20ZK%20MK%20I%20del%202024.pdf#page=25" target="_blank" rel="noopener">Здравствена карта 2024, стр. 25</a></p></article></div>'
 regions.forEach(([s,,v,x,y],j)=>{let b=document.createElement('button');b.title=s+' · '+v;b.setAttribute('aria-label',b.title);b.className=j===r?'on':'';b.style.cssText='left:'+((x-20.38)*38)+'%;top:'+((42.32-y)*72)+'%;background:'+(v>500?'#cc4940':v>296?'#cb8318':'#008375');b.onclick=()=>{r=j;show()};$('map').append(b)})
 $('region').onchange=()=>{r=val('region');show()}
 list.filter(x=>x.region===r).forEach(x=>{let b=document.createElement('button');b.textContent=fields[x.field]+' · '+money(x.raised)+' →';b.onclick=()=>{p=x;show(2)};$('links').append(b)})
 click('add',()=>show(1))
}
function clinic(){
 $('box').innerHTML='<h2>Пријави потреба од кадар</h2><div class="cols"><label>Регион<select id="rg">'+options(regions.map(x=>x[0]),r)+'</select></label><label>Специјализација<select id="f">'+options(fields,p.field)+'</select></label>'+num('places','Потребни лекари',1,1,20)+num('goal','Цел за првата стипендија (€)',12000,100,100000)+'</div><label><input type="checkbox" id="mentor" checked> Менторство</label><label><input type="checkbox" id="job" checked> Можност за вработување</label>'+act('save','Додај демо-програма')+'<hr><h3>'+label(p)+'</h3>'+(!p.verified?act('verify','Симулирај потврда на избраната програма'):'Потврдена во демото')+(p.stage>=3&&p.stage<6?act('next',stages[p.stage+1]):'')
 click('save',()=>{if(!valid())return
 if(list.some(x=>x.region===val('rg')&&x.field===val('f')))return info('Програмата веќе постои. Избери ја горе.')
 r=val('rg');p=create(r,val('f'),0,val('goal'));Object.assign(p,{places:val('places'),mentor:$('mentor').checked,job:$('job').checked});list.push(p);show()})
 if($('verify'))click('verify',()=>{p.verified=true;show();info('Демо-потврда. Следно избери Студент.')})
 if($('next'))click('next',()=>{advance(p,p.stage+1);show()})
}
function valid(){return Array.from($('view').querySelectorAll('input,textarea')).every(e=>e.reportValidity())}
async function ai(task,body,fn){
 if(!online)return info('За AI стартувај го локалниот сервер со VEZILKA_KEY. Можеш да продолжиш рачно.')
 if(!$('ok').checked)return info('Потврди согласност за обработка.')
 const screen=$('view').firstChild,start=performance.now();info('Се обработува…')
 try{
 const response=await fetch('/api/bridge/'+task,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!response.ok)throw Error((await response.json()).detail)
 const data=task==='voice'?await response.blob():await response.json()
 $('log').prepend(document.createTextNode((body.model||task)+' · '+Math.round(performance.now()-start)+' ms | '))
 if(screen===$('view').firstChild){info('Провери го резултатот пред потврда.');fn(data)}
 }catch(e){if(screen===$('view').firstChild)info(e.message+' Продолжи рачно.')}
}
function upload(file,model,id){
 if(!file||file.size>4194304)return info('Избери пример до 4 MB.')
 const reader=new FileReader();reader.onload=()=>ai('read',{model,data:reader.result},d=>$(id).value=d.text);reader.readAsDataURL(file)
}
function student(){
 if(p.stage)return summary()
 $('view').innerHTML='<div class="grid"><article><h2>01 · Академски профил</h2>'+consent+'<label>Слика без лични податоци<input type="file" id="file" accept="image/png,image/jpeg"></label><select id="ocr"><option>dots.mocr</option><option>paddleocr-v8</option></select><button id="read">Прочитај предмети</button><label>Предмети, оценки и интереси<textarea id="text" required maxlength="600" minlength="3">Физиологија 10, Интерна медицина 9, Патофизиологија 9. Интерес за срцеви заболувања.</textarea></label><button id="match">Предложи 3 области со AI</button><output id="ideas"></output></article><article><h2>02 · '+label(p)+'</h2><div class="cols">'+num('avg','Просек',9,6,10,.01)+num('done','Положени (%)',95,1,100)+num('intern','Пракси',2,0,50)+num('proj','Проекти',2,0,50)+num('hours','Клинички часови',300,0,5000)+num('year','Година',6,1,6)+'</div><label><input id="truth" type="checkbox"> Ги проверив податоците и барам препорака.</label><button id="check">Провери пријава</button><output id="points"></output>'+act('apply','Поднеси пријава')+'</article></div>'
 click('read',()=>upload($('file').files[0],$('ocr').value,'text'))
 click('match',()=>ai('match',{text:$('text').value},d=>{$('ideas').textContent=d.text;list.filter(x=>d.fields.includes(fields[x.field])).forEach(x=>{let b=document.createElement('button');b.textContent=label(x)+' · '+money(x.raised);b.onclick=()=>{if(x.stage)return info('Програмата веќе има пријава.');p=x;r=x.region;$('program').value=list.indexOf(x);$('view').querySelectorAll('h2')[1].textContent='02 · '+label(x);$('state').textContent=stages[0]+' · '+money(p.raised);$('points').textContent=''};$('ideas').append(b)})}))
 function check(){
 if(!valid()||$('text').value.trim().length<3||!safe($('text').value))return info('Провери ги полињата и отстрани лични податоци.')
 let {academic:a,regional:b}=score(...['avg','done','intern','proj','hours','year'].map(val),regions[p.region][2])
 let t='Академски профил '+a+'/75 · Регион '+b+'/25\nДемо-предлог '+money(Math.min(p.raised,Math.round(p.goal*(a+b)/100)))+'\nРегионални поени = 25 × релативно надминување на просекот, од 0 до 25.'
 $('points').textContent=t+($('truth').checked?'':'\nПотврди ги податоците.');return $('truth').checked?t:null
 }
 click('check',check);click('apply',()=>{const result=check();if(result){p.score=result;p.subjects=$('text').value;advance(p,1);show(3)}})
}
function summary(){
 $('box').innerHTML='<h2>'+label(p)+'</h2><p>Демо кандидат '+(41+list.indexOf(p))+'</p><output id="record"></output>'
 $('record').textContent=[p.subjects,p.score,p.review,p.reason,p.award?'Стипендија '+money(p.award):'',...stages.slice(0,p.stage+1).map(x=>'✓ '+x)].filter(Boolean).join('\n')
}
function professor(){
 if(p.stage!==1){summary();return info(p.stage?'Препораката е потврдена.':'Прво поднеси студентска пријава.')}
 summary();$('box').insertAdjacentHTML('beforeend','<h2>Стручна препорака</h2>'+consent+'<select id="asr"><option>moonshine-base</option><option>whisper</option><option>moonshine-tiny</option></select><input type="file" id="wav" accept="audio/*"><button id="transcribe">Препиши снимка</button> <button id="rec">Сними до 30 секунди</button><textarea id="review" required maxlength="600">Кандидатот покажа самостојност на пракса и јасно комуницира со пациентите.</textarea><button id="draft">Структурирај со AI</button><output id="drafted"></output><button id="speak">Прочитај со OmniVoice</button><label><input id="confirmed" type="checkbox"> Го проверив конечниот текст во полето.</label>'+act('sign','Потврди препорака'))
 click('transcribe',()=>upload($('wav').files[0],$('asr').value,'review'))
 click('rec',async()=>{try{
 if(!$('ok').checked||!online)return info('За диктирање е потребен активен AI и согласност.')
 const stream=await navigator.mediaDevices.getUserMedia({audio:true}),rec=new MediaRecorder(stream),chunks=[],box=$('box')
 rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(box===$('box')){upload(new Blob(chunks,{type:rec.mimeType.split(';')[0]}),$('asr').value,'review');profButton()}}
 function profButton(){$('rec').textContent='Сними повторно';$('rec').onclick=record}
 const record=$('rec').onclick;rec.start();$('rec').textContent='Стоп';click('rec',()=>rec.stop());setTimeout(()=>{if(rec.state==='recording')rec.stop()},30000)
 }catch{info('Избери аудиодатотека или внеси текст.')}})
 click('draft',()=>ai('draft',{text:$('review').value},d=>{$('drafted').textContent='Предлог за проверка\n'+d.text;let b=document.createElement('button');b.textContent='Пренеси во полето';b.onclick=()=>{$('review').value=d.text;$('confirmed').checked=false};$('drafted').append(b)}))
 click('speak',()=>ai('voice',{text:$('review').value},blob=>new Audio(URL.createObjectURL(blob)).play()))
 click('sign',()=>{let t=$('review').value.trim();if(!$('confirmed').checked||!safe(t)||t.length<5||t.length>600)return info('Провери го текстот и потврди.');p.review=t;advance(p,2);show(4)})
}
function fund(){
 summary();const gap=p.goal-p.raised
 $('box').insertAdjacentHTML('beforeend','<h3>Влијание на донацијата</h3><progress max="'+p.goal+'" value="'+p.raised+'"></progress>'+(gap?num('amount','Донација (€)',Math.min(2000,gap),1,gap)+'<output id="impact"></output>'+act('give','Симулирај донација')+' <button id="best">Каде најмногу помага?</button>'+consent+'<button id="explain">Објасни со Qwen4</button>':'Целта е исполнета.')+(p.stage===2&&p.raised?'<hr>'+num('award','Одлука на фондацијата (€)',p.raised,1,p.raised)+'<textarea id="why" placeholder="Образложение на одлуката" maxlength="400"></textarea>'+act('approve','Одобри стипендија'):''))
 if(gap){
 const impact=()=>{let n=val('amount');$('impact').textContent=$('amount').checkValidity()?'Од '+(100*p.raised/p.goal).toFixed(1)+'% до '+(100*(p.raised+n)/p.goal).toFixed(1)+'%. Остануваат '+money(gap-n):'Провери го износот.'}
 $('amount').oninput=impact;impact()
 click('give',()=>{if(donate(p,val('amount'))){show();info('Евидентирана демо-донација.')}else info('Невалиден износ.')})
 click('best',()=>{let x=list.filter(x=>x.verified&&x.goal-x.raised>=val('amount')&&x.stage<3).sort((a,b)=>(a.goal-a.raised)-(b.goal-b.raised))[0];info(x?'Најмал преостанат износ по донација меѓу потврдените програми · '+label(x)+' · '+money(x.goal-x.raised-val('amount')):'Нема потврдена програма за овој износ.')})
 click('explain',()=>{if($('amount').reportValidity())ai('impact',{text:$('impact').textContent},d=>info(d.text))})
 }
 if($('approve'))click('approve',()=>{if(!$('award').reportValidity()||$('why').value.trim().length<4||!safe($('why').value))return info('Внеси износ и образложение без лични податоци.');p.award=val('award');p.reason=$('why').value;advance(p,3);show(2)})
}
show()
$('mode').textContent='Рачно демо. Нема повици до модели.'
if(location.protocol.startsWith('http'))fetch('/api/bridge/status').then(r=>r.json()).then(d=>{online=d.enabled;if(online)$('mode').textContent='Конфигуриран VEZILKA · GLiNER проверува текст, Qwen3 избира области, Qwen4 предлага текст. Сите предлози бараат проверка.'}).catch(()=>{})
