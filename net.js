// Live-Verbindung zwischen den Handys: kleiner MQTT-Client über öffentliche Vermittler, ohne Konto.
// Alles wird mit einem Schlüssel aus dem Spiellink verschlüsselt. Die Vermittler sehen nur Datensalat.
const BROKERS = ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];
function connectGame(code, onMessage, onStatus, brokers = BROKERS) {
  const enc = new TextEncoder(), dec = new TextDecoder(); let closed = false, topic, key; const links = [];
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (type, body) => { let n = body.length; const len = []; do { let d = n % 128; n = n >> 7; if (n) d |= 128; len.push(d); } while (n); return new Uint8Array([type, ...len, ...body]); };
  const online = () => links.some(l => l.up);
  async function receive(data) {
    try { onMessage(JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(0, 12) }, key, data.slice(12))))); } catch { /* fremde oder kaputte Nachricht */ }
  }
  function open(l) {
    if (closed) return; let buf = new Uint8Array(0), ws; clearTimeout(l.retry);
    try { ws = l.ws = new WebSocket(l.url, "mqtt"); } catch { return; }
    ws.binaryType = "arraybuffer"; const guard = setTimeout(() => ws.close(), 8000);
    ws.onopen = () => ws.send(packet(0x10, [...str("MQTT"), 4, 2, 0, 40, ...str("slw" + Math.random().toString(36).slice(2, 14))]));
    ws.onmessage = e => {
      l.heard = Date.now(); l.asked = 0; const add = new Uint8Array(e.data), all = new Uint8Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
      for (;;) {
        let n = 0, m = 1, i = 1, b; do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * m; m *= 128; } while (b & 128);
        if (buf.length < i + n) return; const type = buf[0] >> 4, body = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (type === 2 && body[1] === 0) ws.send(packet(0x82, [0, 1, ...str(topic), 0]));
        else if (type === 9) { clearTimeout(guard); l.up = true; l.wait = 1000; onStatus(true); }
        else if (type === 3) receive(body.slice(2 + body[0] * 256 + body[1]));
      }
    };
    ws.onclose = () => { clearTimeout(guard); if (l.ws !== ws) return; l.up = false; onStatus(online()); if (!closed) l.retry = setTimeout(() => open(l), l.wait = Math.min(15000, (l.wait || 700) * 1.6)); };
  }
  const renew = l => { l.up = false; l.wait = 0; l.asked = 0; const old = l.ws; l.ws = null; if (old) old.close(); onStatus(online()); open(l); };
  const beat = setInterval(() => links.forEach(l => { if (!l.up) return; if (Date.now() - l.heard > 45000) l.ws.close(); else l.ws.send(new Uint8Array([0xC0, 0])); }), 15000);
  const ready = (async () => {
    const h = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
    topic = "slw/" + [...(await h("raum:" + code)).slice(0, 14)].map(b => b.toString(16).padStart(2, "0")).join("");
    key = await crypto.subtle.importKey("raw", await h("key:" + code), "AES-GCM", false, ["encrypt", "decrypt"]);
    brokers.forEach(url => { const l = { url }; links.push(l); open(l); });
  })().catch(() => {});
  return {
    online, up: () => links.filter(l => l.up).map(l => l.url),
    async send(obj) {
      await ready; if (!online()) return; const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj))));
      const p = packet(0x30, [...str(topic), ...iv, ...ct]); links.forEach(l => {
        if (!l.up) return;
        // Der Vermittler schickt auch eigene Nachrichten zurück. Bleibt es still, ist die Leitung tot.
        if (l.asked && Date.now() - l.asked > 7000) { l.asked = 0; return renew(l); }
        if (l.ws.readyState === 1) { l.ws.send(p); l.asked = l.asked || Date.now(); }
      });
    },
    renew() { links.forEach(l => { if (l.up) renew(l); }); },
    wake() { links.forEach(l => { if (!l.up || Date.now() - l.heard > 20000) renew(l); }); },
    close() { closed = true; clearInterval(beat); links.forEach(l => { clearTimeout(l.retry); if (l.ws) l.ws.close(); }); }
  };
}
if (typeof module !== "undefined") module.exports = { connectGame, BROKERS };
