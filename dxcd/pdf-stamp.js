/* PDF document timestamp, ETSI.RFC3161. Only for DXCD-generated PDF layout.
   The timestamp token is CMS ContentInfo, not the enclosing TimeStampResp. */
(function(root){'use strict';
const SIZE=32768,MARK='/ByteRange [0 000000000000 000000000000 000000000000] /Contents <',zeros='0'.repeat(SIZE*2),enc=s=>Uint8Array.from(s,c=>c.charCodeAt(0)&255),hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join(''),fromHex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
function cat(...a){const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let p=0;for(const x of a){o.set(x,p);p+=x.length;}return o;}
function ascii(a){let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return s;}
function locate(a){if(a.length>64*1048576||ascii(a.subarray(0,8))!=='%PDF-1.7')throw Error('PDF không hỗ trợ.');const s=ascii(a),re=/\/ByteRange \[0 (\d{12}) (\d{12}) (\d{12})\] \/Contents <([0-9a-fA-F]{65536})>/g,m=re.exec(s);if(!m||re.exec(s))throw Error('Không tìm thấy một dấu thời gian PDF DXCD duy nhất.');const start=m.index+m[0].indexOf('<'),end=start+2+SIZE*2;return {m,start,end};}
function prepare(a){const {m,start,end}=locate(a);if(m[1]!=='000000000000'||m[2]!=='000000000000'||m[3]!=='000000000000'||m[4]!==zeros)throw Error('PDF đã có ByteRange.');const n=x=>String(x).padStart(12,'0'),out=a.slice(),header='/ByteRange [0 '+n(start)+' '+n(end)+' '+n(out.length-end)+'] /Contents <';out.set(enc(header),m.index);return out;}
function split(a){const {m,start,end}=locate(a);if(+m[1]!==start||+m[2]!==end||+m[3]!==a.length-end)throw Error('ByteRange không bao phủ toàn bộ PDF ngoài vùng chữ ký.');return {start,end,range:cat(a.subarray(0,start),a.subarray(end)),contents:fromHex(m[4])};}
function node(a,i=0){const start=i;if(i+2>a.length)throw Error('DER bị cắt');const tag=a[i++];let n=a[i++];if(n&128){const k=n&127;if(!k||k>4||i+k>a.length||a[i]===0)throw Error('DER length lỗi');n=0;for(let j=0;j<k;j++)n=n*256+a[i++];if(n<128)throw Error('DER không chuẩn');}if(i+n>a.length)throw Error('DER bị cắt');return {tag,body:a.subarray(i,i+n),raw:a.subarray(start,i+n),end:i+n};}
function tlv(t,b){let n=b.length,l=[];if(n<128)l=[n];else{while(n){l.unshift(n&255);n>>>=8;}l.unshift(128|l.length);}return cat(Uint8Array.of(t,...l),b);}
function token(r){const outer=node(r);if(outer.tag!==48||outer.end!==r.length)throw Error('TSR không hợp lệ.');const s=node(outer.body),i=node(s.body),t=node(outer.body,s.end);if(s.tag!==48||i.tag!==2||i.body.length!==1||i.body[0]>1||t.tag!==48||t.end!==outer.body.length)throw Error('TSA chưa cấp token.');return t.raw;}
function responseFromToken(t){return tlv(48,cat(Uint8Array.of(48,3,2,1,0),t));}
function insert(a,r){const p=split(a);if(p.contents.some(b=>b!==0))throw Error('PDF đã chứa token. Không ghi đè.');const t=token(r);if(t.length>SIZE)throw Error('Token vượt vùng dự phòng.');const out=a.slice();out.set(enc(hex(t).padEnd(SIZE*2,'0')),p.start+1);return out;}
function extract(a){const p=split(a);if(!p.contents.some(b=>b!==0))throw Error('PDF chưa được cấp dấu thời gian.');const n=node(p.contents);if(n.tag!==48||p.contents.subarray(n.end).some(b=>b!==0))throw Error('Token PDF hoặc vùng đệm không hợp lệ.');return {range:p.range,response:responseFromToken(n.raw)};}
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);},hash=async(b,name='SHA-256')=>new Uint8Array(await crypto.subtle.digest(name,b));
async function bind(a,r,nonce=null,provider=null){const p=split(a);let time=null;for(const [name,oid] of [['SHA-256','608648016503040201'],['SHA-384','608648016503040202'],['SHA-512','608648016503040203']]){try{time=DXCDTimestamp.inspect(r,await hash(p.range,name),nonce,oid);break;}catch(_){}}
if(!time)throw Error('TSR không khớp ByteRange của PDF.');let verification='Chưa kiểm chứng chữ ký';try{const v=await DXCDTSAVerifier.verifyBytes({response:b64(r),external:!nonce,nonce:nonce?hex(nonce):null,provider},p.range);verification=v.verification+' '+v.localTime;}catch(e){verification='Chưa xác minh chữ ký: '+e.message;}
return {bytes:insert(a,r),time,verification};}
async function verify(a,provider=null){const p=extract(a);return DXCDTSAVerifier.verifyBytes({response:b64(p.response),external:true,provider},p.range);}
async function bindVerified(a,r,nonce,provider){
 if(!(nonce instanceof Uint8Array)||nonce.length!==16||!['Open TSA','FreeTSA'].includes(provider))throw Error('Thiếu nonce hoặc nhà cung cấp.');
 const before=split(a),expected=await hash(before.range);
 const time=DXCDTimestamp.inspect(r,expected,nonce);
 const bytes=insert(a,r),final=extract(bytes),actual=await hash(final.range);
 if(hex(actual)!==hex(expected))throw Error('ByteRange thay đổi khi nhúng token.');
 DXCDTimestamp.inspect(final.response,actual,nonce);
 const verified=await DXCDTSAVerifier.verifyBytes({response:b64(final.response),external:false,nonce:hex(nonce),provider},final.range);
 if(verified.provider!==provider)throw Error('Nhà cung cấp dấu PDF không khớp hồ sơ');
 return {bytes,time,verified,verification:verified.verification+' '+verified.localTime};
}
function db(){return new Promise((resolve,reject)=>{const q=indexedDB.open('dxcd-pdf-stamp-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('pdf');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});}
async function store(key,value){const d=await db();try{return await new Promise((resolve,reject)=>{const t=d.transaction('pdf',value===undefined?'readonly':'readwrite'),s=t.objectStore('pdf'),q=value===undefined?s.get(key):value===null?s.delete(key):s.put(value,key);t.oncomplete=()=>resolve(q.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}finally{d.close();}}
root.DXCDPDFStamp={placeholder:MARK+zeros+'>',prepare,split,insert,extract,bind,bindVerified,verify,store,hash};
})(typeof window==='undefined'?globalThis:window);