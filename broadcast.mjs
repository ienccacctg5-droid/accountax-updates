import { getStore } from "@netlify/blobs";
import { buildEmail } from "./_lib/email.mjs";
import { items, dkey } from "./_lib/deadlines.mjs";
import { rowsOnDay } from "./_lib/email.mjs";
import { allSubscribers, runReminders, sendBatch, sendOne, siteUrl, unsubUrl } from "./_lib/run.mjs";

const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json"}});
// Owner-only. Protected by the OWNER_KEY environment variable set in Netlify.
export default async (req) => {
  if(req.method!=="POST") return json({error:"POST only"},405);
  const key=process.env.OWNER_KEY||"";
  if(!key||req.headers.get("x-owner-key")!==key) return json({error:"Wrong owner key"},401);
  let b; try{b=await req.json()}catch{return json({error:"Bad request"},400)}
  const site=siteUrl(), now=new Date(), store=getStore("subscribers");
  try{
    if(b.action==="dry-run") return json(await runReminders({store,now,dry:true}));
    if(b.action==="run-now") return json(await runReminders({store,now}));
    if(b.action==="stats"){const s=await allSubscribers(store);return json({confirmed:s.length})}
    const its=items(b.profiles,now), target=dkey(new Date(now.getTime()+7*864e5));
    const mk=(to,unsub)=>{
      const week=b.kind==="week"?(rowsOnDay(its,target)||rowsOnDay(its.filter(f=>f.at>now),dkey(its.find(f=>f.at>now)?.at||now))):null;
      return buildEmail({kind:b.kind,to,site,unsub,now,its:b.kind==="week"?Object.assign([],{week}):its,title:b.title,msg:b.msg});
    };
    if(b.action==="test"){
      const to=String(b.to||"").trim(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return json({error:"Invalid test address"},400);
      const m=mk(to,null); if(!m) return json({error:"Nothing to send for that email type"},400);
      await sendOne({to,subject:"[TEST] "+m.subject,html:m.html}); return json({sent:1});
    }
    if(b.action==="send-other"){
      const subs=(await allSubscribers(store)).filter(s=>s.other);
      const r=await sendBatch(subs.map(s=>{const m=mk(s.email,unsubUrl(site,s));return{to:s.email,subject:m.subject,html:m.html,unsub:unsubUrl(site,s)}}));
      return json({subscribers:subs.length,...r});
    }
    return json({error:"Unknown action"},400);
  }catch(e){ return json({error:e.message},500); }
};
