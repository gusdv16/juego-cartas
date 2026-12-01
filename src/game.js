// Lógica pura del Duelo. El anfitrión es la autoridad; el invitado solo recibe "vistas".
import {CATALOG} from './cartas.js';
export const ELEMS =['fuego','agua','planta'];
export const ICON = {fuego:'🔥',agua:'💧',planta:'🌿'};
const BEATS = {fuego:'planta',planta:'agua',agua:'fuego'};
export const ROUNDS = 5, BONUS = 2;

// Mano: ROUNDS cartas distintas del catálogo. `id` es el puesto en la mano; `cid` es la carta del catálogo (nombre e ícono).
export function makeHand(rng=Math.random){
  const pool=[...CATALOG];
  return Array.from({length:ROUNDS},(_,id)=>{const [c]=pool.splice(Math.floor(rng()*pool.length),1);return{id,cid:c.id,el:c.el,pw:c.pw};});
}
export const eff=(a,b)=>a.pw+(BEATS[a.el]===b.el?BONUS:0);
export function resolve(a,b){const x=eff(a,b),y=eff(b,a);return x>y?1:x<y?-1:0;}

export class Duel{
  constructor(rng=Math.random){this.rng=rng;this.reset();}
  reset(){
    this.hands={host:makeHand(this.rng),guest:makeHand(this.rng)};
    this.used={host:new Set(),guest:new Set()};
    this.picks={host:null,guest:null};
    this.score={host:0,guest:0};
    this.round=1;this.reveal=null;this.over=false;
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
    if(this.round>=ROUNDS)this.over=true;else this.round++;
  }
  viewFor(side){
    const o=side==='host'?'guest':'host',rv=this.reveal;
    return{
      round:this.round,total:ROUNDS,over:this.over,
      hand:this.hands[side].map(c=>({...c,used:this.used[side].has(c.id)})),
      picked:this.picks[side],oppPicked:this.picks[o]!==null,
      me:this.score[side],opp:this.score[o],
      reveal:rv?{mine:rv[side],theirs:rv[o],result:side==='host'?rv.result:-rv.result}:null,
    };
  }
}
