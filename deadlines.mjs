// Port of the deadline rules in index.html (keep in sync with the page).
const MO = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// Partial list of national holidays, same as the page. Add next year's before it runs out.
const HOL = new Set(["2026-11-30","2026-12-08","2026-12-24","2026-12-25","2026-12-30","2026-12-31","2027-01-01","2027-02-25","2027-03-25","2027-03-26","2027-04-09","2027-08-21","2027-08-30","2027-11-01","2027-11-30","2027-12-08"]);
export const FORMS = {
  "0619-E":"Monthly Remittance of Creditable Income Taxes Withheld (Expanded)","1601-C":"Monthly Remittance of Compensation Withholding Tax",
  "1601-EQ":"Quarterly Remittance of Creditable Income Taxes Withheld (Expanded)","2550Q":"Quarterly VAT Return","2551Q":"Quarterly Percentage Tax Return",
  "1701Q":"Quarterly Income Tax Return (Individuals)","1701":"Annual Income Tax Return (Individuals, 1701 / 1701A)","1702Q":"Quarterly Income Tax Return (Corporations)",
  "1702":"Annual Income Tax Return (Corporations, 1702-RT)","0619-F":"Monthly Remittance of Final Income Taxes Withheld",
  "1601-FQ":"Quarterly Remittance of Final Income Taxes Withheld","1604-C":"Annual Information Return of Income Taxes Withheld on Compensation",
  "1604-E":"Annual Information Return of Creditable Income Taxes Withheld (Expanded)"
};
export const CLS = {
  free:{f:["1701Q","1701","2551Q"]},
  sole:{f:["1701Q","1701","2551Q","1601-C","0619-E","1601-EQ"]},
  vat:{f:["2550Q","1702Q","1702","1601-C","0619-E","1601-EQ"]},
  cpa:{f:["1701Q","1701","2551Q","1601-C","0619-E","1601-EQ"]},
  corp:{f:["1702Q","1702","2551Q","1601-C","0619-E","1601-EQ"]}
};
function due(y,m,d){
  let t=new Date(Date.UTC(y,m,d));
  while([0,6].includes(t.getUTCDay())||HOL.has(t.toISOString().slice(0,10))) t=new Date(t.getTime()+864e5);
  return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate(),15,59,59));
}
const eom=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
function gen(code,Y,fye){
  const out=[];
  const add=(mi,d,p)=>out.push({code,p,y:Y+(mi>11?1:0),m:mi%12,at:due(Y+(mi>11?1:0),mi%12,d)});
  switch(code){
    case "1604-C": add(0,31,`Annual return for ${Y-1}`);break;
    case "1604-E": add(2,1,`Annual return for ${Y-1}`);break;
    case "1701": add(3,15,`Annual return for ${Y-1}`);break;
    case "1702": add(fye+4,15,`FY ending ${MO[fye]} ${Y}`);break;
    case "1701Q": [[4,15,"Q1"],[7,15,"Q2"],[10,15,"Q3"]].forEach(([mi,d,q])=>add(mi,d,q+" "+Y));break;
    case "1702Q": [-9,-6,-3].forEach((k,i)=>{const t=new Date(Date.UTC(Y,fye+k+1,0)+5184000000);
      out.push({code,p:`Q${i+1} of FY ending ${MO[fye]} ${Y}`,y:t.getUTCFullYear(),m:t.getUTCMonth(),at:due(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate())})});break;
    case "2550Q": case "2551Q": [[0,25,"Q4 "+(Y-1)],[3,25,"Q1 "+Y],[6,25,"Q2 "+Y],[9,25,"Q3 "+Y]].forEach(([mi,d,p])=>add(mi,d,p));break;
    case "1601-C": for(let i=0;i<12;i++) add(i+1,10,MO[i]+" "+Y);break;
    case "0619-E": case "0619-F": for(let i=0;i<12;i++) if(i%3!==2) add(i+1,10,MO[i]+" "+Y);break;
    case "1601-EQ": case "1601-FQ": [[0,"Q4 "+(Y-1)],[3,"Q1 "+Y],[6,"Q2 "+Y],[9,"Q3 "+Y]].forEach(([mi,p])=>add(mi,eom(Y,mi),p));break;
  }
  return out;
}
// profile: {cls, wh, fin, efps, grp, fye, filed:{id:true}}
export function allFor(p,now=new Date()){
  const y=now.getUTCFullYear(), cls=CLS[p.cls]?p.cls:"free";
  const whList=["1601-C","0619-E","1601-EQ","1604-C","1604-E"], finList=["0619-F","1601-FQ"];
  const fye=Number.isInteger(+p.fye)&&p.fye!==""&&p.fye!=null?+p.fye:11;
  const grp={A:15,B:14,C:13,D:12,E:11};
  const list=[];
  CLS[cls].f.filter(c=>!whList.includes(c)).concat(p.wh!==false?whList:[]).concat(p.fin?finList:[])
    .forEach(code=>[y-1,y,y+1].forEach(yr=>gen(code,yr,fye).forEach(x=>list.push(x))));
  if(p.efps) list.forEach(x=>{ if(["1601-C","0619-E","0619-F"].includes(x.code)) x.at=due(x.y,x.m,grp[p.grp]||15); });
  list.forEach(x=>x.id=x.code+"|"+x.p);
  const seen=new Set();
  return list.filter(x=>!seen.has(x.id)&&seen.add(x.id)).sort((a,b)=>a.at-b.at);
}
// All upcoming, unfiled deadlines across one or more profiles (deduped by code+date).
export function items(profiles,now=new Date()){
  const seen=new Set(),out=[];
  (profiles&&profiles.length?profiles:[{cls:"free"}]).forEach(p=>allFor(p,now).forEach(f=>{
    if(p.filed&&p.filed[f.id]) return;
    const k=f.code+"|"+f.at.getTime(); if(seen.has(k)) return; seen.add(k); out.push({code:f.code,at:f.at});
  }));
  return out.sort((a,b)=>a.at-b.at);
}
// Manila calendar helpers
export const mp=d=>{const p=new Date(d.getTime()+8*36e5);return{y:p.getUTCFullYear(),m:p.getUTCMonth(),d:p.getUTCDate()}};
export const dkey=d=>{const p=mp(d);return p.y*10000+p.m*100+p.d};
