import { PLAIN } from "./plain.mjs";
import { FORMS, items, mp, dkey } from "./deadlines.mjs";

const MOF=["January","February","March","April","May","June","July","August","September","October","November","December"];
const TZ="Asia/Manila";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dlong=d=>d.toLocaleDateString("en-PH",{timeZone:TZ,weekday:"short",month:"short",day:"numeric",year:"numeric"});
const dleft=(d,now)=>{const a=mp(now),p=mp(d);return Math.round((Date.UTC(p.y,p.m,p.d)-Date.UTC(a.y,a.m,a.d))/864e5)};
const nm=c=>PLAIN[c]||FORMS[c]||"BIR return";

export function monthRows(its,now,off=1){
  const n=mp(now);let m=n.m+off,y=n.y;while(m>11){m-=12;y++}
  const by={};
  its.forEach(f=>{const p=mp(f.at);if(p.y!==y||p.m!==m)return;const r=by[f.code]||(by[f.code]={code:f.code,lo:f.at,hi:f.at});if(f.at<r.lo)r.lo=f.at;if(f.at>r.hi)r.hi=f.at});
  return{rows:Object.values(by).sort((a,b)=>a.lo-b.lo||a.code.localeCompare(b.code)),label:MOF[m]+" "+y};
}
export function rowsOnDay(its,key){
  const l=its.filter(f=>dkey(f.at)===key);
  return l.length?{at:l[0].at,rows:l.map(f=>({code:f.code,lo:f.at,hi:f.at}))}:null;
}

const CSS="@keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}@keyframes shim{0%{background-position:200% 0}100%{background-position:-200% 0}}@keyframes pop{0%{opacity:0;transform:scale(.5)}70%{transform:scale(1.12)}100%{opacity:1;transform:scale(1)}}@keyframes pls{0%,100%{box-shadow:0 0 0 0 rgba(0,0,0,.45)}50%{box-shadow:0 0 0 8px rgba(0,0,0,0)}}@keyframes wave{0%,100%{transform:rotate(0)}20%{transform:rotate(16deg)}40%{transform:rotate(-10deg)}60%{transform:rotate(10deg)}}.fu{animation:fadeUp .65s ease both}.pop{animation:pop .7s cubic-bezier(.2,.9,.3,1.3) both}.bar{background:linear-gradient(90deg,#000 0%,#000 35%,#9a9a9a 50%,#000 65%,#000 100%)!important;background-size:200% 100%;animation:shim 2.6s linear infinite}.pl{animation:pls 1.8s infinite}.wv{display:inline-block;transform-origin:70% 70%;animation:wave 2.2s ease-in-out infinite}@media(prefers-reduced-motion:reduce){.fu,.pop,.bar,.pl,.wv{animation:none!important}}";

function card(r,i,week,now){
  const d1=dlong(r.lo),dt=r.hi&&r.lo.getTime()!==r.hi.getTime()&&dkey(r.lo)!==dkey(r.hi)?dlong(r.lo)+" to "+dlong(r.hi):d1;
  const left=dleft(r.lo,now),hot=left<=3;
  return `<tr><td style="padding:0 28px 12px"><div class="fu" style="animation-delay:${(0.15+i*0.12).toFixed(2)}s;border:1px solid #d4d4d4;border-left:4px solid #000;border-radius:10px;padding:14px 16px;background:#fff"><div style="font-size:17px;font-weight:700;color:#000">${hot?'<span class="pl" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#000;margin-right:8px"></span>':""}BIR Form ${esc(r.code)}</div><div style="font-size:14px;color:#444;margin-top:4px;line-height:1.5">${esc(nm(r.code))}</div><div style="font-size:13px;color:#000;margin-top:8px;font-weight:600">Due ${esc(dt)}${week&&left>=0?" &middot; "+(left===0?"today":left+" day"+(left===1?"":"s")+" left"):""}</div></div></td></tr>`;
}
function wrap({kicker,title,intro,body,pre,to,site,unsub}){
  const foot=unsub
    ?`Sent to ${esc(to)} because you subscribed to AccounTAX reminders. <a href="${unsub}" style="color:#000">Unsubscribe</a> or change what you receive at <a href="${site}/#reminders" style="color:#000">${esc(site.replace(/^https?:\/\//,""))}/#reminders</a>.`
    :`Sent to ${esc(to)} by AccounTAX.`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(title.replace(/<[^>]+>/g,""))}</title><style>${CSS}</style></head><body style="margin:0;padding:0;background:#f2f2f2;font-family:Inter,Arial,Helvetica,sans-serif;color:#111"><div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px">${esc(pre)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #d4d4d4"><tr><td style="background:#000;padding:22px 28px"><span style="font-size:24px;font-weight:800;color:#fff;letter-spacing:-.5px">Accoun<span style="font-weight:400;opacity:.6">TAX</span></span></td></tr><tr><td class="bar" style="height:5px;line-height:5px;font-size:0;background:#000">&nbsp;</td></tr><tr><td style="padding:30px 28px 14px"><div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#666;font-weight:600">${esc(kicker)}</div><h1 class="fu" style="margin:10px 0 8px;font-size:28px;line-height:1.15;letter-spacing:-.8px;color:#000">${title}</h1><p class="fu" style="animation-delay:.1s;margin:0;font-size:15px;line-height:1.6;color:#444">${intro}</p></td></tr>${body}<tr><td style="padding:14px 28px 30px"><p style="margin:0;font-size:15px;line-height:1.7;color:#111">With regards,<br><b>AccounTAX</b></p></td></tr><tr><td style="background:#f7f7f7;border-top:1px solid #e4e4e4;padding:16px 28px;font-size:12px;color:#666;line-height:1.6">${foot}<br>AccounTAX is a planning aid. Confirm every date with the BIR before you file.</td></tr></table></td></tr></table></body></html>`;
}

// kind: month | week | other | confirm
export function buildEmail({kind,to,site,unsub,now=new Date(),its=[],title,msg,confirmUrl}){
  const base={to,site,unsub};
  if(kind==="confirm"){
    const body=`<tr><td style="padding:0 28px 18px"><a href="${confirmUrl}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:13px 26px;border-radius:999px">Confirm my email</a></td></tr><tr><td style="padding:0 28px 12px;font-size:13px;color:#666;line-height:1.6">If you did not ask for this, ignore this email and nothing will be sent to you.</td></tr>`;
    return{subject:"AccounTAX · Please confirm your email for BIR reminders",html:wrap({...base,unsub:null,kicker:"One last step",title:'Confirm your email <span class="wv">👋</span>',intro:"Tap the button to start getting your BIR deadline reminders.",body,pre:"Confirm your email to start getting reminders"})};
  }
  if(kind==="month"){
    const md=monthRows(its,now,1),n=md.rows.length;
    const body=n?md.rows.map((r,i)=>card(r,i,false,now)).join(""):`<tr><td style="padding:0 28px 12px"><div style="border:1px solid #d4d4d4;border-radius:10px;padding:16px;font-size:14px;color:#444">No filings are due next month for your profile.</div></td></tr>`;
    return{subject:`AccounTAX · ${md.label}: ${n?n+" filing"+(n===1?"":"s")+" due next month":"nothing due next month"}`,
      html:wrap({...base,kicker:"Month ahead",title:(n?`<span class="pop" style="display:inline-block;background:#000;color:#fff;border-radius:999px;padding:0 14px;margin-right:6px">${n}</span> `:"")+(n?`filing${n===1?"":"s"} due in ${esc(md.label)}`:`Nothing due in ${esc(md.label)}`),
        intro:"It is the last week of the month, so here is what you need to file next month. Plan ahead and gather your documents early.",body,pre:`${n} filings due in ${md.label}`})};
  }
  if(kind==="week"){
    const w=its.week; if(!w) return null;
    const codes=w.rows.map(r=>r.code).join(", "),ds=dlong(w.at);
    return{subject:`AccounTAX · Due next week: ${codes} (${ds.replace(/, \d{4}$/,"")})`,
      html:wrap({...base,kicker:"One week to go",title:`Due <span class="wv">⏰</span> ${esc(ds)}`,
        intro:`One week from now, ${w.rows.length===1?"this filing is":"these filings are"} due. Here is what you need to file that week.`,
        body:w.rows.map((r,i)=>card(r,i,true,now)).join(""),pre:`${codes} due ${ds}`})};
  }
  const t=(title||"").trim()||"What’s new at AccounTAX";
  const m=(msg||"").trim()||"A quick note from AccounTAX. Check the BIR’s own announcements for any relief or extension that applies to you.";
  const body=`<tr><td style="padding:0 28px 12px"><div class="fu" style="animation-delay:.25s;border:1px solid #d4d4d4;border-left:4px solid #000;border-radius:10px;padding:16px 18px;font-size:15px;line-height:1.7;color:#222">${esc(m).replace(/\n/g,"<br>")}</div></td></tr>`;
  return{subject:`AccounTAX · ${t}`,html:wrap({...base,kicker:"Update",title:esc(t),intro:"Something worth knowing before your next filing.",body,pre:t})};
}
