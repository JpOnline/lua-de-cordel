// Caminho reserva: quando a rede impede o WebRTC direto, as mensagens passam por um servidor MQTT público.
// Tudo vai cifrado (AES-GCM). Canal e chave são sorteados a cada tentativa e entregues pelo servidor de encontro.
const Ponte = (() => {
  const servidores = () => window.PONTES || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const hex = b => Array.from(b, n => n.toString(16).padStart(2, '0')).join(''), bytes = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
  const acaso = n => crypto.getRandomValues(new Uint8Array(n));
  let lib; const carrega = () => lib ||= new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'libs/mqtt.min.js'; s.onload = ok; s.onerror = () => { lib = null; erro(); }; document.head.append(s); });
  const convite = vez => ({ canal: hex(acaso(16)), chave: hex(acaso(32)), s: vez % servidores().length });
  const vale = m => !!m && /^[0-9a-f]{32}$/.test(m.canal) && /^[0-9a-f]{64}$/.test(m.chave) && Number.isInteger(m.s) && m.s >= 0 && m.s < servidores().length;

  function abre(m, dono, { aoAbrir, aoFalar, aoFechar }) {
    let cli, chave, fim = false, oi, env = 0, rec = 0, saida = Promise.resolve(), entrada = Promise.resolve();
    const meu = dono ? 'd' : 'c', dele = dono ? 'c' : 'd', topico = l => `lua-de-cordel/${m.canal}/${l}`, txt = l => new TextEncoder().encode(l);
    const cifra = msg => { const n = ++env; saida = saida.then(async () => { const iv = acaso(12);
      const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: txt(dele) }, chave, txt(JSON.stringify([n, msg]))));
      const tudo = new Uint8Array(12 + c.length); tudo.set(iv); tudo.set(c, 12); cli.publish(topico(dele), tudo, { qos: 1 }); }).catch(() => {}); };
    const link = { ponte: true, open: false, send: cifra, close() { if (fim) return; if (link.open) cifra({ t: '_fim' }); fim = true; link.open = false; clearInterval(oi); saida.then(() => cli?.end()); } };
    const abriu = () => { if (link.open || fim) return; link.open = true; clearInterval(oi); aoAbrir(link); };
    (async () => {
      chave = await crypto.subtle.importKey('raw', bytes(m.chave), 'AES-GCM', false, ['encrypt', 'decrypt']);
      await carrega(); if (fim) return;
      cli = mqtt.connect(servidores()[m.s], { clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 30 });
      cli.on('error', () => {});
      cli.on('message', (_, d) => { entrada = entrada.then(async () => {
        const b = new Uint8Array(d), [n, msg] = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: txt(meu) }, chave, b.slice(12))));
        if (fim || !(n > rec)) return; rec = n; // descarta repetidas
        if (msg?.t === '_oi') { if (dono) { cifra({ t: '_ok' }); abriu(); } }
        else if (msg?.t === '_ok') { if (!dono) abriu(); }
        else if (msg?.t === '_fim') { link.open = false; link.close(); aoFechar(link); }
        else if (link.open) aoFalar(link, msg);
      }).catch(() => {}); });
      cli.subscribe(topico(meu), { qos: 1 }, e => { if (!e && !dono && !fim) { cifra({ t: '_oi' }); oi = setInterval(() => { if (cli.connected) cifra({ t: '_oi' }); }, 1000); } });
    })().catch(() => {});
    return link;
  }
  return { convite, vale, abre };
})();
