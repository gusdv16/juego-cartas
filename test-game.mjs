import {Duel,resolve} from './src/game.js';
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
console.log('OK',n,'checks',JSON.stringify(g.score));