// Salas por WebRTC: o celular do dono é o servidor; os outros só falam com ele.
// O servidor de encontro do PeerJS apenas apresenta os aparelhos. As jogadas vão direto entre eles.
const Rede = (() => {
  const PREFIXO = 'lua-de-cordel-', LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', LIMITE = 8000, PRAZO = 20000;
  const SEM_RESPOSTA = 'A sala existe, mas o celular que a abriu não respondeu. Peça para a pessoa voltar ao jogo e deixar a tela acesa. Continuo tentando.';
  const REDE_BLOQUEOU = 'O outro celular respondeu, mas a rede não deixou os dois se ligarem. Usem o mesmo Wi-Fi, sem VPN, e evitem rede de visitantes. Continuo tentando.';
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
        const demora = setTimeout(() => { if (!c.open && !fim) aoEstado('Um celular tentou entrar, mas a rede não deixou os dois se ligarem. Usem o mesmo Wi-Fi, sem VPN, e evitem rede de visitantes.'); }, PRAZO);
        c.on('open', () => { clearTimeout(demora); vistos.set(c, Date.now()); aoEstado(''); });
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
    // Ao voltar de outro aplicativo, religa na hora em vez de esperar o próximo ciclo.
    const volta = () => { if (!document.hidden && !fim && !nova && peer.disconnected) { clearTimeout(espera); if (peer.destroyed) liga(); else peer.reconnect(); } };
    document.addEventListener('visibilitychange', volta);
    liga();
    return { fecha() { fim = true; document.removeEventListener('visibilitychange', volta); clearInterval(pulso); clearTimeout(espera); setTimeout(() => peer.destroy(), 300); } };
  }

  function entrar({ codigo, ola, aoFalar, aoEstado }) {
    let peer, con, fim = false, espera, visto = 0, chamou = false, respondeu = false;
    const refaz = () => { clearTimeout(espera); if (!fim) espera = setTimeout(liga, 2500); };
    const motivo = () => con?.entrou ? 'A conexão caiu. Tentando voltar…' : respondeu ? REDE_BLOQUEOU : chamou ? SEM_RESPOSTA : 'Sem contato com o servidor de encontro. Verifique a internet. Continuo tentando.';
    const liga = () => {
      if (fim) return; con = null; peer?.destroy(); chamou = respondeu = false; visto = Date.now() + PRAZO - LIMITE;
      const este = peer = new Peer(opcoes());
      este.on('open', () => { if (peer !== este || con) return;
        const c = con = este.connect(PREFIXO + codigo, { reliable: true, serialization: 'json' });
        chamou = true; const pc = c.peerConnection; pc?.addEventListener('signalingstatechange', () => { if (con === c && pc.remoteDescription) respondeu = true; });
        c.on('open', () => { c.entrou = true; visto = Date.now(); aoEstado(''); manda(c, ola); });
        c.on('data', m => { if (peer !== este) return; visto = Date.now(); if (m && typeof m === 'object' && m.t !== 'p') aoFalar(m); });
        c.on('close', () => { if (peer === este && con === c && !fim) { aoEstado(motivo()); refaz(); } });
      });
      este.on('error', e => { if (fim || peer !== este || con?.open) return;
        aoEstado(e.type === 'peer-unavailable' ? `Não achei a sala ${codigo}. Confira o código; continuo tentando.` : 'Não consegui conectar. Tentando de novo…'); refaz(); });
    };
    const pulso = setInterval(() => { manda(con, { t: 'p' }); if (Date.now() - visto > LIMITE) { aoEstado(motivo()); clearTimeout(espera); liga(); } }, 2000);
    liga();
    return { manda: m => manda(con, m), fecha() { fim = true; clearInterval(pulso); clearTimeout(espera); peer.destroy(); } };
  }
  return { abrir, entrar, manda };
})();
