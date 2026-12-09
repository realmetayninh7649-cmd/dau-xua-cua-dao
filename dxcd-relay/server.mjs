import http from 'node:http';
import {openTsaTest} from './open-tsa-test.mjs';
import {verifyOpen} from './open-tsa-verify.mjs';
const origin='https://dauxuacuadao.info.vn',pattern=new RegExp("^304b0201013031300d060960864801650304020105000420[0-9a-f]{64}0210(?:0[1-9a-f]|[1-7][0-9a-f])[0-9a-f]{30}0101ff$");
let windowStart=0,used=0,inflight=0;
const RELEASE='1.28';
let lastOpenTest=null,openTestRunning=false,openTestAt=0;
function log(event,fields={}){console.log(JSON.stringify({component:'dxcd-relay',version:RELEASE,event,...fields}));}
function safeCode(e){const c=e?.cause?.code||e?.code||e?.name||'UNKNOWN';return /^[a-zA-Z0-9_]{1,64}$/.test(c)?c:'UNKNOWN';}
const server=http.createServer(async(req,res)=>{
const send=(s,d,t='text/plain; charset=utf-8')=>{res.writeHead(s,{'Content-Type':t,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(d);};
if(req.url==='/health'&&req.method==='GET')return send(200,JSON.stringify({relay:'ok',version:RELEASE,upstream:'not-tested'}),'application/json');
if(!['/timestamp','/open-tsa-test','/open-timestamp','/open-verify'].includes(req.url))return send(404,'Not found');
if(req.headers.origin!==origin)return send(403,'Origin not allowed');
res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');return send(204,'');}
if(req.method!=='POST')return send(405,'POST only');
if(req.url==='/open-tsa-test'){
 if(Number(req.headers['content-length']||0)!==0||req.headers['transfer-encoding'])return send(400,'No body allowed');
 if(openTestRunning)return send(429,'Test already running');
 if(lastOpenTest&&Date.now()-openTestAt<60000)return send(200,JSON.stringify(lastOpenTest),'application/json');
 openTestRunning=true;try{lastOpenTest=await openTsaTest();openTestAt=Date.now();log('open_tsa_diagnostic',lastOpenTest);return send(200,JSON.stringify(lastOpenTest),'application/json');}finally{openTestRunning=false;}
}
if(req.url!=='/open-verify'&&req.headers['content-type']!=='application/timestamp-query')return send(415,'Invalid content type');
const fail=(status,stage,code,extra={})=>{log('failure',{stage,code,http:status,...extra});return send(status,JSON.stringify({relayVersion:RELEASE,stage,code,...extra}),'application/json');};
try{let parts=[],n=0;const isVerify=req.url==='/open-verify',isOpen=req.url==='/open-timestamp';for await(const b of req){n+=b.length;if(n>(isVerify?180000:77)){return send(413,'Too large');}parts.push(b);}
const body=Buffer.concat(parts);if(!isVerify&&(body.length!==77||!pattern.test(body.toString('hex'))))return send(400,'Invalid query');
const now=Date.now();if(now-windowStart>=60000){windowStart=now;used=0;}if(used>=20||inflight>=2){res.setHeader('Retry-After','60');return fail(429,'relay','RATE_LIMIT');}used++;inflight++;const started=Date.now();
try{
if(isVerify){let d;try{d=JSON.parse(body.toString('utf8'));}catch(_){return send(400,'Invalid JSON');}
 if(!d||typeof d.response!=='string'||d.response.length>174764||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.response)||!/^[a-f0-9]{64}$/.test(d.hash))return send(400,'Invalid proof');
 try{const result=await verifyOpen(Buffer.from(d.response,'base64'),d.hash);return send(200,JSON.stringify(result),'application/json');}catch(e){return fail(422,'relay','OPEN_VERIFY_FAILED');}}
const r=await fetch(isOpen?'https://tsr.open-tsa.eu':'https://freetsa.org/tsr',{method:'POST',headers:{'Content-Type':'application/timestamp-query','Accept':'application/timestamp-reply'},body,redirect:'error',signal:AbortSignal.timeout(15000)});
const type=String(r.headers.get('content-type')||'').split(';')[0].toLowerCase().slice(0,100);
if(!r.ok){if(r.body)await r.body.cancel().catch(()=>{});return fail(r.status===429?429:502,'upstream','HTTP_ERROR',{upstreamStatus:r.status,elapsedMs:Date.now()-started});}
if(type!=='application/timestamp-reply'){if(r.body)await r.body.cancel().catch(()=>{});return fail(502,'upstream','UNEXPECTED_CONTENT_TYPE',{upstreamStatus:r.status,contentType:type,elapsedMs:Date.now()-started});}
const rd=r.body.getReader();let chunks=[],size=0;for(;;){const {done,value}=await rd.read();if(done)break;size+=value.length;if(size>131072){await rd.cancel();return fail(502,'upstream','RESPONSE_TOO_LARGE');}chunks.push(Buffer.from(value));}const reply=Buffer.concat(chunks);
if(isOpen){try{await verifyOpen(reply,body.subarray(24,56).toString('hex'),body);}catch(e){return fail(422,'relay','OPEN_VERIFY_FAILED');}}
log('upstream_reply',{provider:isOpen?'Open TSA':'FreeTSA',upstreamStatus:r.status,bytes:size,elapsedMs:Date.now()-started});return send(200,reply,'application/timestamp-reply');
}catch(e){if(!res.headersSent)return fail(502,'upstream_connection',safeCode(e),{elapsedMs:Date.now()-started});}finally{inflight--;}
}catch(e){if(!res.headersSent)fail(500,'relay',safeCode(e));}
});
server.requestTimeout=20000;server.headersTimeout=10000;server.listen(Number(process.env.PORT||10000),'0.0.0.0');
