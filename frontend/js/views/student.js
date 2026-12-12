import {picker,studentFile} from "../dossiers.js";
import {h,clear,loginPrompt} from "../ui.js";
import {api,session} from "../api.js";
import {page,box,action,note,field,choice,euro,upload} from "../shared.js";
export const title="Студент";
export default async function student({refresh}){
 const layout=(...kids)=>page("01 / Студент","Каде си најпотребен?","Спореди ги потребите на општините и види колкав дел од специјализацијата би покрила фондацијата.",...kids);
 if(session.user?.role!=="student")return layout(loginPrompt("student","За свој профил избери Најава / демо во менито.",refresh));
 const [{fields},user,records,people]=await Promise.all([api.get("/fund"),api.get("/auth/me"),api.get("/dossiers"),api.get("/professors")]);
 const old=records[0],p=user.profile,inputs={},out=box("stack"),history=studentFile(old,people,refresh),match=box("small");
 if(old?.award)return layout(history);
 const subjects=inputs.subjects=h("textarea",{maxlength:600,required:true},p.subjects||"Анатомија 9, Патологија 8, Онкологија 10");
 const spec=inputs.field=choice(fields);spec.value=p.field||"Онкологија";
 const numbers=[["gpa","Просек",8.7,6,10,0.01],["completion","Положено (%)",86,1,100],["year","Година",5,1,6],["hours","Клинички часови",220,0,5000],["internships","Пракси",2,0,50],["projects","Проекти",3,0,50],["cost","Трошок (€)",9000,100,100000]].map(([key,label,v,min,max,step=1])=>field(label,inputs[key]=h("input",{type:"number",min,max,step,required:true,value:p[key]??v})));
 const form=h("form",{class:"panel stack"},box("eyebrow","Академски профил"),note("Синтетички пример. Не внесувај име, индекс или лични документи."),field("Положени предмети и оценки",subjects),
 h("details",null,h("summary",null,"Внес од фотографија"),upload(subjects)),
 note("За предлог, списокот со предмети се испраќа до Везилка."),action("Предложи област со ВИ",async()=>{
  match.textContent="Се споредуваат предметите со шест специјалности…";
  let opts;
  try{opts=await api.post("/match",{text:subjects.value})}catch(e){match.textContent=e.message+" Избери област рачно.";return}
  spec.value=opts[0];match.textContent="GLiNER + Qwen3 Embedding · "+opts.join(" / ")+". Можеш да го промениш изборот.";reset();
 },"line sm"),match,field("Специјализација",spec),box("grid g2",numbers),h("button",{class:"btn red"},"Пресметај покривање"));
 function reset(){clear(out).append(box("panel stack",box("eyebrow","Радар на дефицит"),h("h3",null,"Од профил до стипендија"),note("Предметите служат за избор на област. Просекот, напредокот и искуството носат до 75 поени. Потребата на општината носи уште 25."),note("Random Forest проценува индекс од 0 до 100 во синтетичко сценарио. Достапноста на обука мора да се потврди од установа.")))}
 reset();form.oninput=e=>{reset();if(e.target===subjects)match.textContent=""};
 form.onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.type==="number"?Number(i.value):i.value]));
  try{
   const {rows,parts}=await api.post("/estimate",data);
   const select=h("select",null,rows.map((r,i)=>h("option",{value:i},r.city+" · "+r.score+"/100")));
   const result=box("stack");
   function show(){
    const r=rows[+select.value],ack=h("input",{type:"checkbox"}),prof=picker(people);
    clear(result).append(box("eyebrow",r.field+" / "+r.city),h("h2",null,euro(r.grant)+" · "+(100*r.grant/data.cost).toFixed(1)+"%"),h("progress",{value:r.grant,max:data.cost}),h("b",null,"За доплата "+euro(data.cost-r.grant)),
    note("Расположливи се "+euro(r.available)+". Предлогот е "+r.points+"% од трошокот, до расположливиот износ."),
    h("dl",{class:"kv"},Object.entries({...parts,"Дефицит":r.need}).map(([k,v])=>[h("dt",null,k),h("dd",null,v.toFixed(1)+" поени")])),
    note("Синтетичка процена · "+r.density+" лекари на 10.000 жители, "+r.km+" km до болница, "+r.older+"% постари жители. Моделот вклучува и симулиран одлив на кадар."),
    field("Професор за препорака",prof),
    note("Професорот ќе ги добие предметите, оценките и останатите податоци од пријавата. Фондацијата ќе ги види профилот и потврденото мислење."),
    old?box("callout","Со нова пријава се затвора претходната. За изменетиот профил се бара нова препорака."):null,
    h("label",{class:"check"},ack,"Се согласувам да го споделам демо-досието и да ја врзам специјализацијата за "+r.city+" ако има место за обука."),
    action("Поднеси пријава и побарај препорака",async()=>{
      if(!ack.checked)throw Error("Потврди го изборот и споделувањето.");
      await api.post("/apply/"+r.key,{...data,professor:Number(prof.value)});await refresh();
    },"red"),note("Предлогот не резервира средства. Фондацијата ја носи конечната одлука."));
   }
   select.onchange=show;clear(out).append(box("panel stack",field("Општини по индекс на дефицит",select),result));show();out.scrollIntoView({block:"start"});
  }catch(err){clear(out).append(box("callout",err.message))}
 };
 return layout(history,box("grid g-5-7",form,out));
}
