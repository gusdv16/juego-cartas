import './style.css';
import {Duel,ICON,SPECIAL} from './game.js';
import {Trampa,botAction,RANKS,SUITS,rankOf,suitOf,MAX_P,MIN_P} from './trampa.js';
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
  <button id="h">Crear partida</button><button id="j">Unirme</button><button id="p" class="ghost">Practicar contra bot</button><button id="tr">🃏 Trampa (2-6 jugadores)</button><button id="r" class="ghost">🏆 Récords</button></main>`,()=>{
    const save=()=>{localStorage.setItem('duelo.name',$('#nm').value.trim()||'Jugador');};
    $('#nm').oninput=save;
    $('#h').onclick=()=>{save();hostFlow();};$('#j').onclick=()=>{save();joinFlow();};$('#p').onclick=practice;$('#tr').onclick=()=>{save();TR.players=[];trHostLobby();};$('#r').onclick=records;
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

// Tiempo por ronda: al vencer, juega al azar por quien no eligió.
function armRound(game,act,st){
  clearTimeout(st.rt);
  if(game.reveal||game.over)return;
  st.rt=setTimeout(()=>{
    if(game.reveal||game.over)return;
    for(const s of ['host','guest']){
      if(game.picks[s]!==null)continue;
      const free=game.hands[s].filter(c=>!game.used[s].has(c.id));
      if(free.length)act(s,free[Math.floor(Math.random()*free.length)].id);
    }
  },Math.max(0,game.deadline-Date.now())+50);
}
function runHost(t){
  const game=new Duel();let timer=null;
  guestName='Rival';curNet={t,host:true};
  const st={rt:null};
  const push=()=>{render({...game.viewFor('host'),oppName:guestName},id=>act('host',id),rematch);t.send({t:'view',v:{...game.viewFor('guest'),oppName:myName()}});armRound(game,act,st);};
  const act=(side,id)=>{
    if(!game.pick(side,id))return;
    push();
    if(game.reveal){clearTimeout(timer);timer=setTimeout(()=>{game.next();push();},2800);}
  };
  const rematch=()=>{game.reset();push();};
  t.onmessage=m=>{if(miniMsg(m,true))return;if(m.t==='hello'){guestName=String(m.name||'Rival').slice(0,16);push();}if(m.t==='pick')act('guest',m.id);if(m.t==='rematch')rematch();};
  t.onclose=()=>{clearTimeout(timer);clearTimeout(st.rt);lost();};
  push();
  cleanup=()=>{};
}
function runGuest(t){
  t.send({t:'hello',name:myName()});curNet={t,host:false};
  t.onmessage=m=>{if(m.t==='trlobby'||m.t==='trview')return trGuestMsg(m,t);if(miniMsg(m,false))return;if(m.t==='view')render(m.v,id=>t.send({t:'pick',id}),()=>t.send({t:'rematch'}));};
  t.onclose=lost;
}
function lost(){curNet=null;lastOver=null;miniActive=false;go('<main class="c"><h2>Se perdió la conexión 😕</h2><button id="b">Volver</button></main>',()=>$('#b').onclick=home);}

function practice(){
  curNet=null;
  const game=new Duel();let timer=null;const st={rt:null};
  const push=()=>{
    render(game.viewFor('host'),id=>act('host',id),()=>{game.reset();push();});
    cleanup=()=>{clearTimeout(timer);clearTimeout(st.rt);};
    armRound(game,act,st);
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
  return`<div class="card ${c.el} ${c.sp?'sp-'+c.sp:''} ${cls}">${c.sp?`<span class="sp">${SPECIAL[c.sp]}</span>`:''}<span class="el">${ICON[c.el]}</span><span class="pw">${c.pw}</span><span class="ic">${k.ic}</span><span class="nm">${k.nombre}</span></div>`;};
// Minijuego de clicks entre partidas: 10 s, un tema al azar. Récord personal por tema en localStorage.
const MINI=[
  {id:'galletas',title:'🍪 Comegalletas',btn:'😋',tip:'¡Toca para comer galletas!',
   stage:n=>`<div class="face">😋</div><div class="pile">${'🍪'.repeat(6-Math.floor((n%12)/2))}</div>`},
  {id:'pesas',title:'🏋️ Pesas',btn:'💪',tip:'¡Toca para levantar!',
   stage:n=>`<div class="face">${n%2?'🏋️':'🧍'}</div><div class="pile">${'🏅'.repeat(Math.min(8,Math.floor(n/10)))}</div>`},
  {id:'carrera',title:'🏃 Carrera',btn:'👟',tip:'¡Toca para correr! Meta: 60 pasos',goal:60,
   stage:n=>`<div class="track"><span style="left:${Math.min(88,n/60*88)}%">${n%2?'🏃':'🏃‍♂️'}</span><b>🏁</b></div>`},
  {id:'bote',title:'🛶 Bote que se hunde',btn:'🪣',tip:'¡Toca para sacar agua!',sink:true,
   stage:(n,L)=>`<div class="boat"><span>🛶</span><div class="water" style="height:${Math.min(100,L)}%"></div></div>`},
];
let lastMini=-1,curNet=null,lastOver=null,miniActive=false,oppScore=null,oppCb=null;
// Minijuego simultáneo: el anfitrión elige el tema y avisa; cada uno juega y se mandan el puntaje.
function askMini(){
  if(!curNet||!lastOver||miniActive)return;
  if(curNet.host){const i=Math.floor(Math.random()*MINI.length);curNet.t.send({t:'mini',i});minigame(lastOver,i,curNet.t);}
  else curNet.t.send({t:'minireq'});
}
function miniMsg(m,host){
  if(m.t==='miniscore'){oppScore=m.sc;oppCb&&oppCb();return true;}
  if(host&&m.t==='minireq'){askMini();return true;}
  if(!host&&m.t==='mini'){if(lastOver&&!miniActive)minigame(lastOver,m.i,curNet&&curNet.t);return true;}
  return false;
}
function minigame(back,forced,net){
  let i=forced;
  if(i==null){do{i=Math.floor(Math.random()*MINI.length);}while(i===lastMini&&MINI.length>1);}
  lastMini=i;oppScore=null;oppCb=null;miniActive=true;
  const t=MINI[i],MS=10000,fmt=sc=>t.goal&&sc>60?(MS/1000-(sc-60)).toFixed(2)+' s':Math.floor(sc)+'',bests=JSON.parse(localStorage.getItem('duelo.mini')||'{}');
  go(`<main class="c mini"><h2>${t.title}</h2><p class="sub" id="ms">${t.tip} · 10 s · Récord: ${bests[t.id]||0}</p>
  <div class="stage" id="stg"></div><div class="tb"><i id="tb"></i></div>
  <button class="tap" id="tap">${t.btn}</button><p class="big" id="cnt">0</p><button class="ghost" id="bk">Volver</button></main>`,()=>{
    let n=0,L=30,started=false,done=false,t0=0,iv=null,sc=0,cd=null;
    const draw=()=>{$('#stg').innerHTML=t.stage(n,L);$('#cnt').textContent=n;};
    const end=msg=>{
      if(done)return;done=true;clearInterval(iv);
      sc=n;if(t.goal&&n>=t.goal)sc=60+Math.max(0,MS-(Date.now()-t0))/1000;
      const nb=n>(bests[t.id]||0);if(nb){bests[t.id]=n;localStorage.setItem('duelo.mini',JSON.stringify(bests));}
      go(`<main class="c mini"><h2>${msg}</h2><p class="big">${n}</p><p class="sub">${nb?'🎉 ¡Nuevo récord!':'Récord: '+(bests[t.id]||0)}</p>${net?'<p id="vs"></p>':''}
      <button id="ot">Otra vez</button><button class="ghost" id="bk">Volver</button></main>`,()=>{
        miniActive=false;
        // Bloqueo breve: quien sigue tocando por inercia no debe pulsar los botones antes de ver el resultado.
        const ob=$('#ot'),bb=$('#bk');let lock=3;ob.disabled=bb.disabled=true;ob.textContent='Otra vez (3)';
        const li=setInterval(()=>{lock--;if(lock<=0){clearInterval(li);ob.disabled=bb.disabled=false;ob.textContent='Otra vez';}else ob.textContent='Otra vez ('+lock+')';},600);
        cleanup=()=>clearInterval(li);
        if(net){
          const showVs=()=>{const e=$('#vs');if(!e)return;e.textContent=oppScore==null?'Rival jugando…':`Rival: ${fmt(oppScore)} · ${sc>oppScore?'🏆 ¡Ganaste el minijuego!':sc<oppScore?'😵 Perdiste':'🤝 Empate'}`;};
          oppCb=showVs;showVs();net.send({t:'miniscore',sc});
          $('#ot').onclick=()=>{oppCb=null;askMini();};
        }else $('#ot').onclick=()=>minigame(back);
        $('#bk').onclick=()=>{oppCb=null;back();};
      });
    };
    const tick=()=>{
      const el=Date.now()-t0;
      if(t.sink)L+=0.6; // 12%/s
      $('#tb').style.width=Math.max(0,100-el/MS*100)+'%';draw();
      if(t.sink&&L>=100)return end('¡Te hundiste! 🫧');
      if(el>=MS)end('¡Tiempo!');
    };
    $('#tap').onpointerdown=e=>{
      e.preventDefault();if(done)return;
      if(!started)return;
      n++;if(t.sink)L=Math.max(0,L-2);
      navigator.vibrate&&navigator.vibrate(10);
      if(t.goal&&n>=t.goal){draw();return end('¡Llegaste a la meta! '+((Date.now()-t0)/1000).toFixed(2)+' s');}
      draw();
    };
    $('#bk').onclick=()=>{clearInterval(iv);back();};
    cleanup=()=>{done=true;clearInterval(iv);clearInterval(cd);miniActive=false;};
    draw();
    // Cuenta regresiva 3-2-1 para que ambos arranquen a la vez; los toques se ignoran hasta el "¡YA!".
    const tapBtn=$('#tap');tapBtn.disabled=true;let c=3;
    const show=()=>{$('#stg').innerHTML='<div class="cd">'+(c>0?c:'¡YA!')+'</div>';$('#ms').textContent=c>0?'Prepárate…':'¡Dale!';};
    show();
    cd=setInterval(()=>{
      c--;show();
      if(c<=0){clearInterval(cd);tapBtn.disabled=false;started=true;t0=Date.now();iv=setInterval(tick,50);}
    },900);
  });
}


// ───────── Trampa (2-6 jugadores): el anfitrión es el servidor, los demás se unen con "Unirme" (QR) y se pueden sumar bots ─────────
const TR={players:[],game:null,hand:6,rv:null,bt:null,screen:''};
let trSel=new Set();
const trNames=()=>TR.players.map(p=>p.name);
const trSend=(p,m)=>p.t&&p.t.send(m);
function trBroadcastLobby(){TR.players.forEach((p,i)=>p.kind==='guest'&&trSend(p,{t:'trlobby',names:trNames(),you:i}));}
function trExit(){clearTimeout(TR.rv);clearTimeout(TR.bt);TR.players.forEach(p=>{if(p.kind==='guest'){p.t.onclose=null;try{p.t.close();}catch{}}});TR.players=[];TR.game=null;TR.screen='';home();}

function trHostLobby(){
  if(!TR.players.length)TR.players=[{kind:'host',name:myName()},{kind:'bot',name:'Bot 1'}];
  TR.screen='lobby';TR.game=null;
  const n=TR.players.length;
  go(`<main class="c"><h2>🃏 Trampa</h2><p class="sub">Gana quien se queda sin cartas. Puedes mentir al jugar… si te dudan y mentías, recoges la pila.</p>
  <ul class="pls">${TR.players.map((p,i)=>`<li>${p.kind==='host'?'👑':p.kind==='bot'?'🤖':'📱'} ${esc(p.name)}${p.kind==='bot'?`<button class="x" data-i="${i}">✕</button>`:''}</li>`).join('')}</ul>
  <button id="ad" ${n>=MAX_P?'disabled':''}>＋ Jugador (QR)</button><button class="ghost" id="ab" ${n>=MAX_P?'disabled':''}>＋ Bot</button>
  <label class="sub">Cartas por jugador <select id="hs"><option value="6">6 (partida corta)</option><option value="10">10</option><option value="0">Mazo completo (larga)</option></select></label>
  <button id="go" ${n<MIN_P?'disabled':''}>▶️ Empezar (${n} jugadores)</button><button class="ghost" id="bk">Volver</button></main>`,()=>{
    $('#hs').value=String(TR.hand);$('#hs').onchange=e=>{TR.hand=+e.target.value;};
    $('#ad').onclick=trAddPlayer;
    $('#ab').onclick=()=>{const k=TR.players.filter(p=>p.kind==='bot').length;TR.players.push({kind:'bot',name:'Bot '+(k+1)});trBroadcastLobby();trHostLobby();};
    app.querySelectorAll('.x').forEach(b=>b.onclick=()=>{TR.players.splice(+b.dataset.i,1);trBroadcastLobby();trHostLobby();});
    $('#go').onclick=trStart;$('#bk').onclick=trExit;
  });
}
async function trAddPlayer(){
  go('<main class="c"><h2>Preparando…</h2></main>');
  const h=await hostStart(),t=h.transport;
  t.onmessage=m=>trHostMsg(t,m);
  t.onopen=()=>{TR.players.push({kind:'guest',name:'Jugador',t});trBroadcastLobby();if(TR.screen==='lobby')trHostLobby();};
  t.onclose=()=>trGuestLeft(t);
  const back=()=>{if(!TR.players.some(p=>p.t===t)){t.onclose=null;try{t.close();}catch{}}trHostLobby();};
  go(`<main class="c"><h2>1. Que el jugador escanee esto (con "Unirme")</h2><canvas id="qr"></canvas>
  <details><summary>¿No escanea? Copiar código</summary><textarea readonly>${h.code}</textarea></details>
  <button id="n">2. Escanear su respuesta</button><button class="ghost" id="b">Cancelar</button></main>`,async()=>{
    await qrToCanvas($('#qr'),h.code);$('#b').onclick=back;
    $('#n').onclick=()=>scanFlow('Escanea el QR de respuesta del jugador',async ans=>{
      go('<main class="c"><h2>Conectando…</h2><p class="sub" id="st"></p></main>',()=>{watch(h.pc,s=>{const e=$('#st');if(e)e.textContent=s;});});
      try{await h.accept(ans);}catch(e){go('<main class="c"><h2>Código inválido</h2><button id="b">Volver</button></main>',()=>$('#b').onclick=back);}
    },back,true);
  });
}
function trHostMsg(t,m){
  const i=TR.players.findIndex(p=>p.t===t);
  if(m.t==='hello'&&i>=0){TR.players[i].name=String(m.name||'Jugador').slice(0,16);trBroadcastLobby();if(TR.screen==='lobby')trHostLobby();return;}
  if(i<0||!TR.game)return;
  if(m.t==='trplay')trAct(i,'play',m.ids);else if(m.t==='trdoubt')trAct(i,'doubt');else if(m.t==='trpass')trAct(i,'pass');
}
function trGuestLeft(t){
  const i=TR.players.findIndex(p=>p.t===t);if(i<0)return;
  if(TR.game){TR.players[i]={kind:'bot',name:TR.players[i].name+' 🤖'};trPush();}
  else{TR.players.splice(i,1);trBroadcastLobby();if(TR.screen==='lobby')trHostLobby();}
}
function trStart(){
  TR.game=new Trampa(TR.players.length,Math.random,TR.hand);TR.screen='game';trSel=new Set();trPush();
}
function trAct(p,type,ids){
  const g=TR.game;if(!g)return;
  const ok=type==='play'?g.play(p,ids):type==='doubt'?g.doubt(p):g.pass(p);
  if(!ok)return;
  clearTimeout(TR.rv);trPush();
  if(g.reveal)TR.rv=setTimeout(()=>{g.reveal=null;trPush();},3600);
}
function trView(i){return{...TR.game.viewFor(i),names:trNames(),kinds:TR.players.map(p=>p.kind)};}
function trPush(){
  const g=TR.game;if(!g)return;
  trRender(trView(0),{play:ids=>trAct(0,'play',ids),doubt:()=>trAct(0,'doubt'),pass:()=>trAct(0,'pass'),rematch:()=>trStart(),exit:trExit});
  TR.players.forEach((p,i)=>p.kind==='guest'&&trSend(p,{t:'trview',v:trView(i)}));
  trBot();
}
function trBot(){
  const g=TR.game;clearTimeout(TR.bt);
  if(!g||g.winner!==null||g.reveal||TR.players[g.turn].kind!=='bot')return;
  TR.bt=setTimeout(()=>{const p=g.turn;if(TR.game!==g||TR.players[p].kind!=='bot')return;const a=botAction(g,p);trAct(p,a.type,a.ids);},900+Math.random()*1100);
}
// Invitado: recibe la sala y las vistas del anfitrión
function trGuestMsg(m,t){
  const exit=()=>{t.onclose=null;try{t.close();}catch{}trSel=new Set();home();};
  if(m.t==='trlobby'){
    go(`<main class="c"><h2>🃏 Trampa</h2><ul class="pls">${m.names.map((n,i)=>`<li>${i===0?'👑':'📱'} ${esc(n)}${i===m.you?' (tú)':''}</li>`).join('')}</ul>
    <p class="sub">Esperando que el anfitrión empiece…</p><button class="ghost" id="bk">Salir</button></main>`,()=>{$('#bk').onclick=exit;});
  }else if(m.t==='trview'){
    trRender(m.v,{play:ids=>t.send({t:'trplay',ids}),doubt:()=>t.send({t:'trdoubt'}),pass:()=>t.send({t:'trpass'}),rematch:null,exit});
  }
}
const trCard=(id,cls='')=>{const s=suitOf(id);return `<button class="pc ${s===1||s===2?'red':''} ${cls}" data-id="${id}">${RANKS[rankOf(id)]}<small>${SUITS[s]}</small></button>`;};
const trFace=id=>{const s=suitOf(id);return `<span class="pf ${s===1||s===2?'red':''}">${RANKS[rankOf(id)]}${SUITS[s]}</span>`;};
function trRender(v,A){
  const me=v.me,nm=i=>esc(v.names[i]),myTurn=v.turn===me&&!v.reveal&&v.winner===null;
  for(const id of [...trSel])if(!v.hand.includes(id))trSel.delete(id);
  let info;
  if(v.reveal){
    const r=v.reveal;
    info=`<div class="rvl">${r.cards.map(trFace).join('')}</div><h3 class="res ${r.truthful?'r-1':'r1'}">${nm(r.doubter)} dudó de ${nm(r.target)}: ${r.truthful?'¡decía la verdad!':'¡mentía!'}</h3><p class="sub">${nm(r.loser)} recoge la pila</p>`;
  }else if(v.winner!==null){
    info=`<h2>🏆 Ganó ${nm(v.winner)}${v.winner===me?' (¡tú!)':''}</h2>${A.rematch?'<button id="re">Revancha</button>':'<p class="sub">Esperando al anfitrión…</p>'}<button class="ghost" id="ex">Salir</button>`;
  }else{
    info=`<div class="pilev">🂠 <b>${v.pile}</b></div>
    <p>${myTurn?'<b>Tu turno</b>':'Turno de <b>'+nm(v.turn)+'</b>'} · toca jugar: <span class="req">${v.required}</span></p>
    ${v.last?`<p class="sub">${nm(v.last.by)} dijo: ${v.last.count} × ${v.last.rank}</p>`:'<p class="sub">Pila vacía: abre la jugada</p>'}
    ${v.pendingWin!==null?`<p class="warn">⚠️ ${nm(v.pendingWin)} se quedó sin cartas${myTurn?': ¿dudas?':''}</p>`:''}`;
  }
  const acts=myTurn?(v.pendingWin!==null
    ?'<button id="db">¡MENTIRA! 🤥</button><button class="ghost" id="ps">Aceptar (gana '+nm(v.pendingWin)+')</button>'
    :'<button id="pl" disabled>Jugar</button>'+(v.last?'<button class="ghost" id="db">¡MENTIRA! 🤥</button>':'')):'';
  go(`<main class="tr"><header class="trh">${v.names.map((n,i)=>`<div class="pl ${i===v.turn&&v.winner===null?'turn':''} ${i===me?'me':''}">${v.kinds[i]==='bot'?'🤖':i===0?'👑':'📱'} ${esc(n)}<b>${v.counts[i]}</b></div>`).join('')}</header>
  <section class="mid">${info}</section><div class="acts">${acts}</div>
  <footer class="trhand">${v.hand.map(id=>trCard(id,trSel.has(id)?'sel':'')).join('')}</footer></main>`,()=>{
    const pl=$('#pl'),upd=()=>{if(pl){pl.disabled=!(trSel.size>=1&&trSel.size<=4);pl.textContent=trSel.size?`Jugar ${trSel.size} como «${v.required}»`:'Elige 1-4 cartas';}};
    upd();
    app.querySelectorAll('.pc').forEach(b=>b.onclick=()=>{if(!myTurn||v.pendingWin!==null)return;const id=+b.dataset.id;trSel.has(id)?trSel.delete(id):trSel.add(id);b.classList.toggle('sel');upd();});
    if(pl)pl.onclick=()=>{const ids=[...trSel];trSel=new Set();navigator.vibrate&&navigator.vibrate(20);A.play(ids);};
    if($('#db'))$('#db').onclick=()=>A.doubt();
    if($('#ps'))$('#ps').onclick=()=>A.pass();
    if($('#re'))$('#re').onclick=()=>{trSel=new Set();A.rematch();};
    if($('#ex'))$('#ex').onclick=A.exit;
  });
}

function render(v,onPick,onRematch){
  const rv=v.reveal;
  if(v.over&&!recorded){recorded=true;record(myName(),v.oppName,v.me,v.opp);}
  if(!v.over)recorded=false;
  lastOver=v.over?()=>render(v,onPick,onRematch):null;
  let mid;
  if(v.over){
    const r=v.me>v.opp?'🏆 ¡Ganaste!':v.me<v.opp?'😵 Perdiste':'🤝 Empate';
    mid=`<div class="end"><h2>${r}</h2><p>${v.me} – ${v.opp}</p><button id="re">Revancha</button><button class="ghost" id="mg">🎮 Minijuego</button><button class="ghost" id="ho">Salir</button></div>`;
  }else if(rv){
    const r=rv.result>0?'¡Ganas la ronda!':rv.result<0?'Pierdes la ronda':'Empate';
    const fx=x=>x>0?'win':x<0?'lose':'';
    mid=`<div class="arena">${card(rv.theirs,'big flip '+fx(-rv.result))}<b>VS</b>${card(rv.mine,'big flip d2 '+fx(rv.result))}</div><h3 class="res r${rv.result}">${r}</h3>`;
  }else{
    mid=`<div class="arena"><div class="card back big ${v.oppPicked?'ready':''}">?</div><b>VS</b>${v.picked!==null?card(v.hand[v.picked],'big'):'<div class="card slot big"></div>'}</div>
    <p class="sub">${v.picked!==null?'Esperando al rival…':'Elige una carta'}</p>`;
  }
  const keepTimer=cleanup;
  go(`<main class="g"><header><span>Ronda ${Math.min(v.round,v.total)}/${v.total}</span><span class="sc">Tú ${v.me} · Rival ${v.opp}${(loadStats()[myName()]||{}).streak>1?` · 🔥${loadStats()[myName()].streak}`:''}</span></header>${v.left!=null?`<div class="bar"><i style="animation-duration:${v.ms}ms;animation-delay:-${v.ms-v.left}ms"></i></div>`:''}
  <section class="mid">${mid}</section>
  <p class="hint">🔥 vence 🌿 · 🌿 vence 💧 · 💧 vence 🔥 (+2) · 🛡️ anula la ventaja rival · ×2 duplica el poder</p>
  <footer class="hand ${v.picked!==null||rv||v.over?'lock':'ready'}">${v.hand.map(c=>`<button class="hc ${c.used?'used':''} ${v.picked===c.id?'sel':''}" data-id="${c.id}" ${c.used||v.picked!==null||rv||v.over?'disabled':''}>${card(c)}</button>`).join('')}</footer></main>`,()=>{
    app.querySelectorAll('.hc').forEach(b=>b.onclick=()=>{navigator.vibrate&&navigator.vibrate(25);onPick(+b.dataset.id);});
    if(v.over){$('#mg').onclick=()=>curNet?askMini():minigame(()=>render(v,onPick,onRematch));$('#re').onclick=onRematch;$('#ho').onclick=()=>{keepTimer();home();};}
  });
}
home();
