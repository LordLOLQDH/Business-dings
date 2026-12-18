import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{...cors,"Cache-Control":"no-store"}});
async function sha256(v:string){const d=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)));return Array.from(d).map(b=>b.toString(16).padStart(2,"0")).join("");}
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function callRateLimit(rpc:string,headers:Record<string,string>,payload:unknown){
  for(let attempt=0;attempt<4;attempt++){
    const response=await fetch(rpc,{method:"POST",headers,body:JSON.stringify(payload)});
    if(response.ok)return {ok:true,response};
    const detail=await response.text();
    if(response.status===401&&detail.includes("JWT issued at future")&&attempt<3){await sleep(500*(attempt+1));continue;}
    return {ok:false,status:response.status,detail};
  }
  return {ok:false,status:401,detail:"JWT issued at future after retries"};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const body=await req.json();const token=typeof body.reference==="string"?body.reference.trim():"";
  if(!/^[A-Za-z0-9_-]{40,50}$/.test(token))return json({error:"Keine passende Vorgangsnummer gefunden. Bitte prüfe die Eingabe."},404);
  const url=Deno.env.get("SUPABASE_URL");const keysRaw=Deno.env.get("SUPABASE_SECRET_KEYS");const jwt=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!keysRaw||!jwt)return json({error:"Backend nicht vollständig konfiguriert."},503);
  const key=JSON.parse(keysRaw).default;if(!key)return json({error:"Backend-Schlüssel fehlt."},503);
  const headers={apikey:key,Authorization:"Bearer "+jwt,"Content-Type":"application/json"};
  const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
  const rpc=url+"/rest/v1/rpc/adpixel_consume_auth_attempt";
  const [g,i]=await Promise.all([
   callRateLimit(rpc,headers,{p_attempt_key:await sha256("gig-shop-email-deletion-status-v2:global"),p_limit:100,p_window_seconds:86400}),
   callRateLimit(rpc,headers,{p_attempt_key:await sha256("gig-shop-email-deletion-status-v2:ip:"+ip),p_limit:30,p_window_seconds:3600})
  ]);
  if(!g.ok||!i.ok){console.error("Status rate limit RPC failed",g,i);return json({error:"Der Dienst ist momentan nicht verfügbar."},503);}
  const [go,io]=await Promise.all([g.response.json(),i.response.json()]);if(go!==true||io!==true)return json({error:"Zu viele Statusabfragen. Bitte später erneut versuchen."},429);
  const result=await fetch(url+"/rest/v1/rpc/consume_gig_shop_email_deletion_token",{method:"POST",headers,body:JSON.stringify({p_token_hash:await sha256(token)})});
  if(!result.ok){console.error("Atomic deletion token consume failed",result.status,await result.text());return json({error:"Der Status konnte gerade nicht abgefragt werden. Bitte versuche es erneut."},502);}
  const rows=await result.json();const row=rows?.[0];
  if(!row||row.outcome==="invalid")return json({error:"Keine passende Vorgangsnummer gefunden. Sie ist ungültig, abgelaufen oder wurde bereits verwendet."},404);
  if(row.outcome==="not_found")return json({success:true,status:"not_found",status_text:"Adresse nicht gefunden – es war keine passende gespeicherte E-Mail-Adresse vorhanden. Es wurde nichts gelöscht.",created_at:row.created_at,processed_at:row.processed_at});
  if(row.outcome==="completed")return json({success:true,status:"completed",status_text:"Löschung abgeschlossen – die gespeicherte E-Mail-Adresse wurde entfernt.",created_at:row.created_at,processed_at:row.processed_at});
  return json({error:"Der Status konnte nicht eindeutig zugeordnet werden."},404);
 }catch(e){console.error("Status check error",e);return json({error:"Die Statusabfrage konnte nicht verarbeitet werden."},500);}
});