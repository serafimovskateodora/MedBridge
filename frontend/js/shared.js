import {h,toast} from "./ui.js";
import {api} from "./api.js";
export const box=(cls,...children)=>h("div",{class:cls},...children);
export const note=t=>h("p",{class:"small muted"},t);
export const field=(name,input)=>h("label",{class:"field"},h("span",{class:"lab"},name),input);
export const euro=n=>n.toLocaleString("mk-MK")+" €";
export const choice=items=>h("select",null,items.map(t=>h("option",{value:t},t)));
export function action(name,fn,style="line"){
 const b=h("button",{type:"button",class:"btn "+style},name);
 b.onclick=async()=>{
  b.disabled=true;b.textContent="Се обработува…";
  try{await fn()}catch(e){toast(e.message,true)}
  finally{b.disabled=false;b.textContent=name}
 };
 return b;
}
export function page(id,title,lead,...rest){
 const regionalLink={"01":["apply","Пријава по регион"],"02":["review","Регионални препораки"],"03":["support","Симулатор на донации"]}[id.slice(0,2)];
 return h("div",null,h("section",{class:"section intro"},box("wrap",box("eyebrow",id),h("h1",null,title),h("p",{class:"lead"},lead),regionalLink?h("a",{class:"btn line sm",href:"#/"+regionalLink[0]},regionalLink[1]+" →"):null)),
 h("section",{class:"section labarea"},box("wrap stack",...rest)));
}
export function upload(target,audio=false){
 const select=choice(["whisper","moonshine-base","moonshine-tiny"]);
 const file=h("input",{type:"file",accept:audio?"audio/*":"image/png,image/jpeg"});
 const status=box("small muted","Само анонимизиран пример до 4 MB. Датотеката се испраќа до Везилка.");
 const send=async blob=>{
  if(!blob||blob.size>4194304)throw Error("Избери датотека до 4 MB.");
  const model=audio?select.value:"dots.mocr";
  status.textContent=model+" · Се чита…";
  try{
   const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(blob)});
   const r=await api.post("/read",{data,model});
   if(r.text.length>target.maxLength)throw Error("Текстот е предолг. Испрати пократок пример.");
   if(target.value.trim() && audio && target.value.length+r.text.length+1>target.maxLength)throw Error("Нема место за целиот препис.");
   target.value=audio&&target.value.trim()?target.value+" "+r.text:r.text;target.dispatchEvent(new Event("input",{bubbles:true}));
   status.textContent=model+" · Провери го текстот и поправи ги грешките пред да продолжиш.";
  } catch(e){status.textContent=e.message}
 };
 let rec,timer;
 const record=h("button",{class:"btn line sm",type:"button"},"Сними до 30 секунди");
 record.onclick=async()=>{
  if(rec?.state==="recording"){rec.stop();return}
  let stream;
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!record.isConnected){stream.getTracks().forEach(t=>t.stop());return}
   rec=new MediaRecorder(stream);
   const chunks=[];
   rec.ondataavailable=e=>chunks.push(e.data);
   const watcher=new MutationObserver(()=>{
    if(!record.isConnected){
     watcher.disconnect();clearTimeout(timer);
     rec.onstop=null;
     if(rec.state==="recording")rec.stop();
     stream.getTracks().forEach(t=>t.stop());record.textContent="Сними до 30 секунди";
    }
   });
   watcher.observe(document.body,{childList:true,subtree:true});
   rec.onstop=()=>{
    watcher.disconnect();
    clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());record.textContent="Сними до 30 секунди";
    send(new Blob(chunks,{type:rec.mimeType})).catch(e=>toast(e.message,true));
   };
   rec.start();record.textContent="Запри и препиши";
   timer=setTimeout(()=>{if(rec.state==="recording")rec.stop()},30000);

  }catch{stream?.getTracks().forEach(t=>t.stop());toast("Микрофонот не е достапен. Прикачи снимка.",true)}
 };
 return box("stack media",status,audio?field("Модел за говор",select):null,audio?record:null,field(audio?"Или избери снимка":"Слика со предмети • JPG / PNG",file),
 action(audio?"Препиши снимка":"Прочитај со dots.mocr",()=>send(file.files[0]),"line sm"));
}
