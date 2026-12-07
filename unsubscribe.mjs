import { getStore } from "@netlify/blobs";

const page=m=>new Response(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center"><div><h2>AccounTAX</h2><p>${m}</p></div>`,{headers:{"content-type":"text/html; charset=utf-8"}});
export default async (req) => {
  const u=new URL(req.url), email=(u.searchParams.get("e")||"").toLowerCase(), t=u.searchParams.get("t")||"";
  const store=getStore("subscribers"), s=await store.get(email,{type:"json"});
  if(!s||s.token!==t) return page("This unsubscribe link is not valid.");
  await store.delete(email);
  return page("You are unsubscribed. You will not get any more reminders.");
};
