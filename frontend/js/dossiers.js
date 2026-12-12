import {h,clear,toast} from "./ui.js";
import {api} from "./api.js";
import {box,action,note,field,choice,euro,upload} from "./shared.js";

const name=d=>"Студент #"+d.uid;
const program=d=>d.field+" · "+d.city;
const signed=d=>d.reviews.filter(r=>r.signed);
const status=d=>d.award?"Доделени "+euro(d.award):signed(d).length?"Со препорака":"Чека мислење";
const date=s=>new Date(s).toLocaleDateString("mk-MK");
export const picker=people=>h("select",null,people.map(p=>h("option",{value:p.id},p.name+" · #"+p.id)));

function summary(d){
 const p=d.profile;
 return box("stack",box("row between",box("eyebrow","Пријава "+d.id+" / "+date(d.created)),h("span",{class:"badge blue"},status(d))),
 h("h3",null,name(d)+" · "+program(d)),
 box("metrics",...[["Просек",p.gpa.toFixed(2)],["Положено",p.completion+"%"],["Година",p.year],["Клинички ч.",p.hours],["Пракси",p.internships],["Проекти",p.projects]].map(([k,v])=>box("stat",h("span",{class:"lab"},k),h("strong",null,v)))),
 box("stack compact",box("lab","Положени предмети и оценки"),box("pre",p.subjects)),
 box("callout blue","Трошок "+euro(p.cost)+" · Предлог при поднесување "+euro(d.proposed)+" · "+d.points+" поени"),
 d.award?box("callout","Фондацијата додели "+euro(d.award)+" на "+date(d.approved)+". Покриени се "+(100*d.award/p.cost).toFixed(1)+"%. За доплата остануваат "+euro(p.cost-d.award)+"."):null);
}
function opinion(d,r){
 if(!r.signed)return note(r.name+" · "+(d.award?"Затворено без одговор":"Испратено на "+date(r.requested)+" · Се чека одговор"));
 const player=h("audio",{controls:true,hidden:true});
 return box("opinion stack",box("lab",r.name+" · "+date(r.signed)),h("b",null,r.verdict),box("pre",r.text),
 action("Слушни со OmniVoice",async()=>{
   if(!player.src)player.src=(await api.get("/dossiers/"+d.id+"/listen/"+r.pid)).data;
   player.hidden=false;await player.play();
 },"line sm"),player,note("Со клик, текстот се испраќа до Везилка за читање."));
}
export function studentFile(d,people,refresh){
 if(!d)return box("callout","Пресметај покривање, избери општина и професор и поднеси ја пријавата. Одговорот ќе се појави тука.");
 const available=people.filter(p=>!d.reviews.some(r=>r.pid===p.id)),select=picker(available);
 return box("panel stack",box("row between",box("eyebrow","Мое досие · "+name(d)),action("Освежи досие",refresh,"line sm")),
 h("h3",null,program(d)+" · "+status(d)),note("Предложено покривање "+euro(d.proposed)+" од "+euro(d.profile.cost)+"."),
 d.award?box("callout","За доплата "+euro(d.profile.cost-d.award)+" · "+(100*d.award/d.profile.cost).toFixed(1)+"% покриени."):null,
 d.reviews.map(r=>opinion(d,r)),
 !d.award&&available.length?box("row",field("Дополнително мислење",select),action("Побарај препорака",async()=>{
  await api.post("/dossiers/"+d.id+"/ask/"+select.value);await refresh();
 },"line sm")):null,
 h("details",{class:"stack"},h("summary",null,"Поднесен академски профил"),summary(d)));
}

function professorEditor(d,refresh){
 const r=d.reviews[0];
 if(r.signed||d.award)return opinion(d,r);
 const text=h("textarea",{maxlength:2000,rows:6,placeholder:"Опиши конкретни достигнувања и области за развој…"});
 const verdict=choice(["Избери оценка","Силно препорачувам","Препорачувам","Со резерва","Не препорачувам"]);
 const checked=h("input",{type:"checkbox"});
 text.oninput=verdict.onchange=()=>{checked.checked=false};
 return box("stack",box("eyebrow","Професорско мислење"),note("Снимката се препишува во полето подолу. Новите снимки се додаваат на крајот. Смени го студентот само кога ќе завршиш со снимање."),upload(text,true),
 field("Текст на препораката",text),field("Оценка од професорот",verdict),
 h("label",{class:"check"},checked,"Го проверив текстот за "+name(d)+". Студентот и фондацијата ќе го видат потврденото мислење."),
 action("Потврди и внеси во досие",async()=>{
  if(!text.isConnected)return;
  if(text.value.trim().length<10||!verdict.selectedIndex||!checked.checked)throw Error("Внеси мислење, избери оценка и потврди го текстот.");
  await api.post("/dossiers/"+d.id+"/feedback",{text:text.value.trim(),verdict:verdict.value});
  toast("Препораката е внесена во досието на "+name(d)+".");await refresh(d.id);
 },"red"));
}
function decision(d,refresh){
 if(d.award)return null;
 if(!signed(d).length)return box("callout","Почекај потврдено мислење од професор пред да доделиш средства.");
 const max=Math.min(d.available,d.profile.cost);
 if(!max)return box("callout","Фондот за оваа програма е исцрпен.");
 const amount=h("input",{type:"number",min:1,max,step:1,value:Math.min(d.proposed||max,max),required:true});
 const checked=h("input",{type:"checkbox"}),impact=box("small");
 amount.oninput=()=>{
  checked.checked=false;
  impact.textContent=amount.checkValidity()?"Покривање "+(100*amount.value/d.profile.cost).toFixed(1)+"% · Остаток во фондот "+euro(d.available-amount.value):"Внеси цел износ од 1 до "+euro(max)+".";
 };
 amount.oninput();
 const pending=d.reviews.length-signed(d).length;
 return box("stack decision",box("eyebrow","Одлука на фондацијата"),
 note("Расположливи "+euro(d.available)+". Можеш да го измениш предлогот до "+euro(max)+". Оценката од професорот не ги менува поените."),
 pending?box("callout","Има неодговорени барања ("+pending+"). Со доделување се затвораат."):null,
 field("Износ за доделување (€)",amount),impact,h("label",{class:"check"},checked,"Ја потврдувам конечната демо-одлука за "+name(d)+"."),
 action("Додели стипендија",async()=>{
   if(!amount.reportValidity())return;
   if(!checked.checked)throw Error("Потврди ја одлуката.");
   const response=await api.post("/dossiers/"+d.id+"/award",{amount:Number(amount.value),version:d.version});
   toast("Доделени "+euro(response.amount)+" за "+name(d));await refresh(d.id,true);
 },"red"));
}

export async function board(professor,onAward){
 const root=box("stack"),list=box("stack queue"),detail=box("panel stack");
 let files=[],selected,filter=choice(professor?["Сите барања","За одговор","Одговорени"]:["Сите пријави","Со препорака","Чекаат мислење","Финансирани"]);
 const search=h("input",{type:"text",placeholder:"Број, град или област","aria-label":"Пребарај пријави"});
 const drafts=new Map();
 async function refresh(id,award=false){
   files=await api.get("/dossiers");
   if(award)await onAward();
   if(professor)files.sort((a,b)=>Number(!!a.reviews[0].signed||!!a.award)-Number(!!b.reviews[0].signed||!!b.award));
   drafts.clear();selected=id;filter.selectedIndex=0;search.value="";draw();
 }
 function draw(){
  const index=filter.selectedIndex;
  const visible=files.filter(d=>{
   const type=professor?(d.reviews[0].signed?2:d.award?3:1):(d.award?3:signed(d).length?1:2);
   return (!index||type===index)&&(name(d)+" "+program(d)).toLowerCase().includes(search.value.trim().toLowerCase());
  });
  const current=visible.find(d=>d.id===selected)||visible[0];
  selected=current?.id;clear(list);clear(detail);
  if(!current){detail.append(note("Нема пријави за овој избор."));return}
  for(const d of visible){
   list.append(h("button",{class:"candidate"+(d===current?" selected":""),type:"button","aria-pressed":String(d===current),onclick:()=>{
    selected=d.id;draw();if(innerWidth<961)detail.scrollIntoView({block:"start"});
   }},box("row between",h("b",null,name(d)),h("span",{class:"mono"},d.profile.gpa.toFixed(2)+" / 10")),box("small",program(d)),
   box("small",professor?(d.reviews[0].signed?"Одговорено":d.award?"Затворено":"За одговор"):d.award?status(d):signed(d).map(r=>r.verdict).join(" · ")||"Чека мислење")));
  }
  detail.append(summary(current));
  if(professor){
    if(!drafts.has(current.id))drafts.set(current.id,professorEditor(current,refresh));
    detail.append(drafts.get(current.id));
  }else{
    detail.append(box("eyebrow","Мислења од професори"),...current.reviews.map(r=>opinion(current,r)));
    const form=decision(current,refresh);if(form)detail.append(form);
  }
 }
 root.append(box("grid g-5-7",box("stack",box("panel stack",box("row between",box("eyebrow",professor?"Мои барања":"Избор на студент"),action("Освежи",()=>refresh(selected),"line sm")),field("Статус",filter),search),list),detail));
 filter.onchange=search.oninput=draw;await refresh();return root;
}
