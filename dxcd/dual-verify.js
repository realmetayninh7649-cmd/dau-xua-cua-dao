(function(root){'use strict';
const free=root.DXCDTSAVerifier,PIN='e45a75cb526087638107d4a3e9535b51145efddf88c5cabea9b09e0ab439af95',URL='https://dxcd-freetsa-relay.onrender.com/open-verify';
const hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join(''),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),fromHex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
const text='Chữ ký Open TSA và chuỗi khớp CA riêng đã ghim (xác minh qua Render); chưa kiểm tra thu hồi hoặc công nhận pháp lý.';
const cache=new Map(),pending=new Map();
async function open(x,input){if(!x?.response||!(input instanceof Uint8Array))throw Error('Thiếu chứng cứ');const b=un64(x.response);if(b.length>131072)throw Error('TSR quá lớn');const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',input));if(!x.external&&!/^[a-f0-9]{32}$/.test(x.nonce||''))throw Error('Thiếu nonce');
const time=root.DXCDTimestamp.inspect(b,hash,x.external?null:fromHex(x.nonce));const key=hex(hash)+':'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b)));
if(cache.has(key))return cache.get(key);if(pending.has(key))return pending.get(key);
const work=root.DXCDTimestamp.relayRun(async()=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),90000);
try{const res=await fetch(URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({hash:hex(hash),response:x.response}),signal:ctl.signal});if(!res.ok){const e=Error('Open TSA: kiểm tra qua Render thất bại (HTTP '+res.status+')');e.http=res.status;e.limited=res.status===429;e.network=[408,429,500,502,503,504].includes(res.status);throw e;}const v=await res.json();if(v.ok!==true||v.provider!=='Open TSA'||v.certificatePin!==PIN||typeof v.caPem!=='string'||typeof v.chainPem!=='string')throw Error('Kết quả xác minh CA không hợp lệ');
const out={provider:'Open TSA',time,localTime:free.formatTime(time),certificatePin:PIN,caPem:v.caPem,chainPem:v.chainPem,verification:text};cache.set(key,out);if(cache.size>64)cache.delete(cache.keys().next().value);return out;
}finally{clearTimeout(timer);}});pending.set(key,work);try{return await work;}finally{pending.delete(key);}}
async function verifyBytes(x,input){if(x.provider==='Open TSA')return open(x,input);if(x.provider==='FreeTSA'){const v=await free.verifyBytes(x,input);return {...v,provider:'FreeTSA',verification:'Chữ ký FreeTSA khớp chứng thư đã ghim và mã băm; chưa kiểm tra CA/thu hồi.'};}
if(x.provider!=null)throw Error('Nhà cung cấp chưa hỗ trợ');try{return await verifyBytes({...x,provider:'FreeTSA'},input);}catch(e){try{return await open(x,input);}catch(n){throw Error('FreeTSA: '+e.message+' | Open TSA: '+n.message);}}}
async function verify(x){if(typeof x?.manifest!=='string')throw Error('Thiếu hồ sơ');return verifyBytes(x,new TextEncoder().encode(x.manifest));}
root.DXCDTSAVerifier={...free,verify,verifyBytes};
})(window);
