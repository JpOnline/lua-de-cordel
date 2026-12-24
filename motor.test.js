const assert = require('assert'), M = require('./motor.js');
const c = (t, cor = 'rosa', id = Math.random()) => ({ t, c: cor, id });
assert.equal(M.conta([c('raposa'), c('raposa'), c('raposa', 'azul')]).total, 2);
assert.equal(M.conta([c('raposa', 'azul')], [c('vento'), c('vento', 'azul')]).total, 1);
assert.equal(M.conta([c('viola'), c('viola'), c('violeiro')]).total, 11);
assert.equal(M.conta([c('lua', 'azul'), c('estrela'), c('estrela', 'verde')]).total, 6);
// Peleja: quem perde o desafio leva metade
{ const g = M.novo([{ nome: 'A' }, { nome: 'B' }]); g.fase = 'jogar'; g.js[0].mao = [c('viola'), c('viola'), c('viola')]; g.js[1].mao = [c('mandacaru'), c('mandacaru')];
  M.age(g, { a: 'peleja' }); g.fase = 'jogar'; M.age(g, { a: 'passar' }); assert.deepEqual(g.fim.ganho, [14, 1]); assert.throws(() => M.age(g, { a: 'monte' })); }
const como = {}, vit = {}; let rod = 0;
for (let k = 0; k < 1500; k++) {
  const n = 2 + k % 3, est = ['cautela', 'ousadia', 'colecao'], g = M.novo(Array.from({ length: n }, (_, i) => ({ nome: 'J' + i, estilo: est[(i + k) % 3] })));
  for (let p = 0; ; p++) {
    assert(p < 20000, 'partida sem fim');
    if (g.fase === 'fim') { como[g.fim.como + (g.fim.venceu ?? '')] = (como[g.fim.como + (g.fim.venceu ?? '')] || 0) + 1; rod++; if (g.fim.campeoes) break; M.age(g, { a: 'seguir' }); continue; }
    M.age(g, M.pensa(g));
    const ids = [...g.monte, ...g.varais.flat(), ...g.opcoes, ...(g.sobra ? [g.sobra] : []), ...g.js.flatMap(j => [...j.mao, ...j.mesa])].map(x => x.id);
    assert.equal(ids.length, 59); assert.equal(new Set(ids).size, 59);
  }
  for (const i of g.fim.campeoes) vit[g.js[i].estilo] = (vit[g.js[i].estilo] || 0) + 1;
}
console.log('ok', { rodadasPorPartida: rod / 1500, como, vit });
