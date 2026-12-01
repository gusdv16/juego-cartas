import './style.css';
import {Duel,ICON} from './game.js';
import {byId} from './cartas.js';
import {hostStart,guestJoin,qrToCanvas,scanQR,watch} from './net.js';

if('serviceWorker' in navigator&&location.protocol==='https:'||location.hostname==='localhost')
  addEventListener('load',()=>navigator.serviceWorker&&navigator.serviceWorker.register('./sw.js').catch(()=>{}));
const app=document.getElementById('app');
let cleanup=()=>{};
const go=(html,after)=>{cleanup();cleanup=()=>{};app.innerHTML=html;after&&after();};
const $=s=>app.querySelector(s);

// Récords locales (por dispositivo): { nombre: {w,l,d} }
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const myName=()=>localStorage.getItem('duelo.name')||'Jugador';
const loadStats=()=>{try{return JSON.parse(localStorage.getItem('duelo.stats'))||{};}catch{return {};}};
function record(me,opp,mine,theirs){
  if(!opp||me===opp)return;
  const s=loadStats(),t=n=>s[n]||(s[n]={w:0,l:0,d:0});
  const win=n=>{const x=t(n);x.w++;x.streak=(x.streak||0)+1;x.best=Math.max(x.best||0,x.streak);},lose=n=>{const x=t(n);x.l++;x.streak=0;};
  if(mine>theirs){win(me);lose(opp);}else if(mine<theirs){lose(me);win(opp);}else{t(me).d++;t(opp).d++;}
  localStorage.setItem('duelo.stats',JSON.stringify(s));
}
let recorded=false,guestName='Rival';

function records(){
  const rows=Object.entries(loadStats()).sort((a,b)=>b[1].w-a[1].w||a[1].l-b[1].l);
  const top=rows[0];
  go(`<main class="c"><h2>🏆 Récords</h2>
  ${top?`<p class="sub">Más victorias: <b>${esc(top[0])}</b> (${top[1].w})</p>
  <table class="rk"><tr><th>#</th><th>Jugador</th><th>G</th><th>P</th><th>E</th><th>🔥</th></tr>${rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r[0])}</td><td>${r[1].w}</td><td>${r[1].l}</td><td>${r[1].d}</td><td>${r[1].streak||0}/${r[1].best||0}</td></tr>`).join('')}</table>`:'<p class="sub">Aún no hay partidas registradas.</p>'}
  <button id="b">Volver</button></main>`,()=>{$('#b').onclick=home;});
}

function home(){
  go(`<main class="c"><h1>⚔️ Duelo de Cartas</h1><p class="sub">Partidas de 3 minutos. Sin internet.</p>
  <input id="nm" maxlength="16" placeholder="Tu nombre" value="${esc(localStorage.getItem('duelo.name')||'')}">
  <button id="h">Crear partida</button><button id="j">Unirme</button><button id="p" class="ghost">Practicar contra bot</button><button id="r" class="ghost">🏆 Récords</button></main>`,()=>{
    const save=()=>{localStorage.setItem('duelo.name',$('#nm').value.trim()||'Jugador');};
    $('#nm').oninput=save;
    $('#h').onclick=()=>{save();hostFlow();};$('#j').onclick=()=>{save();joinFlow();};$('#p').onclick=practice;$('#r').onclick=records;
  });
}

async function hostFlow(){
  go('<main class="c"><h2>Preparando…</h2></main>');
  const h=await hostStart();
  go(`<main class="c"><h2>1. Que tu rival escanee esto</h2><canvas id="qr"></canvas>
  <details><summary>¿No escanea? Copiar código</summary><textarea readonly id="oc">${h.code}</textarea></details>
  <p class="sub">IP de este teléfono: ${h.ips.join(', ')||'⚠️ oculta (.local)'}</p><button id="n">2. Escanear su respuesta</button><button class="ghost" id="b">Volver</button></main>`,async()=>{
    await qrToCanvas($('#qr'),h.code);
    $('#b').onclick=home;
    $('#n').onclick=()=>scanFlow('Escanea el QR de respuesta de tu rival',async ans=>{
      h.transport.onopen=()=>runHost(h.transport);
      go('<main class="c"><h2>Conectando…</h2><p class="sub" id="st"></p><button class="ghost" id="b">Cancelar</button></main>',()=>{$('#b').onclick=home;watch(h.pc,s=>{const e=$('#st');if(e)e.textContent=s;});});
      try{await h.accept(ans);}catch(e){go('<main class="c"><h2>Código inválido</h2><button id="b">Volver</button></main>',()=>$('#b').onclick=home);}
    },home,true);
  });
}
function scanFlow(title,onCode,onCancel,allowPaste){
  go(`<main class="c"><h2>${title}</h2><video id="v" playsinline muted></video><p class="sub">Aleja o acerca el celular unos 30 cm. Toca la imagen para enfocar. Sube el brillo de la otra pantalla.</p><p id="err" class="sub"></p>
  ${allowPaste?'<textarea id="pa" placeholder="…o pega el código aquí"></textarea><button id="ok" class="ghost">Usar código pegado</button>':''}
  <button class="ghost" id="x">Cancelar</button></main>`,()=>{
    const s=scanQR($('#v'));cleanup=s.stop;
    s.result.then(onCode).catch(e=>{$('#err').textContent='No pude abrir la cámara ('+e.name+'). Pega el código a mano.';});
    $('#x').onclick=()=>{s.stop();onCancel();};
    if(allowPaste)$('#ok').onclick=()=>{s.stop();onCode($('#pa').value);};
  });
}

function joinFlow(){
  scanFlow('Escanea el QR del anfitrión',async offer=>{
    go('<main class="c"><h2>Preparando respuesta…</h2></main>');
    let g;
    try{g=await guestJoin(offer);}catch(e){return go('<main class="c"><h2>Código inválido</h2><button id="b">Volver</button></main>',()=>$('#b').onclick=home);}
    go(`<main class="c"><h2>Muéstrale esto al anfitrión</h2><canvas id="qr"></canvas>
    <details><summary>Copiar código</summary><textarea readonly>${g.code}</textarea></details>
    <p class="sub">IP de este teléfono: ${g.ips.join(', ')||'⚠️ oculta (.local)'}</p><p class="sub" id="st">Esperando conexión…</p></main>`,async()=>{
      watch(g.pc,s=>{const e=$('#st');if(e)e.textContent=s;});
      await qrToCanvas($('#qr'),g.code);
      runGuest(await g.opened);
    });
  },home,true);
}

function runHost(t){
  const game=new Duel();let timer=null;
  guestName='Rival';
  const push=()=>{render({...game.viewFor('host'),oppName:guestName},id=>act('host',id),rematch);t.send({t:'view',v:{...game.viewFor('guest'),oppName:myName()}});};
  const act=(side,id)=>{
    if(!game.pick(side,id))return;
    push();
    if(game.reveal){clearTimeout(timer);timer=setTimeout(()=>{game.next();push();},2800);}
  };
  const rematch=()=>{game.reset();push();};
  t.onmessage=m=>{if(m.t==='hello'){guestName=String(m.name||'Rival').slice(0,16);push();}if(m.t==='pick')act('guest',m.id);if(m.t==='rematch')rematch();};
  t.onclose=()=>{clearTimeout(timer);lost();};
  push();
  cleanup=()=>{};
}
function runGuest(t){
  t.send({t:'hello',name:myName()});
  t.onmessage=m=>{if(m.t==='view')render(m.v,id=>t.send({t:'pick',id}),()=>t.send({t:'rematch'}));};
  t.onclose=lost;
}
function lost(){go('<main class="c"><h2>Se perdió la conexión 😕</h2><button id="b">Volver</button></main>',()=>$('#b').onclick=home);}

function practice(){
  const game=new Duel();let timer=null;
  const push=()=>{
    render(game.viewFor('host'),id=>act('host',id),()=>{game.reset();push();});
    cleanup=()=>clearTimeout(timer);
    if(!game.reveal&&!game.over&&game.picks.guest===null){
      const free=game.hands.guest.filter(c=>!game.used.guest.has(c.id));
      setTimeout(()=>{if(game.picks.guest===null&&!game.reveal&&!game.over&&free.length)act('guest',free[Math.floor(Math.random()*free.length)].id);},600+Math.random()*1200);
    }
  };
  const act=(side,id)=>{
    if(!game.pick(side,id))return;push();
    if(game.reveal){clearTimeout(timer);timer=setTimeout(()=>{game.next();push();},2800);}
  };
  push();
}

// Carta base: marco del color del elemento, poder en la esquina, ícono de la criatura al centro y nombre abajo.
const card=(c,cls='')=>{const k=byId[c.cid]||{nombre:'',ic:ICON[c.el]};
  return`<div class="card ${c.el} ${cls}"><span class="el">${ICON[c.el]}</span><span class="pw">${c.pw}</span><span class="ic">${k.ic}</span><span class="nm">${k.nombre}</span></div>`;};
function render(v,onPick,onRematch){
  const rv=v.reveal;
  if(v.over&&!recorded){recorded=true;record(myName(),v.oppName,v.me,v.opp);}
  if(!v.over)recorded=false;
  let mid;
  if(v.over){
    const r=v.me>v.opp?'🏆 ¡Ganaste!':v.me<v.opp?'😵 Perdiste':'🤝 Empate';
    mid=`<div class="end"><h2>${r}</h2><p>${v.me} – ${v.opp}</p><button id="re">Revancha</button><button class="ghost" id="ho">Salir</button></div>`;
  }else if(rv){
    const r=rv.result>0?'¡Ganas la ronda!':rv.result<0?'Pierdes la ronda':'Empate';
    mid=`<div class="arena">${card(rv.theirs,'big')}<b>VS</b>${card(rv.mine,'big')}</div><h3 class="res r${rv.result}">${r}</h3>`;
  }else{
    mid=`<div class="arena"><div class="card back big ${v.oppPicked?'ready':''}">?</div><b>VS</b>${v.picked!==null?card(v.hand[v.picked],'big'):'<div class="card slot big"></div>'}</div>
    <p class="sub">${v.picked!==null?'Esperando al rival…':'Elige una carta'}</p>`;
  }
  const keepTimer=cleanup;
  go(`<main class="g"><header><span>Ronda ${Math.min(v.round,v.total)}/${v.total}</span><span class="sc">Tú ${v.me} · Rival ${v.opp}${(loadStats()[myName()]||{}).streak>1?` · 🔥${loadStats()[myName()].streak}`:''}</span></header>
  <section class="mid">${mid}</section>
  <p class="hint">🔥 vence 🌿 · 🌿 vence 💧 · 💧 vence 🔥 (+2)</p>
  <footer class="hand ${v.picked!==null||rv||v.over?'lock':'ready'}">${v.hand.map(c=>`<button class="hc ${c.used?'used':''} ${v.picked===c.id?'sel':''}" data-id="${c.id}" ${c.used||v.picked!==null||rv||v.over?'disabled':''}>${card(c)}</button>`).join('')}</footer></main>`,()=>{
    app.querySelectorAll('.hc').forEach(b=>b.onclick=()=>{navigator.vibrate&&navigator.vibrate(25);onPick(+b.dataset.id);});
    if(v.over){$('#re').onclick=onRematch;$('#ho').onclick=()=>{keepTimer();home();};}
  });
}
home();
