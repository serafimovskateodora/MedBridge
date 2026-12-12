const fs=require('fs'),assert=require('assert')
const nodes={},location={protocol:'file:'}
class Element{
 constructor(){this.style={};this.children=[];this.value='';this.checked=false}
 set innerHTML(v){this.children=[];this.insertAdjacentHTML('',v)}
 insertAdjacentHTML(_,v){
 for(let m of v.matchAll(/<(\w+) [^>]*?id="(\w+)"([^>]*)>([^<]*)/g)){
 let e=nodes[m[2]]=new Element();e.value=(m[3].match(/value="([^"]*)"/)||[])[1]||m[4];e.checked=m[3].includes('checked')
 }}
 querySelector(s){return nodes[s.slice(1)]||null}
 append(e){this.children.push(e)}
 setAttribute(){}
 querySelectorAll(){return []}
 reportValidity(){return true}
 checkValidity(){return true}
 click(){this.onclick()}
}
const document={createElement:()=>new Element(),getElementById:id=>nodes[id]||null}
for(let name of ['view','tabs','program','reset','mode','msg','state'])nodes[name]=new Element()
eval(fs.readFileSync('frontend/js/programs.js','utf8').replace('export function','function')+';programView(0);'+`
assert.equal(regions.length,30)
assert.equal(regions.reduce((a,b)=>a+b[1],0),6164)
assert.deepEqual(score(10,100,3,4,400,6,921),{academic:75,regional:25})
assert.equal(score(6,1,0,0,0,1,216).regional,0)
show(1);$('verify').click();show(2);$('check').click();assert.ok($('points').textContent.includes('75'))
$('truth').checked=true;$('apply').click();assert.equal(p.stage,1)
$('confirmed').checked=true;$('sign').click();assert.equal(p.stage,2)
$('give').click();assert.equal(p.raised,9000);$('why').value='Добра пракса';$('approve').click();assert.equal(p.stage,3)
show(1);for(let i=0;i<3;i++)$('next').click();assert.equal(p.stage,6)
assert.ok(!donate(p,-1)&&!donate(p,4000));assert.ok(!advance(p,7))
$('rg').value='0';$('f').value='0';$('save').click();assert.equal(list.length,7)
console.log('PASS · MedBridge')
`)

