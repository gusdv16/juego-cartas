// Lógica pura del Duelo. El anfitrión es la autoridad; el invitado solo recibe "vistas".
import {CATALOG} from './cartas.js';
export const ELEMS =['fuego','agua','planta'];
export const ICON = {fuego:'🔥',agua:'💧',planta:'🌿'};
const BEATS = {fuego:'planta',planta:'agua',agua:'fuego'};
export const ROUNDS = 5, BONUS = 2, ROUND_MS = 15000;
export const SPECIAL = {escudo:'🛡️', doble:'×2'}; // escudo: anula la ventaja elemental del rival · doble: duplica el poder

// Mano: ROUNDS cartas distintas del catálogo. `id` es el puesto en la mano; `cid` es la carta del catálogo (nombre e ícono).
// Siempre trae al menos un elemento de cada tipo y dos cartas especiales (escudo y doble).
export function makeHand(rng=Math.random){
  const pool=[...CATALOG],take=arr=>{const [c]=pool.splice(pool.indexOf(arr[Math.floor(rng()*arr.length)]),1);return c;};
  const cards=ELEMS.map(el=>take(pool.filter(c=>c.el===el)));
  while(cards.length<ROUNDS)cards.push(take(pool));
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  shuffle(cards);
  const [e,d]=shuffle([...cards.keys()]);
  return cards.map((c,id)=>({id,cid:c.id,el:c.el,pw:c.pw,...(id===e?{sp:'escudo'}:id===d?{sp:'doble'}:{})}));
}
export const eff=(a,b)=>a.pw*(a.sp==='doble'?2:1)+(BEATS[a.el]===b.el&&b.sp!=='escudo'?BONUS:0);
export function resolve(a,b){const x=eff(a,b),y=eff(b,a);return x>y?1:x<y?-1:0;}

export class Duel{
  constructor(rng=Math.random){this.rng=rng;this.reset();}
  reset(){
    this.hands={host:makeHand(this.rng),guest:makeHand(this.rng)};
    this.used={host:new Set(),guest:new Set()};
    this.picks={host:null,guest:null};
    this.score={host:0,guest:0};
    this.round=1;this.reveal=null;this.over=false;this.deadline=Date.now()+ROUND_MS;
  }
  // Tiempo agotado: juega una carta libre al azar por cada lado que no eligió.
  autoPick(){
    for(const s of ['host','guest']){
      if(this.picks[s]!==null)continue;
      const free=this.hands[s].filter(c=>!this.used[s].has(c.id));
      if(free.length)this.pick(s,free[Math.floor(this.rng()*free.length)].id);
    }
  }
  pick(side,id){
    if(this.over||this.reveal||this.picks[side]!==null||this.used[side].has(id))return false;
    this.picks[side]=id;
    if(this.picks.host!==null&&this.picks.guest!==null)this.#settle();
    return true;
  }
  #settle(){
    const h=this.hands.host[this.picks.host],g=this.hands.guest[this.picks.guest];
    const r=resolve(h,g);
    if(r>0)this.score.host++;else if(r<0)this.score.guest++;
    this.used.host.add(h.id);this.used.guest.add(g.id);
    this.reveal={host:h,guest:g,result:r};
  }
  next(){
    if(!this.reveal)return;
    this.reveal=null;this.picks={host:null,guest:null};
    if(this.round>=ROUNDS)this.over=true;else{this.round++;this.deadline=Date.now()+ROUND_MS;}
  }
  viewFor(side){
    const o=side==='host'?'guest':'host',rv=this.reveal;
    return{
      round:this.round,total:ROUNDS,over:this.over,
      left:rv||this.over?null:Math.max(0,this.deadline-Date.now()),ms:ROUND_MS,
      hand:this.hands[side].map(c=>({...c,used:this.used[side].has(c.id)})),
      picked:this.picks[side],oppPicked:this.picks[o]!==null,
      me:this.score[side],opp:this.score[o],
      reveal:rv?{mine:rv[side],theirs:rv[o],result:side==='host'?rv.result:-rv.result}:null,
    };
  }
}
