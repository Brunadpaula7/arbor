/* Comunicados públicos mantidos no GitHub. Sem consulta ao banco do sistema. */
(() => {
    const hojeEmBrasilia = () => {
        const partes = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
        const pegar = tipo => partes.find(p => p.type === tipo).value;
        return { ano:Number(pegar('year')), mes:Number(pegar('month')), dia:Number(pegar('day')) };
    };
    const create = (tag, cls, texto) => { const el=document.createElement(tag); if(cls)el.className=cls; if(texto)el.textContent=texto; return el; };
    const dateKey = ({mes,dia}) => String(mes).padStart(2,'0')+'-'+String(dia).padStart(2,'0');
    const fonteImagem = valor => typeof valor === 'string' && /^assets\/[a-zA-Z0-9_./-]+\.(?:webp|png|jpe?g|svg)$/.test(valor) && !valor.includes('..') ? valor : '';
    function abrirArte(src, titulo) {
        let dialog=document.getElementById('mural-arte-dialog');
        if(!dialog){
            dialog=create('dialog','mural-arte-dialog'); dialog.id='mural-arte-dialog'; dialog.setAttribute('aria-label','Arte da Arbor');
            const fechar=create('button','','Fechar'); fechar.type='button'; fechar.addEventListener('click',()=>dialog.close());
            dialog.append(fechar,create('img')); dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();}); document.body.append(dialog);
        }
        const img=dialog.querySelector('img'); img.src=src; img.alt=titulo; dialog.showModal();
    }
    function neve(card, acoes) {
        if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const flocos=create('span','mural-snow'); flocos.setAttribute('aria-hidden','true');
        for(let i=0;i<18;i++){ const floco=create('i'); floco.style.setProperty('--x',((i*37)%100)+'%'); floco.style.setProperty('--size',(2+i%3)+'px'); floco.style.setProperty('--duration',(11+i%7)+'s'); floco.style.setProperty('--delay',(-i*.9)+'s'); flocos.append(floco); }
        card.prepend(flocos);
        const btn=create('button','mural-neve-toggle','Pausar neve'); btn.type='button';btn.setAttribute('aria-pressed','false');
        btn.addEventListener('click',()=>{ const pausado=card.classList.toggle('is-paused');btn.setAttribute('aria-pressed',String(pausado));btn.textContent=pausado?'Ativar neve':'Pausar neve'; }); acoes.append(btn);
        if('IntersectionObserver' in window){ const obs=new IntersectionObserver(entries=>entries.forEach(e=>card.classList.toggle('is-visible',e.isIntersecting&&!document.hidden)),{threshold:.08});obs.observe(card); }
        else card.classList.add('is-visible');
        document.addEventListener('visibilitychange',()=>{if(document.hidden)card.classList.remove('is-visible');else card.classList.add('is-visible');});
    }
    async function carregar(){
        const section=document.getElementById('mural-arbor'), grid=document.getElementById('mural-arbor-items'); if(!section||!grid)return;
        try {
            const res=await fetch('dados/comunicados.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!res.ok)return;
            const data=await res.json(), hoje=hojeEmBrasilia(), chave=dateKey(hoje);
            grid.replaceChildren();
            for(const item of (Array.isArray(data.comunicados)?data.comunicados:[]).slice(0,6)){
                if(typeof item.titulo!=='string'||!/^\d{2}-\d{2}$/.test(item.inicio||'')||!/^\d{2}-\d{2}$/.test(item.fim||'')||chave<item.inicio||chave>item.fim)continue;
                const card=create('article','mural-comunicado'),copy=create('div','mural-comunicado-copy');
                copy.append(create('span','mural-comunicado-data',item.dataLabel||'Comunicado Arbor'),create('h3','',item.titulo));
                if(typeof item.texto==='string')copy.append(create('p','',item.texto));
                const acoes=create('div','mural-comunicado-acoes'), src=fonteImagem(item.imagem);
                if(src){ const ver=create('button','','Ver mensagem');ver.type='button';ver.addEventListener('click',()=>abrirArte(src,item.titulo));acoes.append(ver); }
                copy.append(acoes);card.append(copy);
                if(src){const arte=create('div','mural-comunicado-arte'),img=create('img');img.src=src;img.alt=item.titulo;img.width=941;img.height=1672;img.loading='lazy';img.decoding='async';arte.append(img);card.append(arte);}
                if(item.neve===true)neve(card,acoes);
                grid.append(card);
            }
            for(const pessoa of (Array.isArray(data.aniversarios)?data.aniversarios:[]).slice(0,100)){
                // Só dia e mês, sem ano de nascimento, idade ou dados de clientes.
                if(typeof pessoa.nome!=='string'||pessoa.dia!==hoje.dia||pessoa.mes!==hoje.mes)continue;
                const card=create('article','mural-aniversario'),copy=create('div');
                card.append(create('div','mural-aniversario-data',String(hoje.dia).padStart(2,'0')+'/'+String(hoje.mes).padStart(2,'0')));
                copy.append(create('small','','Hoje é dia de celebrar'),create('h3','',pessoa.nome),create('p','','Feliz aniversário! Que este novo ciclo traga saúde, boas histórias e motivos para comemorar. Equipe Arbor.'));
                card.append(copy);grid.append(card);
            }
            section.hidden=!grid.children.length;
        } catch { section.hidden=true; }
    }
    let ultimoDia = dateKey(hojeEmBrasilia());
    let timerVirada;
    const conferirDia = () => {
        const dia = dateKey(hojeEmBrasilia());
        if (dia !== ultimoDia) { ultimoDia = dia; carregar(); }
    };
    const agendarVirada = () => {
        clearTimeout(timerVirada);
        const agora = new Date();
        const partes = new Intl.DateTimeFormat('en-GB', { timeZone:'America/Sao_Paulo', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' }).formatToParts(agora);
        const numero = tipo => Number(partes.find(p => p.type === tipo).value);
        const segundos = numero('hour') * 3600 + numero('minute') * 60 + numero('second');
        timerVirada = setTimeout(() => { conferirDia(); agendarVirada(); }, (86400 - segundos) * 1000 - agora.getMilliseconds() + 50);
    };
    document.addEventListener('DOMContentLoaded', () => { carregar(); agendarVirada(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { conferirDia(); agendarVirada(); } });
    window.addEventListener('focus', conferirDia);
})();
