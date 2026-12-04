import http from 'node:http';
const origin='https://dauxuacuadao.info.vn',pattern=new RegExp("^304b0201013031300d060960864801650304020105000420[0-9a-f]{64}0210(?:0[1-9a-f]|[1-7][0-9a-f])[0-9a-f]{30}0101ff$");
let windowStart=0,used=0,inflight=0;
const server=http.createServer(async(req,res)=>{
const send=(s,d,t='text/plain; charset=utf-8')=>{res.writeHead(s,{'Content-Type':t,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(d);};
if(req.url==='/health'&&req.method==='GET')return send(200,'ok');
if(req.url!=='/timestamp')return send(404,'Not found');
if(req.headers.origin!==origin)return send(403,'Origin not allowed');
res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');return send(204,'');}
if(req.method!=='POST')return send(405,'POST only');
if(req.headers['content-type']!=='application/timestamp-query')return send(415,'Invalid content type');
try{let parts=[],n=0;for await(const b of req){n+=b.length;if(n>77){return send(413,'Too large');}parts.push(b);}
const body=Buffer.concat(parts);if(body.length!==77||!pattern.test(body.toString('hex')))return send(400,'Invalid query');
const now=Date.now();if(now-windowStart>=60000){windowStart=now;used=0;}if(used>=20||inflight>=2){res.setHeader('Retry-After','60');return send(429,'Try again later');}used++;inflight++;
try{const r=await fetch('https://freetsa.org/tsr',{method:'POST',headers:{'Content-Type':'application/timestamp-query','Accept':'application/timestamp-reply'},body,redirect:'error',signal:AbortSignal.timeout(15000)});
if(!r.ok||!String(r.headers.get('content-type')).includes('application/timestamp-reply'))return send(502,'FreeTSA unavailable');
const rd=r.body.getReader();let chunks=[],size=0;for(;;){const {done,value}=await rd.read();if(done)break;size+=value.length;if(size>131072){await rd.cancel();return send(502,'Response too large');}chunks.push(Buffer.from(value));}return send(200,Buffer.concat(chunks),'application/timestamp-reply');
}finally{inflight--;}
}catch(e){if(!res.headersSent)send(502,'Timestamp relay unavailable');}
});
server.requestTimeout=20000;server.headersTimeout=10000;server.listen(Number(process.env.PORT||10000),'0.0.0.0');
