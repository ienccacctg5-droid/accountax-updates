import { getStore } from "@netlify/blobs";
import { siteUrl } from "./_lib/run.mjs";

export default async (req) => {
  const u=new URL(req.url), email=(u.searchParams.get("e")||"").toLowerCase(), t=u.searchParams.get("t")||"";
  const store=getStore("subscribers"), s=await store.get(email,{type:"json"});
  if(!s||s.token!==t) return new Response("This confirmation link is not valid.",{status:400});
  await store.setJSON(email,{...s,...(s.pending||{}),pending:null,confirmed:true,confirmedAt:Date.now()});
  // Send them back to the site; the page stores the secret and removes it from the address bar.
  return Response.redirect(`${siteUrl()}/?sub=${s.token}&email=${encodeURIComponent(email)}#reminders`,302);
};
