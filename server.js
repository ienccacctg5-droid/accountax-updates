// AccounTAX updates server. Node 18+, no dependencies.
// Run: node server.js   (PORT, CHECK_HOURS optional)
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 3000;
const EVERY = (+process.env.CHECK_HOURS || 3) * 3600e3;
const DB = path.join(__dirname, 'updates.json');

// Add your own feeds here (any RSS URL). Google News RSS is used because it is a stable public feed.
const gn = q => 'https://news.google.com/rss/search?hl=en-PH&gl=PH&ceid=PH:en&q=' + encodeURIComponent(q + ' when:30d');
const SOURCES = [
  gn('BIR "revenue memorandum circular"'),
  gn('BIR deadline extension tax returns'),
  gn('BIR eBIRForms package version'),
  gn('BIR eFPS advisory'),
  gn('BIR revenue regulations'),
];

const dec = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/<[^>]+>/g, '').trim();
const tag = (x, t) => { const m = x.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')); return m ? dec(m[1]) : ''; };

function parseRSS(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
    const x = m[1]; let h = tag(x, 'title'), s = tag(x, 'source');
    if (s && h.endsWith(' - ' + s)) h = h.slice(0, -(s.length + 3));
    const d = new Date(tag(x, 'pubDate'));
    return { h, u: tag(x, 'link'), s: s || 'News', d: isNaN(d) ? null : d.toISOString().slice(0, 10) };
  }).filter(i => i.h && i.u && i.d);
}

// Keep only BIR items, then label them.
function classify(i) {
  const t = i.h;
  if (!/\b(BIR|Bureau of Internal Revenue|RMC|RMO|RR No|Revenue (Memorandum|Regulations))/i.test(t)) return null;
  let type = null;
  if (/ebirforms|efps|offline package/i.test(t) && /(version|package|unavailab|advisory|outage|downtime)/i.test(t)) type = 'eBIRForms';
  else if (/(extend|extension|moves?|moved|postpone|deadline)/i.test(t)) type = 'Deadline moved';
  else if (/\b(RMC|RMO|RR)\b|revenue (memorandum|regulations|order)|circular/i.test(t)) type = 'RMC';
  return type ? { ...i, t: type, b: '' } : null;
}

async function check() {
  let db = { checked: null, items: [] };
  try { db = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch {}
  const seen = new Map(db.items.map(i => [i.u, i]));
  let ok = 0;
  for (const url of SOURCES) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'AccounTAX-updates/1.0' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status);
      parseRSS(await r.text()).map(classify).filter(Boolean).forEach(i => { if (!seen.has(i.u)) seen.set(i.u, i); });
      ok++;
    } catch (e) { console.error('feed failed:', url.slice(0, 70), e.message); }
  }
  const cutoff = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const items = [...seen.values()].filter(i => i.d >= cutoff).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 60);
  if (ok) fs.writeFileSync(DB, JSON.stringify({ checked: new Date().toISOString(), items }, null, 1));
  console.log(new Date().toISOString(), 'checked', ok + '/' + SOURCES.length, 'feeds,', items.length, 'items');
}

const server = http.createServer((q, r) => {
  const cors = { 'access-control-allow-origin': '*' };
  if (q.url.split('?')[0] === '/api/updates') {
    let body = '{"checked":null,"items":[]}'; try { body = fs.readFileSync(DB, 'utf8'); } catch {}
    r.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'max-age=300' }); return r.end(body);
  }
  const f = path.join(__dirname, 'index.html'); // serves the app itself too
  if (fs.existsSync(f)) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return fs.createReadStream(f).pipe(r); }
  r.writeHead(404); r.end('Not found');
});

if (require.main === module) { server.listen(PORT, () => console.log('listening on', PORT)); check(); setInterval(check, EVERY); }
module.exports = { parseRSS, classify };
