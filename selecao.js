/* Preferências locais do visitante. Cesta e comparativo são seleções independentes. */
(() => {
    'use strict';
    const KEY = 'arbor.selecoes.v1';
    const limits = { favorites:100, compare:4, basket:30 };
    const labels = { favorites:'Favoritos', compare:'Comparativos', basket:'Atendimento personalizado' };
    const icons = {
        favorites:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
        compare:'<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/>',
        basket:'<path d="M5 8h14l2 12H3L5 8Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>'
    };
    const svg = kind => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">'+icons[kind]+'</svg>';
    const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const text = value => {
        const el=document.createElement('textarea'); el.innerHTML=String(value ?? ''); return el.value;
    };
    const clean = input => Object.fromEntries(Object.keys(limits).map(kind => [kind, [...new Set(Array.isArray(input?.[kind]) ? input[kind].filter(id=>typeof id==='string'&&id.length<=80).map(normalizarCodigoSite) : [])].slice(0,limits[kind])]));
    const read = () => { try {return clean(JSON.parse(localStorage.getItem(KEY)||'{}'));} catch {return clean({});} };
    let saved=read(), active='', lastFocus=null, toastTimer;
    const draft={goal:'Comprar',notes:''};
    const all = () => typeof state==='undefined' ? [] : state.all;
    const items = kind => saved[kind].map(id=>all().find(p=>String(p.id)===id)).filter(Boolean);
    const selected = (kind,id) => saved[kind].includes(String(id));
    const save = () => {try {localStorage.setItem(KEY,JSON.stringify(saved));} catch {notify('A seleção funciona nesta visita, mas o navegador não permitiu salvá-la.');}};
    const notify = message => {
        const el=document.getElementById('as-status');if(!el)return;el.textContent=message;el.hidden=false;
        clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},4500);
    };
    const buttonLabel = (kind,on) => kind==='favorites' ? (on?'Favoritado':'Favoritar') : kind==='compare' ? (on?'No comparativo':'Comparar') : (on?'Na cesta':'Adicionar à cesta');
    const buttons = id => '<div class="as-actions" aria-label="Salvar ou selecionar imóvel">'+Object.keys(limits).map(kind=>{
        const on=selected(kind,id);
        return '<button type="button" class="as-action" data-as-kind="'+kind+'" data-as-id="'+esc(id)+'" aria-pressed="'+on+'" title="'+buttonLabel(kind,on)+'" aria-label="'+buttonLabel(kind,on)+' '+esc(text(id))+'">'+svg(kind)+'<span>'+buttonLabel(kind,on)+'</span></button>';
    }).join('')+'</div>';
    const refresh = () => {
        document.querySelectorAll('[data-as-count]').forEach(el=>{el.textContent=String(items(el.dataset.asCount).length);});
        document.querySelectorAll('[data-as-kind][data-as-id]').forEach(el=>{
            const kind=el.dataset.asKind,on=selected(kind,el.dataset.asId);
            el.setAttribute('aria-pressed',String(on));el.setAttribute('aria-label',buttonLabel(kind,on)+' '+text(el.dataset.asId));el.setAttribute('title',buttonLabel(kind,on));
            el.querySelector('span').textContent=buttonLabel(kind,on);
        });
        const grid=document.getElementById('properties-grid');
        if(grid&&!document.getElementById('as-bulk')){
            const row=document.createElement('div');row.id='as-bulk';row.className='as-bulk';
            row.innerHTML='<button type="button" class="as-text-button" data-as-bulk>Adicionar imóveis visíveis à cesta</button><button type="button" class="as-text-button" data-as-open="basket">Ver minha cesta <span data-as-count="basket">'+items('basket').length+'</span></button>';
            grid.before(row);
        }
    };
    const toggle = (kind,id) => {
        if(!Object.hasOwn(limits,kind)||!all().some(p=>String(p.id)===id))return;
        if(selected(kind,id))saved[kind]=saved[kind].filter(x=>x!==id);
        else {
            if(saved[kind].length>=limits[kind]){notify(kind==='compare'?'Compare até 4 imóveis por vez. Retire um para adicionar outro.':'Limite de '+limits[kind]+' imóveis nesta seleção.');return;}
            saved[kind].push(id);
        }
        save();refresh();if(active)renderPanel();
    };
    const value = v => v===undefined||v===null||String(v).trim()==='' ? 'Não informado' : text(v);
    const money = v => Number(v)>0 ? formatBRL(Number(v)) : 'Não informado';
    const name = p => text(getPropertyDisplayName(p));
    const photo = p => {
        const url=pdfPhotoUrl(p.photos?.[0]);
        return url ? '<img class="as-photo" src="'+esc(url)+'" alt="'+esc(name(p))+'" loading="lazy">' : '';
    };
    const link = p => '#id='+encodeURIComponent(p.id);
    const rows = [
        ['Operação',p=>value(p.operacao)],['Venda',p=>money(p.priceVenda)],['Aluguel / mês',p=>money(p.priceAluguel)],
        ['Área privativa',p=>p.areaPrivativa?value(p.areaPrivativa)+' m²':'Não informado'],
        ['Área total',p=>p.areaTotal?value(p.areaTotal)+' m²':'Não informado'],
        ['Área do terreno',p=>p.areaTerreno?value(p.areaTerreno)+' m²':'Não informado'],
        ['Quartos',p=>value(p.beds)],['Suítes',p=>value(p.suites)],['Banheiros',p=>value(p.banheiros)],['Vagas',p=>value(p.garage)],
        ['Condomínio / mês',p=>money(p.condominio)],['IPTU / ano',p=>money(p.iptu)],['Posição solar',p=>value(p.orientacaoSolar)],
        ['Mobiliado',p=>value(p.mobiliado)],['Localização',p=>text([p.hood,p.city].filter(Boolean).join(' · '))],
        ['Características',p=>p.caracteristicas?.length?p.caracteristicas.map(text).join(' · '):'Não informado']
    ];
    const comparison = list => {
        if(!list.length)return empty('Selecione Comparar nos imóveis que deseja avaliar lado a lado.');
        return '<p class="as-help">Até 4 imóveis lado a lado. As linhas destacadas mostram diferenças entre as informações disponíveis.</p>'+(list.length===1?'<p class="as-help">Adicione mais um imóvel para comparar.</p>':'')+
        '<div class="as-table-scroll" tabindex="0" role="region" aria-label="Tabela comparativa de imóveis"><table class="as-table" style="min-width:'+(150+list.length*260)+'px"><colgroup><col style="width:150px">'+list.map(()=>'<col>').join('')+'</colgroup><caption class="as-sr">Comparativo dos imóveis selecionados</caption><thead><tr><th scope="col">Informações</th>'+list.map(p=>'<th scope="col">'+photo(p)+'<a data-as-property href="'+link(p)+'">'+esc(name(p))+'</a><small>'+esc(text(p.id))+'</small><button class="as-text-button" data-as-remove="compare" data-as-id="'+esc(p.id)+'">Retirar do comparativo</button></th>').join('')+'</tr></thead><tbody>'+rows.map(([label,get])=>{
            const values=list.map(get),different=list.length>1&&new Set(values).size>1;
            return '<tr'+(different?' class="as-different"':'')+'><th scope="row">'+label+'</th>'+values.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>';
        }).join('')+'</tbody></table></div>';
    };
    const empty = message => '<p class="as-empty">'+message+'</p><a class="as-primary" data-as-property href="#imoveis">Explorar imóveis</a>';
    const listCards = (list,kind) => '<div class="as-list">'+list.map(p=>'<article class="as-item">'+photo(p)+'<div class="as-item-copy"><small>'+esc(text(p.id))+'</small><h3><a data-as-property href="'+link(p)+'">'+esc(name(p))+'</a></h3><p>'+esc(text([p.hood,p.city].filter(Boolean).join(' · ')))+'</p><strong>'+esc(text(formatPropertyPrice(p)))+'</strong>'+(kind==='basket'?'':buttons(p.id))+'<button type="button" class="as-text-button" data-as-remove="'+kind+'" data-as-id="'+esc(p.id)+'">'+(kind==='basket'?'Retirar da cesta':'Remover dos favoritos')+'</button></div></article>').join('')+'</div>';
    const basketForm = () => '<form id="as-brief" class="as-brief"><h3>Como podemos ajudar?</h3><p>Envie os imóveis desta cesta e o que é importante para você. A equipe Arbor continua o atendimento pelo WhatsApp.</p><label for="as-goal">Seu objetivo</label><select id="as-goal" name="goal">'+['Comprar','Alugar','Investir'].map(v=>'<option'+(draft.goal===v?' selected':'')+'>'+v+'</option>').join('')+'</select><label for="as-notes">O que você procura?</label><textarea id="as-notes" name="notes" rows="4" maxlength="600" placeholder="Bairros, faixa de valor, número de quartos, prazo e o que é indispensável para você.">'+esc(draft.notes)+'</textarea><button type="submit" class="as-primary">Continuar atendimento no WhatsApp</button><small>O WhatsApp abrirá com a mensagem pronta. Você revisa e envia.</small></form>';
    const renderPanel = () => {
        const content=document.getElementById('as-content');if(!content||!active)return;
        const list=items(active);document.getElementById('as-title').textContent=labels[active];
        content.innerHTML=active==='compare'?comparison(list):active==='favorites'?(list.length?listCards(list,active):empty('Os imóveis favoritados ficam salvos neste navegador para você consultar depois.')):(list.length?'<p class="as-help">Sua cesta reúne '+list.length+' '+(list.length===1?'imóvel':'imóveis')+' para conversar com a equipe Arbor.</p>'+listCards(list,active)+basketForm():empty('Adicione imóveis à cesta para conversar com a Arbor sobre as opções que combinam com você.'));
    };
    const close = () => {document.getElementById('as-dialog')?.close();active='';document.body.classList.remove('as-modal-open');if(lastFocus?.isConnected)lastFocus.focus();};
    const open = kind => {
        if(!Object.hasOwn(limits,kind))return;
        lastFocus=document.activeElement;active=kind;renderPanel();
        const dialog=document.getElementById('as-dialog');if(!dialog.open)dialog.showModal();document.body.classList.add('as-modal-open');
    };
    const init = () => {
        const shell=document.createElement('div');shell.id='as-shell';
        shell.innerHTML='<nav class="as-launcher" aria-label="Suas seleções de imóveis">'+[['favorites','Favoritos'],['compare','Comparar'],['basket','Cesta']].map(([kind,label])=>'<button type="button" data-as-open="'+kind+'">'+svg(kind)+'<span>'+label+'</span><b data-as-count="'+kind+'">0</b></button>').join('')+'</nav><div id="as-status" class="as-status" role="status" hidden></div><dialog id="as-dialog" class="as-dialog" aria-labelledby="as-title"><div class="as-panel-head"><h2 id="as-title"></h2><button type="button" data-as-close aria-label="Fechar seleção">Fechar</button></div><div id="as-content" class="as-content"></div></dialog>';
        document.body.appendChild(shell);
        const dialog=document.getElementById('as-dialog');dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
        document.addEventListener('click',e=>{
            const action=e.target.closest('[data-as-kind],[data-as-open],[data-as-close],[data-as-remove],[data-as-bulk],[data-as-property]');if(!action)return;
            if(action.hasAttribute('data-as-property')){close();return;}
            e.preventDefault();e.stopPropagation();
            if(action.dataset.asKind)toggle(action.dataset.asKind,action.dataset.asId);
            else if(action.dataset.asOpen)open(action.dataset.asOpen);
            else if(action.hasAttribute('data-as-close'))close();
            else if(action.dataset.asRemove){saved[action.dataset.asRemove]=saved[action.dataset.asRemove].filter(id=>id!==action.dataset.asId);save();refresh();renderPanel();document.querySelector('[data-as-close]')?.focus();}
            else if(action.hasAttribute('data-as-bulk')){
                const ids=[...document.querySelectorAll('#properties-grid [data-pid]')].map(el=>decodeURIComponent(el.dataset.pid));
                const available=ids.filter(id=>!saved.basket.includes(id));
                const room=limits.basket-saved.basket.length;
                saved.basket.push(...available.slice(0,room));save();refresh();notify(available.length>room?'Adicionados até o limite de 30 imóveis na cesta.':'Imóveis visíveis adicionados à cesta de atendimento.');
            }
        });
        document.addEventListener('input',e=>{if(e.target.id==='as-notes')draft.notes=e.target.value.slice(0,600);});
        document.addEventListener('change',e=>{if(e.target.id==='as-goal')draft.goal=e.target.value;});
        document.addEventListener('submit',e=>{
            if(e.target.id!=='as-brief')return;e.preventDefault();const list=items('basket');if(!list.length)return;
            const message=['Olá, equipe Arbor. Quero atendimento personalizado.','Objetivo: '+draft.goal,'Imóveis da minha cesta:',...list.map(p=>text(p.id)+' · '+name(p)+'\nhttps://www.arborimoveis.com.br/'+link(p)),draft.notes?'O que procuro: '+draft.notes:''].filter(Boolean).join('\n\n');
            const a=document.createElement('a');a.href='https://wa.me/5562984854468?text='+encodeURIComponent(message);a.target='_blank';a.rel='noopener noreferrer';a.click();
        });
        window.addEventListener('storage',e=>{if(e.key===KEY){saved=read();refresh();if(active)renderPanel();}});
        window.addEventListener('hashchange',()=>{if(active)close();});
        refresh();
    };
    window.ArborSelecao={buttons,refresh,open};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
