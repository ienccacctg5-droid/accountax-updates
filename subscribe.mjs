import { getStore } from "@netlify/blobs";
import { CLS } from "./_lib/deadlines.mjs";
import { buildEmail } from "./_lib/email.mjs";
import { sendOne, siteUrl } from "./_lib/run.mjs";

const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json"}});
const okMail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)&&e.length<200;
const clean=p=>({cls:CLS[p?.cls]?p.cls:"free",wh:p?.wh!==false,fin:!!p?.fin,efps:!!p?.efps,grp:/^[A-E]$/.test(p?.grp)?p.grp:"E",
  fye:Number.isInteger(+p?.fye)&&+p.fye>=0&&+p.fye<=11&&p?.fye!==""&&p?.fye!=null?+p.fye:11,
  filed:Object.fromEntries(Object.keys(p?.filed||{}).slice(0,400).map(k=>[String(k).slice(0,80),true]))});

export default async (req) => {
  if(req.method!=="POST") return json({error:"POST only"},405);
  let b; try{b=await req.json()}catch{return json({error:"Bad request"},400)}
  const email=String(b.email||"").trim().toLowerCase();
  if(!okMail(email)) return json({error:"Invalid email"},400);
  const store=getStore("subscribers"), cur=await store.get(email,{type:"json"});
  const data={monthly:b.monthly!==false,weekly:b.weekly!==false,other:b.other!==false,
    profiles:(Array.isArray(b.profiles)?b.profiles:[]).slice(0,50).map(clean)};
  // Already confirmed and the browser holds the secret: update directly.
  if(cur?.confirmed&&b.token&&b.token===cur.token){
    await store.setJSON(email,{...cur,...data,updated:Date.now()});
    return json({status:"updated"});
  }
  // Otherwise, double opt-in: store as pending and email a confirmation link (max once per hour).
  const rec=cur||{email,token:crypto.randomUUID(),confirmed:false,created:Date.now()};
  if(rec.lastConfirmMail&&Date.now()-rec.lastConfirmMail<36e5) return json({status:"confirm_sent"});
  rec.pending=data; rec.lastConfirmMail=Date.now();
  await store.setJSON(email,rec);
  const site=siteUrl(), url=`${site}/.netlify/functions/confirm?e=${encodeURIComponent(email)}&t=${rec.token}`;
  try{ const m=buildEmail({kind:"confirm",to:email,site,confirmUrl:url}); await sendOne({to:email,subject:m.subject,html:m.html}); }
  catch(e){ console.error("confirm mail failed",e.message); return json({error:"Could not send the confirmation email"},502); }
  return json({status:"confirm_sent"});
};
