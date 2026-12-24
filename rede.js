// Salas por WebRTC: o celular do dono é o servidor; os outros só falam com ele.
// O servidor de encontro do PeerJS apenas apresenta os aparelhos. As jogadas vão direto entre eles.
const Rede = (() => {
  const PREFIXO = 'lua-de-cordel-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', LIMITE = 8000;
  const sorteia = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), n => LETRAS[n % LETRAS.length]).join('');
  const opcoes = () => window.SINAL || {}; // { host, port, path, secure } para usar outro servidor de encontro
  const manda = (c, m) => { try { if (c?.open) c.send(m); } catch {} };

  function abrir({ codigo, aoAbrir, aoFalar, aoCair, aoEstado }) {
    let peer, fim = false, espera, antes = Date.now(), nova = !codigo; const vistos = new Map();
    const cai = c => { if (vistos.delete(c)) { try { c.close(); } catch {} aoCair(c); } };
    const liga = () => {
      if (fim) return;
      if (nova) codigo = sorteia();
      const este = peer = new Peer(PREFIXO + codigo, opcoes());
      const refaz = ms => { clearTimeout(espera); espera = setTimeout(() => { if (fim || peer !== este) return;
        if (!este.destroyed && este.disconnected && !nova) este.reconnect(); else if (este.destroyed || !este.open) { este.destroy(); liga(); } }, ms); };
      este.on('open', () => { nova = false; aoAbrir(codigo); });
      este.on('connection', c => {
        c.on('open', () => vistos.set(c, Date.now()));
        c.on('data', m => { vistos.set(c, Date.now()); if (m && typeof m === 'object' && m.t !== 'p') aoFalar(c, m); });
        c.on('close', () => cai(c)); c.on('error', () => cai(c));
      });
      este.on('disconnected', () => { if (!fim) { aoEstado('Sem contato com o servidor de encontro. Quem já entrou continua jogando.'); refaz(3000); } });
      este.on('error', e => { if (fim || e.type === 'peer-unavailable' || e.type === 'webrtc') return;
        if (e.type !== 'unavailable-id') aoEstado('Sem contato com o servidor de encontro. Verifique a internet.'); refaz(nova ? 800 : 3000); });
    };
    const pulso = setInterval(() => {
      const agora = Date.now(), dormiu = agora - antes > 5000; antes = agora;
      for (const [c, t] of [...vistos]) if (dormiu) vistos.set(c, agora); else if (agora - t > LIMITE) cai(c); else manda(c, { t: 'p' });
    }, 2000);
    liga();
    return { fecha() { fim = true; clearInterval(pulso); clearTimeout(espera); setTimeout(() => peer.destroy(), 300); } };
  }

  function entrar({ codigo, ola, aoFalar, aoEstado }) {
    let peer, con, fim = false, espera, visto = 0;
    const refaz = () => { clearTimeout(espera); if (!fim) espera = setTimeout(liga, 2500); };
    const liga = () => {
      if (fim) return; peer?.destroy(); con = null; visto = Date.now() + 7000;
      const este = peer = new Peer(opcoes());
      este.on('open', () => { if (peer !== este || con) return;
        const c = con = este.connect(PREFIXO + codigo, { reliable: true, serialization: 'json' });
        c.on('open', () => { visto = Date.now(); aoEstado(''); manda(c, ola); });
        c.on('data', m => { if (peer !== este) return; visto = Date.now(); if (m && typeof m === 'object' && m.t !== 'p') aoFalar(m); });
        c.on('close', () => { if (peer === este && !fim) { aoEstado('A conexão caiu. Tentando voltar…'); refaz(); } });
      });
      este.on('error', e => { if (fim || peer !== este || con?.open) return;
        aoEstado(e.type === 'peer-unavailable' ? `Não achei a sala ${codigo}. Confira o código; continuo tentando.` : 'Não consegui conectar. Tentando de novo…'); refaz(); });
    };
    const pulso = setInterval(() => { manda(con, { t: 'p' }); if (Date.now() - visto > LIMITE) { aoEstado('A conexão caiu. Tentando voltar…'); visto = Date.now() + 7000; clearTimeout(espera); liga(); } }, 2000);
    liga();
    return { manda: m => manda(con, m), fecha() { fim = true; clearInterval(pulso); clearTimeout(espera); peer.destroy(); } };
  }
  return { abrir, entrar, manda };
})();
