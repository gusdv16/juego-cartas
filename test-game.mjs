import {Duel,resolve,makeHand} from './src/game.js';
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
console.log('OK',n,'checks',JSON.stringify(g.score));