import {Duel,resolve,makeHand} from './src/game.js';
import {Trampa,botAction,rankOf} from './src/trampa.js';
let n=0;const ok=(c,m)=>{if(!c)throw new Error(m);n++;};
ok(resolve({el:'fuego',pw:3},{el:'planta',pw:4})===1,'fuego+2 vence 4');
ok(resolve({el:'fuego',pw:3},{el:'fuego',pw:3})===0,'empate');
ok(resolve({el:'planta',pw:1},{el:'fuego',pw:2})===-1,'');
const g=new Duel();
for(let r=1;r<=5;r++){
  ok(g.pick('host',r-1),'pick host');ok(!g.pick('host',r-1),'no doble pick');
  ok(!g.reveal,'espera al rival');ok(g.pick('guest',r-1),'pick guest');ok(!!g.reveal,'revela');
  ok(g.viewFor('guest').hand.length===5,'mano');g.next();
}
ok(g.over,'termina tras 5');ok(g.score.host+g.score.guest<=5,'puntaje');
ok(resolve({el:'fuego',pw:2,sp:'doble'},{el:'fuego',pw:3})===1,'doble 4>3');
ok(resolve({el:'fuego',pw:3},{el:'planta',pw:2,sp:'escudo'})===1,'escudo anula ventaja: 3>2');
ok(resolve({el:'fuego',pw:1},{el:'planta',pw:2})===1,'sin escudo: 1+2>2? no');
for(let i=0;i<200;i++){const h=makeHand();ok(new Set(h.map(c=>c.el)).size===3,'3 elementos');ok(h.filter(c=>c.sp==='escudo').length===1&&h.filter(c=>c.sp==='doble').length===1,'especiales');}
const a=new Duel();a.autoPick();ok(!!a.reveal&&a.picks.host!==null&&a.picks.guest!==null,'autoPick');ok(a.viewFor('host').left===null,'sin barra en reveal');
const b=new Duel();ok(b.viewFor('host').left>14000,'tiempo');
// Trampa
{const t=new Trampa(3,Math.random,0);ok(t.hands.reduce((a,h)=>a+h.length,0)===52&&t.hands[0].length===18,'reparto');ok(new Trampa(4).hands.every(h=>h.length===6),'mano corta');
 const c=t.hands[0].find(x=>rankOf(x)===0);const bad=t.hands[0].find(x=>rankOf(x)!==0);
 ok(!t.doubt(0),'no se duda sin jugada');ok(!t.play(1,[t.hands[1][0]]),'turno ajeno');
 ok(t.play(0,[bad]),'jugar mentira');ok(t.last.count===1&&t.turn===1,'turno 1');
 ok(t.doubt(1),'dudar');ok(t.reveal.truthful===false&&t.hands[0].length===18&&t.pile.length===0&&t.turn===1,'miente: recoge y abre quien dudó');
 t.reveal=null;}
{const t=new Trampa(2);t.hands[0]=[0];t.hands[1]=[1,2];t.hands[1].push(...[]);t.pile=[];
 ok(t.play(0,[0]),'última carta');ok(t.pendingWin===0&&!t.play(1,[1]),'debe dudar o aceptar');ok(t.pass(1)&&t.winner===0,'acepta: gana');}
{const t=new Trampa(2);t.hands[0]=[14];t.hands[1]=[1];ok(t.play(0,[14]),'');ok(t.doubt(1)&&!t.reveal.truthful&&t.winner===null&&t.hands[0].length===1,'14 es 2♥, no A: miente');}
{const t=new Trampa(2);t.hands[0]=[0];t.hands[1]=[1];t.play(0,[0]);ok(t.doubt(1)&&t.reveal.truthful&&t.winner===0,'dijo A y era A: gana');}
for(let n=2;n<=6;n++)for(let k=0;k<30;k++){const t=new Trampa(n);let s=0;
 while(t.winner===null&&s++<4000){t.reveal=null;const a=botAction(t,t.turn);ok(a.type==='doubt'?t.doubt(t.turn):t.play(t.turn,a.ids),'bot válido');
  ok(t.hands.reduce((x,h)=>x+h.length,0)+t.pile.length===t.total,'cartas constantes');}
 ok(t.winner!==null,'termina n='+n);}
console.log('OK',n,'checks',JSON.stringify(g.score));