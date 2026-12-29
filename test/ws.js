'use strict';
// Cliente WebSocket mínimo para las pruebas del servidor.
const http = require('node:http');
function client(port) {
  return new Promise((ok, no) => {
    const req = http.request({ port, host: '127.0.0.1', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGVzdA==', 'Sec-WebSocket-Version': '13' } });
    req.on('error', no);
    req.on('upgrade', (_, socket, head) => {
      const seen = [], waits = []; let buf = head;
      const read = () => {
        while (buf.length >= 2) {
          let len = buf[1] & 127, off = 2;
          if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
          if (buf.length < off + len) return;
          const op = buf[0] & 15, text = buf.subarray(off, off + len).toString(); buf = buf.subarray(off + len);
          if (op !== 1) continue;
          const m = JSON.parse(text); seen.push(m); for (const w of waits.slice()) if (w.f(m)) { waits.splice(waits.indexOf(w), 1); w.ok(m); }
        }
      };
      socket.on('data', (d) => { buf = Buffer.concat([buf, d]); read(); }); socket.on('error', () => {});
      ok({
        send(o) { const d = Buffer.from(JSON.stringify(o)), h = d.length < 126 ? Buffer.from([0x81, 0x80 | d.length]) : Buffer.from([0x81, 0xfe, d.length >> 8, d.length & 255]); socket.write(Buffer.concat([h, Buffer.alloc(4), d])); },
        wait: (f, ms = 15000) => new Promise((res, rej) => { const old = seen.find(f); if (old) return res(old); waits.push({ f, ok: res }); setTimeout(() => rej(new Error('no llegó: ' + f)), ms).unref(); }),
        raw: (op) => socket.write(Buffer.from([0x80 | op, 0x80, 0, 0, 0, 0])), // mensaje de control vacío (0x8: cierre del navegador)
        close: () => socket.destroy(),
      });
      read();
    });
    req.end();
  });
}
module.exports = client;
