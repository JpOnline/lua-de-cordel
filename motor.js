// Motor de regras de Lua de Cordel: estado em JSON puro, sem nada de tela.
(function (root) {
const CORES = ['rosa', 'amarelo', 'azul', 'verde', 'laranja', 'branco'];
const TIPOS = {
  raposa: { nome: 'Raposa', q: 9, grupo: 'dupla', txt: 'Dupla: roube uma carta' },
  coruja: { nome: 'Coruja', q: 9, grupo: 'dupla', txt: 'Dupla: pegue do varal' },
  vento: { nome: 'Cata-vento', q: 9, grupo: 'dupla', txt: 'Dupla: jogue de novo' },
  lampiao: { nome: 'Lamparina', q: 9, grupo: 'dupla', txt: 'Dupla: veja 3, pegue 1' },
  mandacaru: { nome: 'Mandacaru', q: 6, grupo: 'colecao', tab: [0, 1, 3, 6, 9, 12, 16] },
  estrela: { nome: 'Estrela', q: 6, grupo: 'colecao', tab: [0, 0, 3, 5, 8, 12, 16] },
  viola: { nome: 'Viola', q: 4, grupo: 'colecao', tab: [0, 0, 5, 9, 14] },
  violeiro: { nome: 'Violeiro', q: 1, grupo: 'mestre', de: 'viola', vale: 3 },
  rezadeira: { nome: 'Rezadeira', q: 1, grupo: 'mestre', de: 'mandacaru', vale: 2 },
  astronomo: { nome: 'Astrônomo', q: 1, grupo: 'mestre', de: 'estrela', vale: 2 },
  lua: { nome: 'Lua', q: 4, grupo: 'lua', txt: '1 por cor, até 4' }
};
for (const t of Object.values(TIPOS)) {
  if (t.tab) t.txt = t.tab.slice(1).join(' · ');
  if (t.de) t.txt = `+${t.vale} por ${TIPOS[t.de].nome}`;
}
const META = { 2: 40, 3: 35, 4: 30 }, MINIMO = 7;
const embaralha = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function baralho() {
  const r = []; let id = 0;
  for (const [t, d] of Object.entries(TIPOS)) for (let i = 0; i < d.q; i++) r.push({ id: id, t, c: CORES[id++ % 6] });
  return embaralha(r);
}
// Pontos de uma mão mais as duplas já baixadas (mesa = lista plana, de duas em duas).
function conta(mao, mesa = []) {
  const todas = mao.concat(mesa), n = t => todas.filter(c => c.t === t).length, itens = [];
  let total = 0; const soma = (rotulo, p) => { if (p) { itens.push([rotulo, p]); total += p; } };
  for (const [t, d] of Object.entries(TIPOS)) {
    if (d.grupo === 'dupla') {
      const m = mao.filter(c => c.t === t);
      let duplas = m.length >> 1, casadas = CORES.reduce((s, c) => s + (m.filter(x => x.c === c).length >> 1), 0);
      for (let i = 0; i < mesa.length; i += 2) if (mesa[i].t === t) { duplas++; if (mesa[i].c === mesa[i + 1].c) casadas++; }
      soma(`${duplas} ${duplas > 1 ? 'duplas' : 'dupla'} de ${d.nome}${casadas ? ` (${casadas} casada${casadas > 1 ? 's' : ''})` : ''}`, duplas + casadas);
    } else if (d.tab) soma(`${n(t)} × ${d.nome}`, d.tab[n(t)]);
    else if (d.de) soma(d.nome, n(t) * n(d.de) * d.vale);
    else soma(`${n(t)} × Lua`, n(t) * Math.min(4, new Set(todas.map(c => c.c)).size));
  }
  return { total, itens };
}
const pontos = p => conta(p.mao, p.mesa).total;
const topo = v => v[v.length - 1];
function novo(jogadores, meta) {
  const g = { js: jogadores.map(j => ({ ...j, total: 0 })), meta: meta || META[jogadores.length], rodada: 0, inicio: -1, log: [] };
  return rodada(g);
}
function rodada(g) {
  g.rodada++; g.inicio = (g.inicio + 1) % g.js.length; g.vez = g.inicio;
  g.monte = baralho(); g.varais = [0, 1, 2].map(() => [g.monte.pop()]);
  for (const j of g.js) { j.mao = []; j.mesa = []; }
  Object.assign(g, { fase: 'comprar', opcoes: [], sobra: null, peleja: null, fim: null, furto: null });
  diz(g, `Rodada ${g.rodada}: ${g.js[g.vez].nome} começa.`);
  return g;
}
function diz(g, s) { g.log.push(s); if (g.log.length > 60) g.log.shift(); }
const exige = (ok, m) => { if (!ok) throw new Error(m); };
const alvos = g => g.js.map((_, i) => i).filter(i => i !== g.vez && i !== g.peleja && g.js[i].mao.length);
const varaisLivres = g => { const v = [0, 1, 2].filter(i => !g.varais[i].length); return v.length ? v : [0, 1, 2]; };
const podeComprar = g => g.monte.length || g.varais.some(v => v.length);
function comprarOuJogar(g) { g.fase = podeComprar(g) ? 'comprar' : 'jogar'; }
function tira(l, id) { const i = l.findIndex(c => c.id === id); exige(i >= 0, 'Carta indisponível'); return l.splice(i, 1)[0]; }

function age(g, a) {
  const j = g.js[g.vez];
  switch (a.a) {
    case 'monte':
      exige(g.fase === 'comprar' && g.monte.length, 'Não dá para comprar agora');
      g.opcoes = g.monte.splice(-2);
      if (g.opcoes.length === 1) { j.mao.push(g.opcoes.pop()); g.fase = 'jogar'; diz(g, `${j.nome} pegou a última carta do monte.`); }
      else g.fase = 'escolher';
      break;
    case 'varal': {
      exige(g.fase === 'comprar' && [0, 1, 2].includes(a.v) && g.varais[a.v].length, 'Varal vazio');
      const c = g.varais[a.v].pop(); j.mao.push(c); g.fase = 'jogar';
      diz(g, `${j.nome} pegou ${TIPOS[c.t].nome} do varal.`); break;
    }
    case 'ficar':
      exige(g.fase === 'escolher', 'Nada a escolher');
      j.mao.push(tira(g.opcoes, a.id)); g.sobra = g.opcoes.pop(); g.fase = 'pendurar'; break;
    case 'pendurar':
      exige(g.fase === 'pendurar' && varaisLivres(g).includes(a.v), 'Escolha um varal vazio');
      g.varais[a.v].push(g.sobra); diz(g, `${j.nome} comprou e pendurou ${TIPOS[g.sobra.t].nome}.`); g.sobra = null; g.fase = 'jogar'; break;
    case 'dupla': {
      exige(g.fase === 'jogar', 'Compre uma carta antes');
      const par = a.ids.map(id => j.mao.find(c => c.id === id));
      exige(par.length === 2 && par[0] && par[1] && par[0] !== par[1] && par[0].t === par[1].t && TIPOS[par[0].t].grupo === 'dupla', 'Isso não é uma dupla');
      j.mao = j.mao.filter(c => !par.includes(c)); j.mesa.push(...par);
      const t = par[0].t; diz(g, `${j.nome} baixou dupla de ${TIPOS[t].nome}.`);
      if (t === 'raposa' && alvos(g).length) g.fase = 'roubar';
      if (t === 'coruja' && g.varais.some(v => v.length)) g.fase = 'espiar';
      if (t === 'vento') comprarOuJogar(g);
      if (t === 'lampiao' && g.monte.length) { g.opcoes = g.monte.splice(-3); g.fase = 'iluminar'; }
      break;
    }
    case 'roubar': {
      exige(g.fase === 'roubar' && alvos(g).includes(a.j), 'Alvo inválido');
      const m = g.js[a.j].mao, c = m.splice(Math.random() * m.length | 0, 1)[0]; j.mao.push(c);
      g.furto = { de: a.j, para: g.vez, carta: c }; g.fase = 'jogar'; diz(g, `${j.nome} roubou uma carta de ${g.js[a.j].nome}.`); break;
    }
    case 'espiar': {
      exige(g.fase === 'espiar', 'Agora não'); const v = g.varais.find(v => v.some(c => c.id === a.id)); exige(v, 'Carta indisponível');
      const c = tira(v, a.id); j.mao.push(c); g.fase = 'jogar'; diz(g, `${j.nome} tirou ${TIPOS[c.t].nome} de um varal.`); break;
    }
    case 'iluminar':
      exige(g.fase === 'iluminar', 'Agora não');
      j.mao.push(tira(g.opcoes, a.id)); g.monte.unshift(...embaralha(g.opcoes)); g.opcoes = []; g.fase = 'jogar'; break;
    case 'passar': exige(g.fase === 'jogar', 'Compre uma carta antes'); passa(g); break;
    case 'ponto':
      exige(podeFechar(g), 'Precisa de 7 pontos'); diz(g, `${j.nome} deu o ponto final.`); fecha(g, 'ponto', g.vez); break;
    case 'peleja':
      exige(podeFechar(g), 'Precisa de 7 pontos'); g.peleja = g.vez; diz(g, `${j.nome} chamou a peleja!`); passa(g); break;
    case 'seguir': exige(g.fase === 'fim' && !g.fim.campeoes, 'A rodada não acabou'); rodada(g); break;
    default: exige(false, 'Ação desconhecida');
  }
  return g;
}
const podeFechar = g => g.fase === 'jogar' && g.peleja === null && pontos(g.js[g.vez]) >= MINIMO;
function passa(g) {
  g.vez = (g.vez + 1) % g.js.length;
  if (g.peleja !== null) { if (g.vez === g.peleja) return fecha(g, 'peleja', g.peleja); }
  else if (!g.monte.length) return fecha(g, 'monte', null);
  comprarOuJogar(g);
}
function fecha(g, como, quem) {
  const pts = g.js.map(pontos); let ganho = pts.slice(), venceu = null;
  if (como === 'peleja') {
    venceu = pts.every(p => p <= pts[quem]);
    ganho = pts.map((p, i) => i === quem ? (venceu ? p + 5 : p >> 1) : venceu ? p >> 1 : p);
  }
  g.js.forEach((j, i) => j.total += ganho[i]);
  const max = Math.max(...g.js.map(j => j.total));
  g.fim = { como, quem, venceu, pts, ganho, campeoes: max >= g.meta ? g.js.map((_, i) => i).filter(i => g.js[i].total === max) : null };
  g.fase = 'fim';
}

// Jogadores simulados: só usam o que uma pessoa naquela cadeira veria.
const ESTILOS = {
  cautela: { fecha: 7, peleja: 5, varal: 0 },
  ousadia: { fecha: 10, peleja: 1, varal: -.3 },
  colecao: { fecha: 11, peleja: 3, varal: .3 }
};
function valor(mao, mesa, estilo) {
  let v = conta(mao, mesa).total; const todas = mao.concat(mesa);
  for (const [t, d] of Object.entries(TIPOS)) {
    const n = mao.filter(c => c.t === t).length;
    if (d.grupo === 'dupla') v += n % 2 * .7 + (n >> 1) * .8;
    if (d.tab && n) v += ((d.tab[n + 1] || d.tab[n]) - d.tab[n]) * (estilo === 'colecao' ? .45 : .3);
    if (d.de && n) v += 1 + .4 * todas.filter(c => c.t === d.de).length;
  }
  return v;
}
function pensa(g) {
  const j = g.js[g.vez], e = ESTILOS[j.estilo] || ESTILOS.cautela, base = valor(j.mao, j.mesa, j.estilo);
  const ganho = c => valor(j.mao.concat(c), j.mesa, j.estilo) - base;
  const melhor = l => l.reduce((a, b) => ganho(b) > ganho(a) ? b : a);
  switch (g.fase) {
    case 'comprar': {
      const vs = [0, 1, 2].filter(i => g.varais[i].length).sort((a, b) => ganho(topo(g.varais[b])) - ganho(topo(g.varais[a])));
      if (!g.monte.length || (vs.length && ganho(topo(g.varais[vs[0]])) > 1.7 - e.varal)) return { a: 'varal', v: vs[0] };
      return { a: 'monte' };
    }
    case 'escolher': return { a: 'ficar', id: melhor(g.opcoes).id };
    case 'iluminar': return { a: 'iluminar', id: melhor(g.opcoes).id };
    case 'pendurar': // cobre a carta mais tentadora para os outros, a menos que a queira
      return { a: 'pendurar', v: varaisLivres(g).sort((a, b) => (g.varais[a].length ? ganho(topo(g.varais[a])) : 0) - (g.varais[b].length ? ganho(topo(g.varais[b])) : 0))[0] };
    case 'espiar': return { a: 'espiar', id: melhor(g.varais.flat()).id };
    case 'roubar': return { a: 'roubar', j: alvos(g).sort((a, b) => g.js[b].mao.length - g.js[a].mao.length)[0] };
    case 'jogar': {
      for (const [t, d] of Object.entries(TIPOS)) if (d.grupo === 'dupla') {
        const m = j.mao.filter(c => c.t === t);
        if (m.length > 1) { const p = m.find(x => m.some(y => y !== x && y.c === x.c)) || m[0]; return { a: 'dupla', ids: [p.id, (m.find(y => y !== p && y.c === p.c) || m.find(y => y !== p)).id] }; }
      }
      if (podeFechar(g)) {
        const p = pontos(j), rival = Math.max(...g.js.map((o, i) => i === g.vez ? 0 : conta([], o.mesa).total + o.mao.length * .95));
        if (p >= rival + e.peleja) return { a: 'peleja' };
        if (p >= e.fecha || rival > p || j.total + p >= g.meta) return { a: 'ponto' };
      }
      return { a: 'passar' };
    }
  }
}
root.Motor = { CORES, TIPOS, META, MINIMO, conta, pontos, topo, novo, age, alvos, varaisLivres, podeFechar, pensa };
if (typeof module !== 'undefined') module.exports = root.Motor;
})(typeof self !== 'undefined' ? self : globalThis);
