// Servidor multijugador de Ciudad Libre: reenvia el estado de cada jugador,
// lleva la tabla de puntos y la hora del dia compartida.
const http = require('http'), os = require('os');
const { accept, frame } = require('./ws');

function localIPs() { const r = []; for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) r.push(a.address); return r; }

function startServer(port = 7777, log = console.log) {
  return new Promise((resolve, reject) => {
    const clients = new Map(); let nextId = 1, tod = 15.5;
    const ready = () => [...clients.values()].filter(c => c.ready);
    const srv = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(`Servidor de Ciudad Libre activo · ${ready().length} jugador(es)\n`); });
    srv.on('upgrade', (req, sock) => {
      const c = { id: nextId++, name: '?', look: null, kills: 0, deaths: 0, ping: 0, ready: false };
      c.ws = accept(req, sock, { onText: t => onMsg(c, t), onClose: () => drop(c) }); if (c.ws) clients.set(c.id, c);
    });
    const send = (c, o) => c.ws.send(o);
    const bcast = (o, except) => { const f = frame(JSON.stringify(o)); for (const c of clients.values()) if (c !== except && c.ready) c.ws.raw(f); };
    const info = c => ({ id: c.id, name: c.name, look: c.look, kills: c.kills, deaths: c.deaths });
    const scores = () => ready().map(c => ({ id: c.id, name: c.name, kills: c.kills, deaths: c.deaths, ping: c.ping }));
    function onMsg(c, txt) {
      let m; try { m = JSON.parse(txt); } catch (e) { return; }
      if (!c.ready && m.t !== 'hello') return;
      switch (m.t) {
        case 'hello': c.name = String(m.name || 'Jugador').replace(/[<>]/g, '').slice(0, 16) || 'Jugador'; c.look = m.look || null; c.ready = true;
          send(c, { t: 'welcome', id: c.id, tod, players: ready().filter(o => o !== c).map(info) }); bcast({ t: 'join', ...info(c) }, c); log(`${c.name} se unió (#${c.id})`); break;
        case 'state': case 'shot': case 'boom': m.id = c.id; bcast(m, c); break;
        case 'chat': { const msg = String(m.msg || '').slice(0, 140); bcast({ t: 'chat', id: c.id, msg }); log(`[chat] ${c.name}: ${msg}`); break; }
        case 'hit': { const tg = clients.get(m.to); if (tg && tg.ready) send(tg, { t: 'hit', from: c.id, dmg: Math.max(0, Math.min(300, +m.dmg || 0)), head: !!m.head, w: m.w }); break; }
        case 'kill': { c.deaths++; const k = clients.get(m.by); if (k && k !== c) k.kills++; bcast({ t: 'kill', killer: m.by, victim: c.id, w: m.w, scores: scores() }); break; }
        case 'ping': c.ping = +m.p || 0; send(c, { t: 'pong', ts: m.ts }); break;
      }
    }
    function drop(c) { if (!clients.has(c.id)) return; clients.delete(c.id); c.ws.close(); if (c.ready) { bcast({ t: 'leave', id: c.id }); log(`${c.name} salió`); } }
    const tick = setInterval(() => { tod = (tod + 1 / 90) % 24; }, 1000);
    const sync = setInterval(() => bcast({ t: 'tod', tod, scores: scores() }), 3000);
    srv.on('error', e => { clearInterval(tick); clearInterval(sync); reject(e); });
    srv.listen(port, '0.0.0.0', () => { log(`Servidor escuchando en el puerto ${port}`);
      resolve({ port, ips: localIPs(), count: () => ready().length,
        close() { clearInterval(tick); clearInterval(sync); for (const c of [...clients.values()]) c.ws.close(); srv.close(); } }); });
  });
}
module.exports = { startServer, localIPs };
