// DXCD RFC3161 relay. No image, user key, database or privileged Supabase access.
const origins=new Set(["https://dauxuacuadao.info.vn","https://www.dauxuacuadao.info.vn"]);
const prefix=Uint8Array.from([0x30,0x4b,0x02,0x01,0x01,0x30,0x31,0x30,0x0d,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x01,0x05,0x00,0x04,0x20]);
function valid(a){return a.length===77&&prefix.every((v,i)=>a[i]===v)&&a[56]===2&&a[57]===16&&a[58]>0&&a[58]<128&&a[74]===1&&a[75]===1&&a[76]===255;}
let start=Date.now(),count=0;
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"";
 const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"https://dauxuacuadao.info.vn","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Vary":"Origin","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 const fail=(status,code)=>new Response(JSON.stringify({error:code}),{status,headers:{...headers,"Content-Type":"application/json"}});
 if(!origins.has(origin))return fail(403,"origin_not_allowed");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return fail(405,"method_not_allowed");
 if(req.headers.get("content-type")!=="application/timestamp-query"||Number(req.headers.get("content-length")||0)>77)return fail(400,"invalid_request");
 const rd=req.body?.getReader();if(!rd)return fail(400,"missing_request");
 const a=new Uint8Array(77);let n=0;try{for(;;){const {done,value}=await rd.read();if(done)break;if(n+value.length>77){await rd.cancel();return fail(413,"request_too_large");}a.set(value,n);n+=value.length;}}catch(_){return fail(400,"invalid_body");}
 if(n!==77||!valid(a))return fail(400,"invalid_rfc3161_query");
 if(Date.now()-start>60000){start=Date.now();count=0;}if(++count>15)return fail(429,"relay_busy_retry_in_one_minute");
 try{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000);try{
 const r=await fetch("https://freetsa.org/tsr",{method:"POST",headers:{"Content-Type":"application/timestamp-query","Accept":"application/timestamp-reply"},body:a,redirect:"error",signal:ctl.signal});
 if(!r.ok)return fail(502,"tsa_http_"+r.status);
 const stream=r.body?.getReader();if(!stream)return fail(502,"tsa_empty");
 let chunks=[],size=0;for(;;){const {done,value}=await stream.read();if(done)break;size+=value.length;if(size>131072){await stream.cancel();return fail(502,"tsa_response_too_large");}chunks.push(value);}
 const out=new Uint8Array(size);let pos=0;for(const chunk of chunks){out.set(chunk,pos);pos+=chunk.length;}
 if(size<5||out[0]!==48)return fail(502,"tsa_not_der");
 return new Response(out,{headers:{...headers,"Content-Type":"application/timestamp-reply"}});
 }finally{clearTimeout(timer);}}catch(e){return fail(502,e?.name==="AbortError"?"tsa_timeout":"tsa_connection_failed");}
});