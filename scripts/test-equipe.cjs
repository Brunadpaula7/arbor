const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map();
function make(){
 const classes=new Set();
 return {hidden:false,textContent:'',innerHTML:'',children:[],events:{},classList:{add(...a){a.forEach(x=>classes.add(x));},remove(...a){a.forEach(x=>classes.delete(x));}},
 replaceChildren(){this.children=[];},appendChild(c){this.children.push(c);},addEventListener(e,fn){this.events[e]=fn;},insertAdjacentHTML(_,html){this.innerHTML+=html;},
 click(){this.events.click?.({preventDefault(){}});},querySelector(selector){return /img|#resp-retry/.test(selector)?null:make();}};
}
function el(id){if(!elements.has(id))elements.set(id,make());return elements.get(id);}
let ready,error=false,applied=0;
const members={membros:[
 {id:'v',nome:'Vinicius',grupo:'comercial',imoveis:['AR-1']},
 {id:'b',nome:'Bruna de Paula',grupo:'administrativo',imoveis:['AR-2']},
 {id:'c',nome:'Bruna Chaene',grupo:'administrativo',creci:'14.349',imoveis:['AR-3']}
]};
const state={feedReal:true,all:[{id:'AR-1I'},{id:'AR-2'},{id:'AR3i'}]};
const location={hash:''};
const context={console,URL,AbortController,setTimeout,clearTimeout,Event:class {},state,location,
 window:{scrollTo(){}},document:{title:'Arbor',getElementById:el,querySelectorAll:()=>[],createElement:make,dispatchEvent(){},addEventListener(name,fn){if(name==='DOMContentLoaded')ready=fn;}},
 history:{replaceState(a,b,h){location.hash=h;}},showView(){},applyFilters(){applied++;},
 carregarCatalogoPublico:async()=>{if(error)throw Error('Indisponível');return members;}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../equipe.js'),'utf8'),context);
const ui=context.window.ArborEquipe;
el('btn-reset').events.click=()=>ui.limpar();
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 location.hash='#equipe=v';assert.equal(ui.rotear(location.hash),true);assert.equal(location.hash,'#equipe=v');
 ready();await tick();
 assert.equal(el('equipe-comercial').children.length,2,'Chaene deve ficar no comercial');
 assert.equal(el('equipe-administrativo').children.length,1,'Bruna de Paula continua no administrativo');
 assert.ok(el('equipe-comercial').children.some(c=>c.innerHTML.includes('Bruna Chaene')&&c.innerHTML.includes('Diretora')&&c.innerHTML.includes('14.349')));
 assert.ok(el('equipe-administrativo').children.some(c=>c.innerHTML.includes('Bruna de Paula')&&c.innerHTML.includes('Diretora')));
 assert.equal(ui.filtrar(state.all).map(p=>p.id).join(','),'AR-1I');
 assert.equal(ui.responsavel('AR1I').nome,'Vinicius');assert.equal(ui.responsavel('AR3i').nome,'Bruna Chaene');
 assert.equal(ui.responsavel('AR-2').nome,'Bruna de Paula');
 state.feedReal=false;assert.equal(ui.filtrar(state.all).length,0);state.feedReal=true;
 el('equipe-ver-todos').click();assert.equal(ui.filtrar(state.all).length,3);
 assert.equal(ui.rotear('#equipe=%ZZ'),true);assert.equal(ui.rotear('#equipe=inexistente'),true);
 error=true;el('equipe-retry').click();await tick();assert.equal(el('equipe-retry').hidden,false);
 error=false;el('equipe-retry').click();await tick();assert.equal(el('equipe-retry').hidden,true);
 assert.ok(applied>0);console.log('OK: grupo, cargo, CRECI, responsáveis, carteiras, rotas, falha e retry com catálogo público.');
})().catch(e=>{console.error(e);process.exit(1);});
