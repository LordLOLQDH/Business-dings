import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{...cors,"Cache-Control":"no-store"}});
async function sha256(v:string){const d=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)));return Array.from(d).map(b=>b.toString(16).padStart(2,"0")).join("");}
function makeToken(){const b=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function callRateLimit(rpc:string,headers:Record<string,string>,payload:unknown){
  for(let attempt=0;attempt<4;attempt++){
    const response=await fetch(rpc,{method:"POST",headers,body:JSON.stringify(payload)});
    if(response.ok)return {ok:true,response};
    const detail=await response.text();
    if(response.status===401&&detail.includes("JWT issued at future")&&attempt<3){
      await sleep(500*(attempt+1));
      continue;
    }
    return {ok:false,status:response.status,detail};
  }
  return {ok:false,status:401,detail:"JWT issued at future after retries"};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const body=await req.json();const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Bitte gib eine gültige E-Mail-Adresse ein."},400);
  const url=Deno.env.get("SUPABASE_URL");const keysRaw=Deno.env.get("SUPABASE_SECRET_KEYS");const jwt=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!keysRaw||!jwt)return json({error:"Backend nicht vollständig konfiguriert."},503);
  const key=JSON.parse(keysRaw).default;if(!key)return json({error:"Backend-Schlüssel fehlt."},503);
  const headers={apikey:key,Authorization:"Bearer "+jwt,"Content-Type":"application/json"};
  const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
  const rpc=url+"/rest/v1/rpc/adpixel_consume_auth_attempt";
  const [g,i]=await Promise.all([
   callRateLimit(rpc,headers,{p_attempt_key:await sha256("gig-shop-email-deletion-v2:global"),p_limit:100,p_window_seconds:86400}),
   callRateLimit(rpc,headers,{p_attempt_key:await sha256("gig-shop-email-deletion-v2:ip:"+ip),p_limit:10,p_window_seconds:86400})
  ]);
  if(!g.ok||!i.ok){console.error("Rate limit RPC failed",g,i);return json({error:"Der Dienst ist momentan nicht verfügbar. Bitte versuche es erneut."},503);}
  const [go,io]=await Promise.all([g.response.json(),i.response.json()]);if(go!==true||io!==true)return json({error:"Zu viele Anfragen. Bitte versuche es später erneut."},429);
  const token=makeToken();const hash=await sha256(token);const inserted=await fetch(new URL("/rest/v1/gig_shop_email_deletion_requests",url),{method:"POST",headers:{...headers,Prefer:"return=representation"},body:JSON.stringify({email,status:"pending",status_token_hash:hash,status_expires_at:new Date(Date.now()+365*86400000).toISOString()})});
  if(!inserted.ok){console.error("Deletion request insert failed",inserted.status,await inserted.text());return json({error:"Die Anfrage konnte nicht gespeichert werden. Bitte versuche es später erneut."},502);}
  const rows=await inserted.json();const created=rows?.[0]?.created_at||new Date().toISOString();
  return json({success:true,message:"Deine Anfrage ist eingegangen. Die gespeicherte E-Mail-Adresse wird automatisch nach 30 Tagen gelöscht.",reference:token,delete_scheduled_for:new Date(Date.parse(created)+30*86400000).toISOString()});
 }catch(e){console.error("Deletion request error",e);return json({error:"Die Anfrage konnte nicht verarbeitet werden."},500);}
});