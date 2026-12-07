import { items, mp, dkey } from "./deadlines.mjs";
import { buildEmail, rowsOnDay, monthRows } from "./email.mjs";

export const siteUrl=()=>(process.env.SITE_URL||process.env.URL||"").replace(/\/$/,"");
export const unsubUrl=(site,s)=>`${site}/.netlify/functions/unsubscribe?e=${encodeURIComponent(s.email)}&t=${s.token}`;

// Resend batch API, up to 100 per call. Returns {sent, failed}.
export async function sendBatch(msgs){
  const key=process.env.RESEND_API_KEY, from=process.env.FROM_EMAIL;
  if(!key||!from) throw new Error("RESEND_API_KEY and FROM_EMAIL must be set in Netlify.");
  let sent=0,failed=[];
  for(let i=0;i<msgs.length;i+=100){
    const chunk=msgs.slice(i,i+100).map(m=>({from,to:[m.to],subject:m.subject,html:m.html,...(m.unsub?{headers:{"List-Unsubscribe":`<${m.unsub}>`,"List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}}:{})}));
    const r=await fetch("https://api.resend.com/emails/batch",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(chunk)});
    if(r.ok) sent+=chunk.length; else failed.push(await r.text());
  }
  return{sent,failed};
}
export async function sendOne(m){ const r=await sendBatch([m]); if(r.failed.length) throw new Error(r.failed[0]); return r; }

export async function allSubscribers(store){
  const {blobs}=await store.list(); const out=[];
  for(const b of blobs){ const s=await store.get(b.key,{type:"json"}); if(s&&s.confirmed) out.push(s); }
  return out;
}

// Decide who gets what today (Manila). Pure: no sending. Used by the daily job and by the owner "dry run".
export function plan(subs,now=new Date()){
  const n=mp(now), dim=new Date(Date.UTC(n.y,n.m+1,0)).getUTCDate();
  const monthDay=n.d===dim-6;                       // first day of the last 7 days of the month
  const target=dkey(new Date(now.getTime()+7*864e5)); // the day one week from today
  const site=siteUrl(), out=[];
  for(const s of subs){
    const its=items(s.profiles,now);
    if(s.monthly&&monthDay){const e=buildEmail({kind:"month",to:s.email,site,unsub:unsubUrl(site,s),now,its}); if(monthRows(its,now,1).rows.length) out.push({to:s.email,kind:"month",unsub:unsubUrl(site,s),...e})}
    if(s.weekly){const w=rowsOnDay(its,target); if(w){const e=buildEmail({kind:"week",to:s.email,site,unsub:unsubUrl(site,s),now,its:Object.assign([],{week:w})}); out.push({to:s.email,kind:"week",unsub:unsubUrl(site,s),...e})}}
  }
  return out;
}
export async function runReminders({store,now=new Date(),dry=false}){
  const subs=await allSubscribers(store), msgs=plan(subs,now);
  if(dry) return{subscribers:subs.length,would_send:msgs.map(m=>({to:m.to,kind:m.kind,subject:m.subject}))};
  const r=await sendBatch(msgs);
  return{subscribers:subs.length,sent:r.sent,failed:r.failed};
}
