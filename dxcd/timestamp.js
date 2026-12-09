/* RFC 3161: separate portable proof; never claim CMS verification in browser. */
(function(root){'use strict';
const CACHE='dxcd-timestamp-v1';
const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
const fromHex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const cat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length;}return out;};
const tlv=(tag,...parts)=>{const b=cat(...parts);let n=b.length,l=[];if(n<128)l=[n];else{while(n){l.unshift(n&255);n>>>=8;}l.unshift(128|l.length);}return cat(Uint8Array.of(tag,...l),b);};
const seq=(...x)=>tlv(48,...x),int=x=>tlv(2,x),oid=x=>tlv(6,fromHex(x)),SHA=oid('608648016503040201');
const b64=x=>{let s='';for(let i=0;i<x.length;i+=8192)s+=String.fromCharCode(...x.subarray(i,i+8192));return btoa(s);};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
function manifest(r){if(r.batchManifest)return r.batchManifest;if(r.kind==='document')return JSON.stringify({format:'DXCD-document-evidence-v1',documentId:'DXCD-'+r.id,title:r.title,declaredUnit:r.unit||'',claimedRegistrationTime:r.date,fileName:r.fileName,mime:r.mime,sizeBytes:r.size,fileSHA256:r.originalHash,algorithm:r.algorithm},null,2)+'\n';return JSON.stringify({format:'DXCD-evidence-v1',imageId:'DXCD-'+r.id,title:r.title,declaredUnit:r.unit||'',claimedMarkingTime:r.date,originalSHA256:r.originalHash,protectedSHA256:r.outputHash,originalDHash:r.fingerprint,width:r.w??null,height:r.h??null,algorithm:r.algorithm||'DXCD-QIM-v1'},null,2)+'\n';}
function query(hash,nonce){if(hash.length!==32||nonce.length!==16||nonce[0]<1||nonce[0]>127)throw Error('Hash hoặc nonce không hợp lệ.');return seq(int(Uint8Array.of(1)),seq(seq(SHA,tlv(5)),tlv(4,hash)),int(nonce),tlv(1,Uint8Array.of(255)));}
function node(a,i=0){if(i+2>a.length)throw Error('DER bị cắt.');const tag=a[i++];if((tag&31)===31)throw Error('DER tag không hỗ trợ.');let n=a[i++];if(n&128){const k=n&127;if(!k||k>4||i+k>a.length)throw Error('DER length lỗi.');n=0;for(let z=0;z<k;z++)n=n*256+a[i++];}if(i+n>a.length)throw Error('DER bị cắt.');return {tag,body:a.subarray(i,i+n),end:i+n};}
function kids(n){let p=0,out=[];while(p<n.body.length){const k=node(n.body,p);out.push(k);p=k.end;}return out;}
function tag(n,t){if(!n||n.tag!==t)throw Error('Cấu trúc RFC 3161 không hợp lệ.');return n;}
function top(a,t){const n=tag(node(a),t);if(n.end!==a.length)throw Error('DER có dữ liệu thừa.');return n;}
function responseStatus(response){
 const a=kids(top(response,48)),fields=kids(tag(a[0],48)),s=tag(fields[0],2);
 if(s.body.length!==1||s.body[0]>5)throw Error('Mã trạng thái RFC 3161 không hợp lệ.');
 const code=s.body[0];if(code<=1){if(!a[1])throw Error('TSA báo thành công nhưng thiếu token.');return a;}
 const names={0:'granted',1:'grantedWithMods',2:'rejection',3:'waiting',4:'revocationWarning',5:'revocationNotification'},bits={0:'badAlg – thuật toán không được chấp nhận',2:'badRequest – yêu cầu không hợp lệ',5:'badDataFormat – định dạng dữ liệu sai',14:'timeNotAvailable – nguồn thời gian chưa sẵn sàng',15:'unacceptedPolicy – chính sách không được chấp nhận',16:'unacceptedExtension – phần mở rộng không được chấp nhận',17:'addInfoNotAvailable – thiếu thông tin bổ sung',25:'systemFailure – lỗi hệ thống TSA'};
 const flags=[],f=fields.find(n=>n.tag===3);if(f){if(!f.body.length||f.body[0]>7)throw Error('TSA failInfo không hợp lệ.');for(let i=0;i<(f.body.length-1)*8-f.body[0];i++)if(f.body[1+(i>>3)]&(128>>(i%8)))flags.push(i);}
 let detail='';const strings=fields.find(n=>n.tag===48);if(strings)try{detail=kids(strings).filter(n=>n.tag===12).map(n=>new TextDecoder().decode(n.body)).join(' ').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,240);}catch(_){}
 const e=Error('TSA '+names[code]+' (PKIStatus '+code+')'+(flags.length?' · '+flags.map(i=>bits[i]||'failInfo '+i).join('; '):'')+(detail?' · '+detail:''));
 e.tsa=true;e.temporary=(code===3&&!flags.length)||(code===2&&flags.length>0&&flags.every(i=>i===14||i===25));throw e;
}
function inspect(response,hash,nonce,algorithm='608648016503040201'){const a=responseStatus(response);const ci=kids(tag(a[1],48));if(hex(tag(ci[0],6).body)!=='2a864886f70d010702')throw Error('Không phải CMS SignedData.');const sd=kids(tag(kids(tag(ci[1],160))[0],48));const eci=kids(tag(sd[2],48));if(hex(tag(eci[0],6).body)!=='2a864886f70d0109100104')throw Error('Không phải TSTInfo.');const data=tag(kids(tag(eci[1],160))[0],4).body;
const t=kids(top(data,48));const imp=kids(tag(t[2],48)),alg=kids(tag(imp[0],48));if(hex(tag(alg[0],6).body)!==algorithm||!eq(tag(imp[1],4).body,hash))throw Error('Mã băm TSA không trùng hồ sơ.');const claimed=String.fromCharCode(...tag(t[4],24).body);if(!/^\d{14}(\.\d+)?Z$/.test(claimed))throw Error('Thời gian TSA không hợp lệ.');const n=t.slice(5).find(x=>x.tag===2);if(nonce&&(!n||!eq(n.body,nonce)))throw Error('Nonce TSA không trùng yêu cầu.');return claimed;}
function getAll(){const x=JSON.parse(localStorage.getItem(CACHE)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}
function get(r){return getAll()[r.id]||null;}
function put(r,p){const a=getAll();a[r.id]=p;localStorage.setItem(CACHE,JSON.stringify(a));}
function file(data,name,type='application/octet-stream'){const b=new Blob([data],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
const RENDER_RELAY='https://dxcd-freetsa-relay.onrender.com/timestamp';
// Shared, conservative per-page pacing for relay calls. Server-side limits remain authoritative.
const relayStarts=[];let relayQueue=Promise.resolve();
function relayRun(work){
 const run=relayQueue.then(async()=>{
  for(;;){
   const now=performance.now();while(relayStarts.length&&now-relayStarts[0]>=61000)relayStarts.shift();
   const last=relayStarts[relayStarts.length-1],wait=Math.max(0,last===undefined?0:last+1000-now,relayStarts.length>=16?relayStarts[0]+61000-now:0);
   if(wait<=0){relayStarts.push(now);break;}
   await new Promise(r=>setTimeout(r,Math.ceil(wait)));
  }
  return work();
 });
 relayQueue=run.catch(()=>{});return run;
}
async function fetchTSA(url,x){return url.startsWith('https://dxcd-freetsa-relay.onrender.com/')?relayRun(()=>fetchTSANow(url,x)):fetchTSANow(url,x);}
async function fetchTSANow(url,x){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),url.startsWith('https://dxcd-freetsa-relay.onrender.com/')?90000:15000);try{
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/timestamp-query',},body:un64(x.request),signal:ctl.signal});
 if(!res.ok||!String(res.headers.get('content-type')).toLowerCase().includes('application/timestamp-reply')){
  const e=Error('HTTP '+res.status+(res.status===429?' – giới hạn lượt yêu cầu; thử lại sau, không chuyển đường để né giới hạn':res.ok?' – không phải phản hồi RFC 3161':''));
  e.http=res.status;e.limited=res.status===429;e.temporary=[408,500,502,503,504].includes(res.status);
  if(url.startsWith('https://dxcd-freetsa-relay.onrender.com/')&&String(res.headers.get('content-type')).includes('application/json'))try{const d=await res.json();if(['1.26','1.27','1.28'].includes(d.relayVersion)&&['relay','upstream','upstream_connection'].includes(d.stage)&&/^[A-Za-z0-9_]{1,64}$/.test(d.code)){e.message+=' · '+({relay:'Render',upstream:url.endsWith('/open-timestamp')?'Open TSA':'FreeTSA',upstream_connection:url.endsWith('/open-timestamp')?'Render → Open TSA':'Render → FreeTSA'}[d.stage])+' · '+d.code+(Number.isInteger(d.upstreamStatus)?' (HTTP '+d.upstreamStatus+')':'');e.upstream=d.stage!=='relay';}}catch(_){}
  throw e;
 }
 const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.length>131072)throw Error('Phản hồi quá lớn.');return bytes;
 }catch(e){if(e.name==='AbortError'||e instanceof TypeError){const n=Error(e.name==='AbortError'?'Kết nối quá thời hạn':'Không kết nối được (mạng hoặc CORS)');n.temporary=true;throw n;}throw e;}finally{clearTimeout(timer);}}
async function requestRaw(bytes,notify=()=>{}){
 const x={request:b64(bytes)},errors=[],q=kids(top(bytes,48)),imp=kids(tag(q[1],48)),alg=kids(tag(imp[0],48)),hash=tag(imp[1],4).body,nonce=q.slice(2).find(n=>n.tag===2)?.body||null,algorithm=hex(tag(alg[0],6).body);
 let retryUsed=false;
 for(const [url,label] of [[RENDER_RELAY,'FreeTSA qua Render'],['https://freetsa.org/tsr','FreeTSA trực tiếp']]){
  for(;;){
   try{notify('Đang kết nối '+label+'…');const reply=await fetchTSA(url,x);inspect(reply,hash,nonce,algorithm);return reply;}
   catch(e){errors.push(label+': '+e.message);
    if(e.limited){e.network=true;throw e;}
    if(e.tsa&&!e.temporary){e.network=true;throw e;}
    if(e.temporary&&!retryUsed){retryUsed=true;notify(label+': '+e.message+'. Tự thử lại một lần…');await new Promise(r=>setTimeout(r,5000));continue;}
    if(e.tsa||e.upstream){e.network=true;throw e;}
    if(e.http===undefined&&!e.temporary){throw e;}
    break;
   }
  }
 }
 const e=Error(errors.join(' | '));e.network=true;throw e;
}
let probeRunning=null;
async function probe(notify=()=>{}){
 if(probeRunning)return probeRunning;
 const work=(async()=>{const manifest='DXCD FreeTSA synthetic availability check v1.26\n',nonce=crypto.getRandomValues(new Uint8Array(16));nonce[0]=(nonce[0]&127)||1;const h=await digest(manifest);
 notify('Đang xin một dấu thử bằng dữ liệu mẫu, không dùng hồ sơ ảnh…');
 const response=await requestRaw(query(h,nonce),notify);
 notify('Đã nhận TSR thử; đang xác minh chữ ký…');
 return DXCDTSAVerifier.verify({provider:'FreeTSA',manifest,nonce:hex(nonce),response:b64(response)});
 })();
 probeRunning=work;try{return await work;}finally{probeRunning=null;}
}
async function requestProvider(req,provider,notify=()=>{}){
 if(provider==='FreeTSA')return requestRaw(req,notify);
 if(provider!=='Open TSA')throw Error('Nhà cung cấp không hỗ trợ');
 notify('Đang xin dấu Open TSA qua Render…');
 try{const reply=await fetchTSA('https://dxcd-freetsa-relay.onrender.com/open-timestamp',{request:b64(req)});const q=kids(top(req,48)),imp=kids(tag(q[1],48)),nonce=q.slice(2).find(n=>n.tag===2)?.body||null;inspect(reply,tag(imp[1],4).body,nonce);return reply;}catch(e){e.network=true;throw e;}
}
async function issueNewProof(x,notify=()=>{}){
 const req=un64(x.request),h=fromHex(x.manifestSHA256),n=fromHex(x.nonce);
 for(const provider of ['Open TSA','FreeTSA']){
  let bytes;try{bytes=await requestProvider(req,provider,notify);}catch(e){if(provider==='Open TSA'&&(e.temporary||e.http===404)&&!e.limited){notify('Open TSA chưa sẵn sàng; chuyển FreeTSA…');continue;}throw e;}
  const proof={...x,provider,response:b64(bytes),claimedTime:inspect(bytes,h,n)};
  const v=await DXCDTSAVerifier.verify(proof);if(v.provider!==provider)throw Error('Sai nhà cung cấp');
  if(v.caPem){proof.caPem=v.caPem;proof.chainPem=v.chainPem;proof.certificatePin=v.certificatePin;}
  return {proof,v};
 }
 throw Error('Không có TSA sẵn sàng.');
}
async function probeAny(notify=()=>{}){const manifest='DXCD dual TSA sample v1.28\n',n=crypto.getRandomValues(new Uint8Array(16));n[0]=(n[0]&127)||1;const h=await digest(manifest);return (await issueNewProof({manifest,manifestSHA256:hex(h),nonce:hex(n),request:b64(query(h,n))},notify)).v;}
function mount(el,r){el.replaceChildren();const title=document.createElement('h3');title.textContent='Dấu thời gian độc lập – Open TSA / FreeTSA';const p=document.createElement('p');p.className='muted';p.textContent='Chỉ gửi SHA-256, nonce và khi kiểm tra Open TSA, TSR tới Render. Không gửi ảnh, tên hồ sơ hay mã khóa. Open TSA dùng CA riêng đã ghim; FreeTSA giữ cách kiểm tra cũ. Chưa kiểm tra thu hồi hoặc công nhận pháp lý.';const state=document.createElement('p');state.className='status';const actions=document.createElement('div');actions.className='timestamp-actions';const btn=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;actions.append(b);return b;};const base='DXCD-'+r.id;let busy=false;
function status(s){state.textContent=s;}
let verificationRun=0;async function refresh(){const run=++verificationRun;try{const x=get(r);if(!x){status('Chưa yêu cầu dấu thời gian độc lập.');return;}if(x.manifest!==manifest(r)){status('Hồ sơ đã thay đổi; chứng cứ cũ không khớp.');return;}if(!x.response){status('Đã tạo yêu cầu; chưa nhận phản hồi TSA.');return;}status('Đã lưu TSR. Đang kiểm tra chữ ký…');try{const v=await DXCDTSAVerifier.verify(x);if(run===verificationRun)status(v.verification+' '+v.localTime+' (giờ Việt Nam).');}catch(e){if(run===verificationRun)status('Đã lưu TSR – '+DXCDTSAVerifier.formatTime(x.claimedTime)+' (giờ Việt Nam, chưa xác minh). '+e.message);}}catch(e){status(e.message);}}
async function prepare(){const m=manifest(r),old=get(r);if(old&&old.manifest===m&&old.request&&old.nonce)return old;const n=crypto.getRandomValues(new Uint8Array(16));n[0]=(n[0]&127)||1;const h=await digest(m);const x={format:'DXCD-RFC3161-v1',provider:'FreeTSA',manifest:m,manifestSHA256:hex(h),nonce:hex(n),request:b64(query(h,n)),response:null,claimedTime:null};put(r,x);return x;}
async function attach(x,bytes){if(bytes.length>131072)throw Error('Phản hồi quá lớn.');const time=inspect(bytes,fromHex(x.manifestSHA256),fromHex(x.nonce));const current=get(r);if(!current||current.request!==x.request||current.response)throw Error('Yêu cầu đã thay đổi hoặc đã có dấu.');const proof={...x,provider:'FreeTSA',response:b64(bytes),claimedTime:time};await DXCDTSAVerifier.verify(proof);put(r,proof);refresh();}
const request=btn('Xin dấu thời gian độc lập',async()=>{if(busy||root.DXCDRecordArchived?.(r.id))return;if(!confirm('Gửi SHA-256 hồ sơ và nonce tới Open TSA hoặc FreeTSA? Không gửi ảnh hay mã khóa.'))return;busy=true;request.disabled=true;try{const x=await prepare();if(x.response){refresh();return;}status('Đang yêu cầu TSA…');await ensureVerified(r,status);refresh();}catch(e){status('Chưa nhận dấu thời gian: '+e.message+'. Dùng nút Cấp dấu trực tiếp tại FreeTSA và nhập TSR, hoặc thử lại khi máy chủ hoạt động.');}finally{busy=false;request.disabled=false;}});
btn('Lưu hồ sơ JSON',()=>file(manifest(r),base+'.json','application/json'));
const official=document.createElement('a');official.href='https://freetsa.org/index_en.php';official.target='_blank';official.rel='noopener noreferrer';official.textContent='Cấp dấu trực tiếp tại FreeTSA';official.className='primary';official.style.cssText='display:block;text-align:center;padding:12px;border-radius:10px;background:#102c29;color:white;text-decoration:none;margin:12px 0';
const instructions=document.createElement('p');instructions.className='notice';instructions.textContent='Nếu cả máy chủ Render và đường dự phòng đều lỗi: lưu hồ sơ JSON, mở FreeTSA chính thức, chọn đúng tệp JSON vừa lưu trong mục Online Signature, tải TimeStampResponse, rồi nhập TSR bên dưới. Không chọn ảnh hoặc gói evidence.json. Dấu chỉ được gắn nếu hash của chính hồ sơ khớp.';

btn('Lưu yêu cầu TSQ',async()=>{try{const x=await prepare();if(x.external)throw Error('TSR cấp ngoài không khớp TSQ nội bộ. Dùng TSQ tải từ FreeTSA nếu có, hoặc kiểm tra bằng -data hồ sơ JSON.');file(un64(x.request),base+'.tsq');refresh();}catch(e){status(e.message);}});
btn('Lưu phản hồi TSR',()=>{try{const x=get(r);if(!x?.response||x.manifest!==manifest(r))throw Error('Chưa có phản hồi phù hợp.');file(un64(x.response),base+'.tsr');}catch(e){status(e.message);}});
const upload=document.createElement('input');upload.type='file';upload.accept='.tsr,application/timestamp-reply,application/octet-stream';upload.hidden=true;btn('Nhập phản hồi TSR',()=>upload.click());upload.onchange=async()=>{try{const f=upload.files[0],x=await prepare();if(!f)return;if(f.size>131072)throw Error('Phản hồi quá lớn.');const bytes=new Uint8Array(await f.arrayBuffer());try{await attach(x,bytes);}catch(first){const m=manifest(r);let match=null;for(const [name,oid] of [['SHA-256','608648016503040201'],['SHA-384','608648016503040202'],['SHA-512','608648016503040203']]){const h=new Uint8Array(await crypto.subtle.digest(name,new TextEncoder().encode(m)));try{const time=inspect(bytes,h,null,oid);match={time,name,oid,hash:hex(h)};break;}catch(_){}}if(!match)throw first;const current=get(r);if(current?.response)throw Error('Đã có phản hồi; không ghi đè.');const proof={...x,provider:'FreeTSA',response:b64(bytes),claimedTime:match.time,external:true,externalHash:match.hash,externalAlgorithm:match.name};await DXCDTSAVerifier.verify(proof);if(get(r)?.response)throw Error('Đã có phản hồi; không ghi đè.');put(r,proof);refresh();}}catch(e){status(e.message);}finally{upload.value='';}};
btn('Xuất gói chứng cứ JSON',async()=>{try{const x=await prepare();file(JSON.stringify(x,null,2),base+'.evidence.json','application/json');}catch(e){status(e.message);}});
const bundle=document.createElement('input');bundle.type='file';bundle.accept='.json,application/json';bundle.hidden=true;btn('Nhập gói chứng cứ JSON',()=>bundle.click());bundle.onchange=async()=>{try{const f=bundle.files[0];if(!f||f.size>400000)throw Error('Tệp không hợp lệ.');const x=JSON.parse(await f.text()),m=manifest(r),h=await digest(m);if(x.format!=='DXCD-RFC3161-v1'||!['FreeTSA','Open TSA'].includes(x.provider)||x.manifest!==m||x.manifestSHA256!==hex(h)||!/^[0-9a-f]{32}$/.test(x.nonce)||!eq(un64(x.request),query(h,fromHex(x.nonce))))throw Error('Gói không khớp hồ sơ.');if(get(r)?.response)throw Error('Đã có phản hồi; không ghi đè.');let time=null,extra={};if(x.response){if(x.external){const algs={'SHA-256':'608648016503040201','SHA-384':'608648016503040202','SHA-512':'608648016503040203'},oid=algs[x.externalAlgorithm];if(!oid)throw Error('Thuật toán không hỗ trợ.');const eh=new Uint8Array(await crypto.subtle.digest(x.externalAlgorithm,new TextEncoder().encode(m)));if(hex(eh)!==x.externalHash)throw Error('Hash ngoài không khớp.');time=inspect(un64(x.response),eh,null,oid);extra={external:true,externalHash:hex(eh),externalAlgorithm:x.externalAlgorithm};}else time=inspect(un64(x.response),h,fromHex(x.nonce));}const proof={format:x.format,provider:x.provider,manifest:m,manifestSHA256:hex(h),nonce:x.nonce,request:x.request,response:x.response||null,claimedTime:time,...extra};if(proof.response){const v=await DXCDTSAVerifier.verify(proof);if(v.caPem){proof.caPem=v.caPem;proof.chainPem=v.chainPem;proof.certificatePin=v.certificatePin;}}if(get(r)?.response)throw Error('Đã có phản hồi; không ghi đè.');put(r,proof);refresh();}catch(e){status(e.message);}finally{bundle.value='';}};
const cert=document.createElement('input');cert.type='file';cert.accept='.crt,.pem,.cer';cert.hidden=true;btn('Nhập chứng thư FreeTSA (một lần)',()=>cert.click());cert.onchange=async()=>{try{const f=cert.files[0];if(f){await DXCDTSAVerifier.importCert(f);await refresh();}}catch(e){status('Không nhập được chứng thư: '+e.message);}finally{cert.value='';}};btn('Kiểm tra lại chữ ký',()=>refresh());const certLink=document.createElement('a');certLink.href='https://freetsa.org/files/tsa.crt';certLink.target='_blank';certLink.rel='noopener noreferrer';certLink.textContent='Tải chứng thư FreeTSA chính thức nếu cần';const info=document.createElement('details'),s=document.createElement('summary'),text=document.createElement('pre');s.textContent='Kiểm chứng độc lập / khi TSA không kết nối';text.textContent='Lưu JSON, TSQ, TSR. Với TSR cấp trực tiếp từ FreeTSA, chỉ dùng TSQ tải cùng tại FreeTSA (nếu có), không dùng TSQ nội bộ; kiểm tra chính bằng -data JSON. Nếu chưa có TSR:\ncurl -H "Content-Type: application/timestamp-query" --data-binary @'+base+'.tsq https://freetsa.org/tsr -o '+base+'.tsr\n\nLấy chứng thư trực tiếp từ FreeTSA và xác định độ tin cậy:\ncurl -O https://freetsa.org/files/cacert.pem\ncurl -O https://freetsa.org/files/tsa.crt\n\nKiểm tra chữ ký và nội dung:\nopenssl ts -verify -in '+base+'.tsr -queryfile '+base+'.tsq -CAfile cacert.pem -untrusted tsa.crt\nopenssl ts -verify -in '+base+'.tsr -data '+base+'.json -CAfile cacert.pem -untrusted tsa.crt\nopenssl ts -reply -in '+base+'.tsr -text\n\nĐối chiếu SHA-256 của hai ảnh với JSON. Chỉ sử dụng thời gian khi chữ ký, chuỗi tin cậy và hash hợp lệ. Không chứng minh quyền sở hữu. Lưu riêng gói chứng cứ, ảnh gốc, PNG và chứng thư.';
const link=document.createElement('a');link.href='https://www.freetsa.org/index_en.php';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Mở FreeTSA chính thức';info.append(s,text,link);const advanced=document.createElement('details'),advTitle=document.createElement('summary'),main=document.createElement('div');advTitle.textContent='Công cụ nâng cao / kiểm tra và nhập xuất';main.className='timestamp-actions';for(const b of [...actions.children])if(['Xin dấu thời gian độc lập','Lưu hồ sơ JSON','Nhập phản hồi TSR','Xuất gói chứng cứ JSON','Kiểm tra lại chữ ký'].includes(b.textContent))main.append(b);advanced.append(advTitle,actions,certLink,info);el.append(title,p,state,main);DXCDCertificate.mount(el,r,refresh);el.append(official,instructions,advanced,upload,bundle,cert);refresh();}
async function ensureVerified(r,notify=()=>{}){
if(root.DXCDRecordArchived?.(r.id))throw Error('Hồ sơ đã ngưng sử dụng.');
const m=manifest(r),old=get(r);if(old?.response){if(old.manifest!==m)throw Error('Phản hồi cũ không khớp hồ sơ; giữ nguyên để đối chiếu.');return DXCDTSAVerifier.verify(old);}
const h=await digest(m),n=crypto.getRandomValues(new Uint8Array(16));n[0]=(n[0]&127)||1;
const req=query(h,n),x={format:'DXCD-RFC3161-v1',provider:'FreeTSA',manifest:m,manifestSHA256:hex(h),nonce:hex(n),request:b64(req),response:null,claimedTime:null};
notify('Bước 1/2: cấp dấu cho hồ sơ JSON');
const {proof,v:verified}=await issueNewProof(x,msg=>notify('Bước 1/2 · '+msg));
const current=get(r);if(current?.response){if(current.manifest!==m)throw Error('Hồ sơ đã thay đổi.');return DXCDTSAVerifier.verify(current);}
put(r,proof);return verified;
}
root.DXCDTimestamp={mount,manifest,query,inspect,getAll,get,file,requestRaw,requestProvider,ensureVerified,probe,probeAny,relayRun};
})(typeof window==='undefined'?globalThis:window);