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
  else if (/\b(RMC|RMO)\b\s*(No\.?)?\s*\d|\bRR\b\s*(No\.?)?\s*\d|revenue (memorandum|regulations?|order)|circular/i.test(t)) type = 'RMC';
  else if (/\b(extend\w*|postpon\w*|moves?|moved)\b/i.test(t) && /(deadline|filing|due date|returns?)/i.test(t)) type = 'Deadline moved';
  return type ? { ...i, t: type, b: '' } : null;
}


// ---- Articles from Philippine tax / accounting sites (updates itself) ----
// Uses Google News "site:" searches, so no per-site feed address is needed. Add more sites below,
// or paste direct RSS links (comma separated) into the EXTRA_FEEDS variable on Render.
const gs = q => ({ url: gn(q), trusted: true });
const ARTICLE_SOURCES = [
  gs('site:pwc.com/ph tax'), gs('site:kpmg.com/ph tax'), gs('site:grantthornton.com.ph tax'),
  gs('site:ey.com/en_ph tax'), gs('site:bir.gov.ph'), gs('site:bir.gov.ph advisory'), gs('site:bir.gov.ph revenue memorandum circular'), gs('site:dof.gov.ph tax'),
  gs('site:ntrc.gov.ph BIR'), gs('site:lawphil.net BIR'), gs('site:officialgazette.gov.ph BIR'), gs('site:taxumo.com'),
  gs('site:forvismazars.com/ph tax'), gs('site:businessmirror.com.ph BIR tax'),
  gs('site:bworldonline.com BIR tax'), gs('site:pna.gov.ph BIR'), gs('site:tribune.net.ph BIR'),
  { url: gn('Philippines BIR tax'), trusted: false },
  { url: gn('Philippines tax filing business owners'), trusted: false },
  { url: gn('Philippines EOPT VAT withholding tax'), trusted: false },
  ...(process.env.EXTRA_FEEDS || '').split(',').map(u => u.trim()).filter(Boolean).map(u => ({ url: u, trusted: true })),
];
const TAXRE = /\b(tax|taxes|taxation|taxpayers?|BIR|VAT|withholding|e-?invoic\w*|EOPT|CREATE MORE|eFPS|eBIRForms|excise|Bureau of Internal Revenue|revenue (memorandum|regulations?))\b/i;
const PHRE = /\b(Philippine\w*|PH|BIR|Manila|DOF|Bureau of Internal Revenue|Filipino)\b/i;
function classifyArticle(i, trusted) {
  if (!TAXRE.test(i.h)) return null;
  if (!trusted && !PHRE.test(i.h)) return null;
  const off = /Bureau of Internal Revenue|\bBIR\b|Department of Finance|\bDOF\b|NTRC|National Tax Research|Official Gazette|lawphil/i.test(i.s || '');
  return { h: i.h, u: i.u, s: i.s, d: i.d, t: off ? 'Official' : /\b(BIR|Bureau of Internal Revenue|RMC|RMO|eFPS|eBIRForms)\b/i.test(i.h) ? 'BIR' : 'Tax' };
}

async function getFeed(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'AccounTAX-updates/1.0' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(r.status);
  return parseRSS(await r.text());
}
async function check() {
  let db = { checked: null, items: [], articles: [] };
  try { db = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch {}
  const seen = new Map(db.items.map(i => [i.u, i]));
  const arts = new Map((db.articles || []).map(i => [i.u, i]));
  let ok = 0, aok = 0;
  for (const url of SOURCES) {
    try { (await getFeed(url)).map(classify).filter(Boolean).forEach(i => { if (!seen.has(i.u)) seen.set(i.u, i); }); ok++; }
    catch (e) { console.error('feed failed:', url.slice(0, 70), e.message); }
  }
  for (const src of ARTICLE_SOURCES) {
    try { (await getFeed(src.url)).map(i => classifyArticle(i, src.trusted)).filter(Boolean).forEach(i => { if (!arts.has(i.u)) arts.set(i.u, i); }); aok++; }
    catch (e) { console.error('article feed failed:', src.url.slice(0, 70), e.message); }
  }
  const cutoff = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const items = [...seen.values()].filter(i => i.d >= cutoff).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 60);
  const articles = [...arts.values()].filter(i => i.d >= cutoff).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 60);
  if (ok || aok) fs.writeFileSync(DB, JSON.stringify({ checked: new Date().toISOString(), items, articles }, null, 1));
  console.log(new Date().toISOString(), 'checked', ok + '/' + SOURCES.length, 'feeds,', items.length, 'items;', aok + '/' + ARTICLE_SOURCES.length, 'article feeds,', articles.length, 'articles');
}

// ---- Shared client list ----
// Stored in Supabase (free) so it survives Render sleeping. Set env vars on Render:
//   SUPABASE_URL, SUPABASE_KEY (service_role key), TEAM_CODE (shared passcode for your team)
const SB = process.env.SUPABASE_URL, SK = process.env.SUPABASE_KEY, TEAM = process.env.TEAM_CODE;
const CF = path.join(__dirname, 'clients.json'); // fallback for local testing only
async function loadC() {
  if (SB && SK) {
    const r = await fetch(SB + '/rest/v1/kv?key=eq.clients&select=value', { headers: { apikey: SK, authorization: 'Bearer ' + SK } });
    if (!r.ok) throw new Error('db ' + r.status);
    const j = await r.json(); return j[0] ? j[0].value : { rev: 0, clients: [] };
  }
  try { return JSON.parse(fs.readFileSync(CF, 'utf8')); } catch { return { rev: 0, clients: [] }; }
}
async function saveCl(v) {
  if (SB && SK) {
    const r = await fetch(SB + '/rest/v1/kv', { method: 'POST', headers: { apikey: SK, authorization: 'Bearer ' + SK, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify([{ key: 'clients', value: v }]) });
    if (!r.ok) throw new Error('db ' + r.status);
  } else fs.writeFileSync(CF, JSON.stringify(v));
}
let lock = Promise.resolve();
const body = q => new Promise((ok, no) => { let d = ''; q.on('data', c => { d += c; if (d.length > 2e6) { q.destroy(); no(); } }); q.on('end', () => ok(d)); q.on('error', no); });

const server = http.createServer(async (q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-team-code', 'access-control-allow-methods': 'GET,PUT,OPTIONS' };
  const send = (c, o) => { r.writeHead(c, { ...cors, 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  const p = q.url.split('?')[0];
  if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
  if (p === '/api/updates') {
    let b = '{"checked":null,"items":[],"articles":[]}'; try { b = fs.readFileSync(DB, 'utf8'); } catch {}
    r.writeHead(200, { ...cors, 'content-type': 'application/json', 'cache-control': 'max-age=300' }); return r.end(b);
  }
  if (p === '/api/clients') {
    if (TEAM && q.headers['x-team-code'] !== TEAM) return send(401, { error: 'code' });
    try {
      if (q.method === 'GET') return send(200, await loadC());
      if (q.method === 'PUT') {
        const inp = JSON.parse(await body(q));
        if (!Array.isArray(inp.clients)) return send(400, { error: 'bad' });
        let out;
        await (lock = lock.then(async () => {
          const cur = await loadC();
          if (inp.rev !== cur.rev) { out = [409, cur]; return; }
          const nv = { rev: cur.rev + 1, clients: inp.clients }; await saveCl(nv); out = [200, nv];
        }).catch(e => { out = [500, { error: String(e.message || e) }]; }));
        return send(out[0], out[1]);
      }
    } catch (e) { return send(500, { error: String(e.message || e) }); }
  }
  const f = path.join(__dirname, 'index.html');
  if (fs.existsSync(f)) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return fs.createReadStream(f).pipe(r); }
  r.writeHead(404); r.end('Not found');
});

if (require.main === module) { server.listen(PORT, () => console.log('listening on', PORT)); check(); setInterval(check, EVERY); }
module.exports = { parseRSS, classify, classifyArticle };
