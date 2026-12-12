import {board} from "../dossiers.js";
import {h,clear,loginPrompt} from "../ui.js";
import {api,session} from "../api.js";
import {page,box,action,note,field,euro} from "../shared.js";
export const title="Фондација";
export default async function foundation({refresh}){
 let {rows,capacity}=await api.get("/fund");
 const active=session.user?.role==="foundation";
 const history=box("panel stack"), card=box("stack"), selector=h("select");
 const order=h("select",null,h("option",null,"Најголем дефицит"),h("option",null,"Најмалку до целта"),h("option",null,"Најмалку собрани средства"));
 function list(){
  rows.sort([(a,b)=>b.score-a.score,(a,b)=>b.raised-a.raised,(a,b)=>a.raised-b.raised][order.selectedIndex]);
  clear(selector).append(...rows.map(p=>h("option",{value:p.key},p.city+" · "+p.field)));
  render();
 }
 async function receipts(){
  if(!active)return;
  const gifts=await api.get("/gifts");
  clear(history).append(box("eyebrow","Мои демо-донации"),h("h3",null,euro(gifts.reduce((s,g)=>s+g.amount,0))+" вкупно"),
  gifts.map(g=>{const p=rows.find(r=>r.key===g.program);return box("row between",h("span",null,"#"+g.id+" · "+p.city+" / "+p.field+" · "+g.created.slice(0,10)),h("b",null,euro(g.amount)))}));
 }
 function render(){
  const p=rows.find(r=>r.key===selector.value),left=p.goal-p.raised,report=box("callout blue","Индекс на дефицит "+p.score+"/100 · "+p.density+" лекари на 10.000 жители · "+p.km+" km до болница.");
  const amount=h("input",{type:"number",min:1,max:left,value:Math.min(100,left)}),impact=box("small muted");
  amount.oninput=()=>impact.textContent=amount.checkValidity()&&amount.value?"По донацијата ќе недостигаат "+euro(left-Number(amount.value))+".":"Внеси цел износ од 1 до "+left+" €.";
  amount.oninput();
  clear(card).append(box("eyebrow","Стипендија / "+p.field),h("h2",null,p.city),h("h3",null,euro(p.raised)+" од "+euro(p.goal)),h("progress",{max:p.goal,value:p.raised}),note("Уште "+euro(left)+" до целта. Расположливи за стипендии "+euro(p.available)+". Доделени "+euro(p.raised-p.available)+"."),report,
  active?action("Зошто тука? · Qwen4-7",async()=>{report.textContent="ВИ • "+(await api.get("/advisor/"+p.key)).text},"line sm"):null,
  !active?loginPrompt("foundation","",refresh):left===0?box("callout","Целта е постигната."):box("stack",field("Еднократен износ (€)",amount),impact,action("Симулирај донација",async()=>{
    if(!amount.value||!amount.reportValidity())return;
    const n=Number(amount.value);
    const r=await api.post("/gifts",{key:p.key,amount:n});
    await sync();dirty=true;card.prepend(box("callout","Демо-потврда #"+r.id+" · "+euro(n)+" за "+p.city+". Нема наплата."));await receipts();
  },"red")));
 }
 let dirty=false;
 async function sync(){
   const key=selector.value;
   rows=(await api.get("/fund")).rows;
   list();selector.value=key;render();
 }
 selector.onchange=render;order.onchange=list;list();await receipts();
 const example=h("select",null,capacity.cases.map((r,i)=>h("option",{value:i},r.type+" / "+r.source)));
 const days=box("callout");
 example.onchange=()=>days.textContent="Процена на престој во примерокот · "+capacity.cases[+example.value].days+" дена";
 example.onchange();
 const donations=box("stack",
 box("grid g-5-7",box("stack",box("panel stack",box("eyebrow","Наменски фондови"),field("Подреди",order),field("Програма",selector),note("Пример со симулирани износи и дефицити. Сите донации и стипендии се симулирани.")),active?history:null),
 box("panel",card)),
 h("details",{class:"panel stack"},h("summary",null,"Истражувачки пример · Болнички капацитети"),note("Модел на дрво на одлуки врз MIMIC-IV Demo v2.2 • "+capacity.n+" приеми на "+capacity.people+" пациенти во САД. Петкратна вкрстена проверка по пациент, просечна апсолутна грешка "+capacity.mae+" дена. Овој пример не влијае врз стипендиите и не важи за локални болници или клинички одлуки."),field("Тип и извор на прием",example),days,h("a",{href:"https://physionet.org/content/mimic-iv-demo/2.2/"},"PhysioNet · MIMIC-IV Demo · ODbL 1.0")));
 const tabs=box("seg"),content=box("stack");
 let merit=active?await board(false,sync):loginPrompt("foundation","Досијата се достапни во демо-улогата на фондацијата.",refresh);
 const grants=h("button",{onclick:async()=>{if(dirty&&active){merit=await board(false,sync);dirty=false}show(true)}},"Досиеја и стипендии");
 const gifts=h("button",{onclick:()=>show(false)},"Донации и фондови");
 function show(isMerit){
   grants.classList.toggle("on",isMerit);gifts.classList.toggle("on",!isMerit);
   clear(content).append(isMerit?merit:donations);
 }
 tabs.append(grants,gifts);show(true);
 return page("03 / Фондација","Стипендии од дијаспората","Спореди ги оценките и мислењата на професорите. Избери студент и одреди колку ќе покрие фондот на неговата општина.",tabs,content);
}
