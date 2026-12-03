// WebSocket minimo (RFC 6455) sin dependencias: handshake, lectura y envio de tramas
const crypto = require('crypto');
function frame(data, op = 1) {
  const p = Buffer.isBuffer(data) ? data : Buffer.from(data); const n = p.length; let h;
  if (n < 126) { h = Buffer.alloc(2); h[1] = n; } else if (n < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(n, 2); } else { h = Buffer.alloc(10); h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  h[0] = 0x80 | op; return Buffer.concat([h, p]);
}
// acepta la conexion; h = { onText(txt), onClose() }
function accept(req, sock, h) {
  const key = req.headers['sec-websocket-key']; if (!key) { sock.destroy(); return null; }
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.setNoDelay(true);
  let buf = Buffer.alloc(0), frag = [], closed = false;
  const close = () => { if (closed) return; closed = true; try { sock.destroy(); } catch (e) { } h.onClose(); };
  const raw = f => { if (!closed) try { sock.write(f); } catch (e) { } };
  function parse() {
    for (;;) {
      if (buf.length < 2) return; const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80; let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { close(); return; }
      const ml = masked ? 4 : 0; if (buf.length < off + ml + len) return; const p = Buffer.from(buf.subarray(off + ml, off + ml + len));
      if (masked) { const m = buf.subarray(off, off + 4); for (let i = 0; i < p.length; i++) p[i] ^= m[i & 3]; }
      buf = buf.subarray(off + ml + len);
      if (op === 8) { close(); return; } if (op === 9) { raw(frame(p, 10)); continue; } if (op === 10) continue;
      if (op === 0 || op === 1) { frag.push(p); if (fin) { const t = Buffer.concat(frag).toString('utf8'); frag = []; h.onText(t); } }
    }
  }
  sock.on('data', d => { buf = buf.length ? Buffer.concat([buf, d]) : d; try { parse(); } catch (e) { close(); } });
  sock.on('close', close); sock.on('error', close);
  return { raw, send: o => raw(frame(JSON.stringify(o))), close };
}
module.exports = { accept, frame };
