const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const start = html.indexOf('const normalizarCodigoSite =');
const end = html.indexOf('const normalizeListing =', start);
assert.ok(start >= 0 && end > start, 'Normalizador deve estar presente no site');
const normalize = new Function(html.slice(start, end) + ';return normalizarCodigoSite;')();
const makeElement = () => ({hidden:false,textContent:'',innerHTML:'',children:[],addEventListener(){},replaceChildren(){this.children=[];},appendChild(x){this.children.push(x);},querySelector(){return null;}});
const elements = new Map();
const getElement = id => {if(!elements.has(id))elements.set(id,makeElement());return elements.get(id);};
let ready;
const context = {
    console, URL, AbortController, setTimeout, clearTimeout,
    normalizarCodigoSite:normalize,
    state:{feedReal:true,all:[{id:'AR37'},{id:'AR-38'}]},
    location:{hash:''}, window:{},
    ARBOR_DATA_URL:'https://example.com/feed/vrsync.xml',
    document:{title:'Arbor',getElementById:getElement,querySelectorAll:()=>[],createElement:makeElement,dispatchEvent(){},addEventListener(name,fn){if(name==='DOMContentLoaded')ready=fn;}},
    Event:class Event {},
    fetch:async()=>({ok:true,json:async()=>({membros:[
        {id:'comercial',nome:'Responsável comercial',grupo:'comercial',imoveis:['AR-37']},
        {id:'administrativo',nome:'Responsável administrativo',grupo:'administrativo',imoveis:['AR-38']}
    ]})})
};
context.carregarCatalogoPublico = async () => (await context.fetch()).json();
vm.runInNewContext(fs.readFileSync(path.join(root,'equipe.js'),'utf8'),context);
(async()=>{
    ready(); await new Promise(resolve=>setImmediate(resolve));
    const api=context.window.ArborEquipe;
    for(const code of ['AR37','AR-37','ar37',' AR-00037 ', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').flatMap(s=>['AR37'+s,'AR-37'+s])]){
        assert.equal(normalize(code),'AR-37');
        assert.equal(api.responsavel(code)?.id,'comercial','Não perder responsável por causa do formato do feed');
    }
    assert.equal(api.responsavel('AR38')?.id,'administrativo','Responsável administrativo também deve ser preservado');
    assert.equal(api.responsavel('AR999'),null,'Não inventar responsável para imóvel sem carteira');
    assert.equal(api.responsavel('AR37ZZ'),null,'Não juntar sufixos fora do padrão do portal');
    assert.equal(api.responsavel('AR37-2'),null,'Não juntar códigos diferentes por aproximação');
    assert.equal(normalize('AR-213'),'AR-213');
    console.log('OK: códigos comerciais equivalentes, responsável comercial e administrativo, ausência de responsável e códigos distintos.');
})().catch(error=>{console.error(error);process.exit(1);});
