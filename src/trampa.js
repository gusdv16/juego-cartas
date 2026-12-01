// Lógica pura de Trampa ("Mentira"/"Lo dudo"). El anfitrión es la autoridad; los demás reciben "vistas".
// Mazo de 52 repartido entre todos. En cada turno se juegan 1-4 cartas boca abajo diciendo que son del valor que toca
// (A, 2, 3... K, y vuelta a empezar). El siguiente puede dudar: si mentías recoges la pila, si decías la verdad la recoge quien dudó.
// Gana quien se queda sin cartas (si al jugar la última nadie logra descubrir la mentira).
export const RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
export const SUITS=['♠','♥','♦','♣'];
export const rankOf=id=>id%13, suitOf=id=>Math.floor(id/13);
export const sortHand=h=>[...h].sort((a,b)=>rankOf(a)-rankOf(b)||suitOf(a)-suitOf(b));
export const MIN_P=2, MAX_P=6;

export class Trampa{
  // hand = cartas iniciales por jugador (0 = repartir todo el mazo). Con pocas cartas la partida es mucho más corta.
  constructor(n,rng=Math.random,hand=6){this.n=n;this.rng=rng;this.hand=hand;this.reset();}
  reset(){
    const d=Array.from({length:52},(_,i)=>i);
    for(let i=51;i>0;i--){const j=Math.floor(this.rng()*(i+1));[d[i],d[j]]=[d[j],d[i]];}
    this.hands=Array.from({length:this.n},()=>[]);
    const used=this.hand?Math.min(52,this.hand*this.n):52;
    d.slice(0,used).forEach((c,i)=>this.hands[i%this.n].push(c));this.total=used;
    this.pile=[];this.turn=0;this.step=0;this.last=null;this.pendingWin=null;this.reveal=null;this.winner=null;
  }
  get required(){return this.step%13;}
  #busy(){return this.winner!==null||this.reveal!==null;}
  play(p,ids){
    if(this.#busy()||p!==this.turn||this.pendingWin!==null)return false;
    if(!Array.isArray(ids)||ids.length<1||ids.length>4||new Set(ids).size!==ids.length)return false;
    if(!ids.every(id=>this.hands[p].includes(id)))return false;
    this.hands[p]=this.hands[p].filter(c=>!ids.includes(c));
    this.pile.push(...ids);
    this.last={p,count:ids.length,rank:this.required,cards:[...ids]};
    this.step++;
    if(this.hands[p].length===0)this.pendingWin=p;
    this.turn=(p+1)%this.n;
    return true;
  }
  doubt(p){
    if(this.#busy()||p!==this.turn||!this.last)return false;
    const l=this.last,truthful=l.cards.every(id=>rankOf(id)===l.rank),loser=truthful?p:l.p;
    this.hands[loser].push(...this.pile);this.pile=[];
    this.reveal={doubter:p,target:l.p,cards:l.cards,rank:l.rank,truthful,loser};
    if(truthful&&this.pendingWin===l.p)this.winner=l.p;
    this.pendingWin=null;this.last=null;
    this.turn=truthful?l.p:p; // quien ganó el careo abre la nueva pila
    return true;
  }
  pass(p){ // aceptar que el rival se quedó sin cartas
    if(this.#busy()||p!==this.turn||this.pendingWin===null)return false;
    this.winner=this.pendingWin;return true;
  }
  viewFor(p){
    const l=this.last,rv=this.reveal;
    return{
      me:p,n:this.n,turn:this.turn,required:RANKS[this.required],hand:sortHand(this.hands[p]),
      counts:this.hands.map(h=>h.length),pile:this.pile.length,
      last:l&&{by:l.p,count:l.count,rank:RANKS[l.rank]},pendingWin:this.pendingWin,
      reveal:rv&&{...rv,rank:RANKS[rv.rank]},winner:this.winner,
    };
  }
}

// Bot sencillo: duda según cuántas cartas se dijeron (y las que él mismo tiene de ese valor); si no tiene la carta, miente.
export function botAction(g,p,rng=Math.random){
  const hand=g.hands[p];
  if(g.last){
    if(g.pendingWin!==null)return{type:'doubt'};
    const own=hand.filter(c=>rankOf(c)===g.last.rank).length;
    if(g.last.count+own>4)return{type:'doubt'};
    const pr=0.12+0.15*(g.last.count-1)+(g.hands[g.last.p].length<=3?0.25:0);
    if(rng()<pr)return{type:'doubt'};
  }
  const mine=hand.filter(c=>rankOf(c)===g.required);
  if(mine.length&&rng()<0.8)return{type:'play',ids:mine.slice(0,1+Math.floor(rng()*mine.length))};
  const pool=[...hand],k=Math.min(pool.length,rng()<0.7?1:2),ids=[];
  while(ids.length<k)ids.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
  return{type:'play',ids};
}
