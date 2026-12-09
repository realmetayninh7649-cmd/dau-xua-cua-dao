/* A4 evidence report: provider-specific RFC3161 manifest and PDF timestamp. Visual labels are DXCD-issued, not third-party seals. */
(function(root){'use strict';
const enc=s=>Uint8Array.from(s,c=>c.charCodeAt(0)&255),utf=s=>new TextEncoder().encode(s),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
const digest=async b=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',b)));
function concat(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length;}return out;}
function pdf(pages,attachments,stamp=false){
 if(!pages.length)throw Error('Thiếu trang PDF');
 const objects=[null,null,null];const add=x=>{objects.push(typeof x==='string'?enc(x):x);return objects.length-1;};
 const stream=(dict,data)=>concat([enc('<< '+dict+' /Length '+data.length+' >>\nstream\n'),data,enc('\nendstream')]);
 const pageRefs=[],fileRefs=[];const sig=stamp?add('<< /Type /DocTimeStamp /Filter /Adobe.PPKLite /SubFilter /ETSI.RFC3161 '+DXCDPDFStamp.placeholder+' >>'):null;const widget=stamp?add('<< /Type /Annot /Subtype /Widget /FT /Sig /T (DXCD-DocTimeStamp) /Rect [0 0 0 0] /F 4 /V '+sig+' 0 R >>'):null;
 for(const page of pages){
 const im=add(stream('/Type /XObject /Subtype /Image /Width '+page.w+' /Height '+page.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',page.bytes));
 const content=add(stream('',enc('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q')));
 pageRefs.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+content+' 0 R'+(stamp&&pageRefs.length===0?' /Annots ['+widget+' 0 R]':'')+' >>'));
 }
 for(const f of attachments.slice().sort((a,b)=>a.name.localeCompare(b.name))){
 if(!/^[a-zA-Z0-9_.-]{1,120}$/.test(f.name))throw Error('Tên đính kèm không hợp lệ');
 const data=add(stream('/Type /EmbeddedFile /Params << /Size '+f.bytes.length+' >>',f.bytes));
 const spec=add('<< /Type /Filespec /F ('+f.name+') /UF ('+f.name+') /EF << /F '+data+' 0 R >> /AFRelationship /Data >>');
 fileRefs.push({name:f.name,id:spec});
 }
 objects[1]=enc('<< /Type /Catalog /Pages 2 0 R'+(stamp?' /Extensions << /ESIC << /BaseVersion /1.7 /ExtensionLevel 5 >> >> /AcroForm << /Fields ['+widget+' 0 R] /SigFlags 3 >>':'')+(fileRefs.length?' /Names << /EmbeddedFiles << /Names ['+fileRefs.map(f=>'('+f.name+') '+f.id+' 0 R').join(' ')+'] >> >> /AF ['+fileRefs.map(f=>f.id+' 0 R').join(' ')+']':'')+' >>');
 objects[2]=enc('<< /Type /Pages /Count '+pageRefs.length+' /Kids ['+pageRefs.map(n=>n+' 0 R').join(' ')+'] >>');
 const chunks=[enc('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')],offset=[0];let pos=chunks[0].length;
 for(let i=1;i<objects.length;i++){offset.push(pos);const o=concat([enc(i+' 0 obj\n'),objects[i],enc('\nendobj\n')]);chunks.push(o);pos+=o.length;}
 chunks.push(enc('xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offset.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n'));
 return concat(chunks);
}
function formatDate(value){if(!value)return 'Không ghi nhận';const d=new Date(value);return Number.isFinite(+d)?(()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));return p.hour+':'+p.minute+':'+p.second+' – '+p.day+'/'+p.month+'/'+p.year;})():String(value);}
function pagesFor(data){
 const W=1240,H=1754,M=86,R=W-M,MAX=H-138;let canvas,ctx,y,pages=[];
 function text(s,x,yy,size=27,color='#24332f',bold=false){ctx.fillStyle=color;ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';ctx.fillText(s,x,yy);}
 function line(s,size=24){ctx.font=size+'px Arial, sans-serif';const lines=[];let l='';for(const word of String(s??'').split(/\s+/)){let candidate=l?l+' '+word:word;if(ctx.measureText(candidate).width>R-M){if(l){lines.push(l);l='';}for(const ch of word){if(ctx.measureText(l+ch).width>R-M){lines.push(l);l='';}l+=ch;}}else l=candidate;}if(l||!lines.length)lines.push(l);return lines;}
 function finish(){if(!canvas)return;ctx.strokeStyle='#b4a37b';ctx.beginPath();ctx.moveTo(M,H-105);ctx.lineTo(R,H-105);ctx.stroke();text('DXCD PROTECT • PHIẾU TỔNG HỢP CHỨNG CỨ • KHÔNG PHẢI GIẤY CẤP QUYỀN SỞ HỮU',M,H-72,17,'#52645a');text('Trang '+(pages.length+1),R-100,H-44,18,'#52645a');pages.push({w:W,h:H,bytes:un64(canvas.toDataURL('image/jpeg',0.95).split(',')[1])});canvas.width=canvas.height=1;}
 function start(first=false){if(canvas)finish();canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#b4a37b';ctx.lineWidth=2;ctx.strokeRect(35,35,W-70,H-70);ctx.fillStyle='#102c29';ctx.fillRect(M,76,R-M,68);text('DXCD PROTECT   /   DẤU XƯA CỬA ĐẠO',M+22,119,28,'#ffffff',true);y=190;if(first){text('PHIẾU GHI NHẬN',M,y+20,49,'#102c29',true);text('VÀ ĐỐI CHỨNG TƯ LIỆU SỐ',M,y+77,37,'#102c29',true);y+=125;}else{text('PHỤ LỤC ĐỐI CHỨNG',M,y+18,34,'#102c29',true);y+=60;}}
 function ensure(n){if(y+n>MAX)start(false);}
 function block(label,value){const ls=line(value),need=26+ls.length*30+11;ensure(need<MAX-260?need:67);text(label.toUpperCase(),M,y,18,'#7c6840',true);y+=26;for(const l of ls){ensure(30);text(l,M,y,24);y+=30;}y+=11;}
 function section(s){ensure(95);ctx.fillStyle='#edf2ef';ctx.fillRect(M,y-24,R-M,39);text(s,M+14,y+3,23,'#102c29',true);y+=48;}
 start(true);
 if(data.verifiedManifest){
 ensure(214);const top=y-20;
 ctx.fillStyle='#f1f6f3';ctx.fillRect(M,top,R-M,218);ctx.strokeStyle='#315e4c';ctx.lineWidth=2;ctx.strokeRect(M,top,R-M,218);
 text('CHỨNG THỰC THỜI GIAN ĐỘC LẬP',M+22,top+32,23,'#315e4c',true);
 text(data.provider+'  |  RFC 3161',M+22,top+79,39,'#102c29',true);
 text('Thời gian hồ sơ: '+data.tsaTime,M+22,top+115,26,'#24332f');
 text(data.provider==='Open TSA'?'Chữ ký và chuỗi khớp CA đã ghim':'Chữ ký khớp chứng thư đã ghim',M+22,top+147,22,'#285b43',true);
 text('Mã băm hồ sơ: trùng khớp',M+22,top+177,23,'#285b43',true);
 text(data.provider==='Open TSA'?'Chưa kiểm tra thu hồi / công nhận pháp lý.':'Chưa kiểm tra đầy đủ chuỗi CA / thu hồi.',M+22,top+203,18,'#52645a');
 const red='#a22d33',sx=R-280,sy=top+24;ctx.strokeStyle=red;ctx.lineWidth=3;ctx.strokeRect(sx,sy,256,155);ctx.lineWidth=1.4;ctx.strokeRect(sx+6,sy+6,244,143);text('DXCD KIỂM TRA',sx+27,sy+33,22,red,true);text('CHỮ KÝ KHỚP',sx+25,sy+73,25,red,true);text(data.provider+' · RFC 3161',sx+23,sy+103,21,red);text('Nhãn kết quả nội bộ',sx+29,sy+132,19,red);
 y=top+260;
 }block('Mã hồ sơ',data.id);block('Tên tư liệu / lô',data.title);block('Đơn vị đăng ký (tự khai)',data.unit||'Không ghi nhận / danh sách đính kèm');block('Thời điểm ghi nhận theo thiết bị',data.claimedDate);
 if(data.detail)block('Thông tin tư liệu',data.detail);
 section('01 / CHỨNG THỰC THỜI GIAN HỒ SƠ JSON');block('Nhà cung cấp dấu thời gian',data.provider);block('Thời gian chứng thực hồ sơ',data.tsaTime);block('Kết quả kiểm tra chữ ký hồ sơ',data.verification);if(data.certificatePin)block('SHA-256 chứng thư / CA đã ghim',data.certificatePin);block('SHA-256 hồ sơ JSON',data.manifestHash);
 if(!data.batch)start(false);
 section('02 / DẤU VÂN TAY TƯ LIỆU');
 for(const row of data.rows){block(row.label,row.value);}
 if(data.responseHash)block('SHA-256 tệp phản hồi TSR',data.responseHash);
 section('03 / CHỮ KÝ VÀ KIỂM CHỨNG');
 block('Hai dấu thời gian riêng biệt',data.pdfStamp?'Mục 01 ghi thời gian cấp dấu cho JSON. Dấu PDF (ETSI.RFC3161) được cấp sau khi lập phiếu; đọc thời gian thực tế từ token PDF qua mã QR. Không dùng giờ JSON thay cho giờ PDF.':'Phiếu này chưa có dấu PDF trực tiếp; nếu có TSR đính kèm thì chỉ chứng thực JSON.');
 const common='Trích xuất manifest.json và timestamp.tsr từ tệp đính kèm. Đối chiếu SHA-256 tư liệu với manifest.json.';
 const verifyGuide=data.provider==='Open TSA'?common+' Đối chiếu CA với nguồn chính thức open-tsa.eu, rồi chạy: openssl ts -verify -data manifest.json -in timestamp.tsr -CAfile open-ca-root.pem -untrusted open-ca-chain.pem.':data.provider==='FreeTSA'?common+' Tải CA và chứng thư tại freetsa.org/index_en.php, rồi chạy: openssl ts -verify -data manifest.json -in timestamp.tsr -CAfile cacert.pem -untrusted tsa.crt.': 'Chưa nhận TSR. Lưu hồ sơ JSON và đối chiếu SHA-256 của tư liệu; chưa có chữ ký thời gian để kiểm chứng.';
 block('Kiểm chứng độc lập',verifyGuide);
 block('Phạm vi chứng cứ','DXCD lập phiếu, TSA cấp dấu thời gian. Hai dấu đỏ là nhận diện và kết quả kiểm tra nội bộ DXCD, không phải mộc của TSA. Dấu hợp lệ chứng minh dữ liệu đã băm tồn tại tại thời điểm cấp, không tự xác lập quyền sở hữu, tác giả, ngày tạo hay giá trị công nhận pháp lý.');
 block('Thời điểm lập phiếu',data.reportDate+' (đồng hồ thiết bị)');
 const qr=DXCDQR.qr('https://dauxuacuadao.info.vn/dxcd/verify.html'),q=4,side=(qr.length+8)*q,footerHeight=Math.max(side+30,194);ensure(footerHeight);const top=y+8;
 ctx.strokeStyle='#b4a37b';ctx.beginPath();ctx.moveTo(M,top-20);ctx.lineTo(R,top-20);ctx.stroke();
 ctx.fillStyle='#fff';ctx.fillRect(M,top,side,side);ctx.fillStyle='#000';
 for(let i=0;i<qr.length;i++)for(let j=0;j<qr[i].length;j++)if(qr[i][j])ctx.fillRect(M+(j+4)*q,top+(i+4)*q,q,q);
 const tx=M+side+16;text('Đối chiếu PDF / evidence.json',tx,top+29,23,'#102c29',true);text('QR mở công cụ kiểm tra.',tx,top+60,21);text('Không chứa hồ sơ hay mã khóa.',tx,top+88,21);text('Open TSA: gửi mã băm và TSR để kiểm tra.',tx,top+116,19,'#52645a');text('Đơn vị lập phiếu: DXCD Protect',tx,top+149,21,'#24332f',true);
 const red='#a22d33';ctx.save();ctx.translate(R-86,top+85);ctx.strokeStyle=red;ctx.lineWidth=2.5;for(const rad of [78,72]){ctx.beginPath();ctx.arc(0,0,rad,0,Math.PI*2);ctx.stroke();}ctx.textAlign='center';text('ĐƠN VỊ LẬP PHIẾU',0,-30,12,red,true);text('DXCD',0,3,29,red,true);text('PROTECT',0,25,19,red,true);text('NHẬN DIỆN NỘI BỘ',0,45,11,red,true);ctx.restore();y=top+footerHeight;
 finish();return pages;
}
async function build(r,stamp=false){
 const m=DXCDTimestamp.manifest(r),manifestHash=await digest(utf(m)),stored=DXCDTimestamp.get(r),x=stored&&stored.manifest===m?stored:null;
 const attach=[{name:'manifest.json',bytes:utf(m)}];let verification='CHƯA CÓ DẤU THỜI GIAN ĐỘC LẬP',tsaTime='Chưa ghi nhận',provider='Chưa nhận phản hồi',responseHash=null,verifiedManifest=false,certificatePin=null;
 if(x){attach.push({name:'evidence.json',bytes:utf(JSON.stringify(x,null,2))});if(x.request&&!x.external)attach.push({name:'request.tsq',bytes:un64(x.request)});if(x.response){const b=un64(x.response);attach.push({name:'timestamp.tsr',bytes:b});responseHash=await digest(b);provider=x.provider==='Open TSA'?'Open TSA':'FreeTSA';tsaTime=DXCDTSAVerifier.formatTime(x.claimedTime)+' (giờ Việt Nam; chưa xác minh)';verification='Đã nhận TSR; chưa xác minh chữ ký.';try{const v=await DXCDTSAVerifier.verify(x);tsaTime=v.localTime+' (giờ Việt Nam)';verifiedManifest=true;certificatePin=v.certificatePin||null;verification='ĐÃ ĐỐI CHIẾU: '+v.verification;if(v.caPem){attach.push({name:'open-ca-root.pem',bytes:utf(v.caPem)},{name:'open-ca-chain.pem',bytes:utf(v.chainPem)});}}catch(e){verification='CHƯA XÁC MINH ĐƯỢC: '+String(e.message).slice(0,250);}
 try{const saved=DXCDTSAVerifier.certificateBackup();if(saved&&x.provider!=='Open TSA')attach.push({name:'tsa-certificate.crt',bytes:un64(saved)});}catch(_){}
 }}
 if(stamp&&!verifiedManifest)throw Error('Phải xác minh chữ ký hồ sơ trước khi lập PDF có dấu.');const rows=[];let detail='';if(r.batchManifest){const data=JSON.parse(m);detail='Lô '+data.records.length+' hồ sơ; danh sách đầy đủ trong manifest.json.';for(const item of data.records.slice(0,20))rows.push({label:item.imageId||item.documentId||'Hồ sơ',value:(item.title||'')+' | SHA-256: '+(item.fileSHA256||item.originalSHA256||'')+(item.protectedSHA256?' | PNG: '+item.protectedSHA256:'')});if(data.records.length>20)rows.push({label:'Danh sách tiếp theo',value:'Còn '+(data.records.length-20)+' hồ sơ trong tệp manifest.json đính kèm.'});}
 else if(r.kind==='document'){detail=(r.fileName||'')+' • '+(r.mime||'')+' • '+r.size+' byte; tệp không bị thay đổi.';rows.push({label:'SHA-256 tệp nguyên vẹn',value:r.originalHash});}
 else{detail=(r.w&&r.h?r.w+' × '+r.h+' px • ':'')+(r.algorithm||'DXCD-QIM-v1');rows.push({label:'SHA-256 ảnh gốc',value:r.originalHash},{label:'SHA-256 bản ảnh được bảo vệ',value:r.outputHash});if(r.fingerprint)rows.push({label:'dHash ảnh gốc',value:r.fingerprint});}
 const data={id:'DXCD-'+r.id,title:r.title,unit:r.unit,claimedDate:formatDate(r.date),detail,provider,tsaTime,verification,manifestHash,rows,responseHash,reportDate:formatDate(new Date()),pdfStamp:stamp,verifiedManifest,certificatePin,batch:!!r.batchManifest};
 const raw=pdf(pagesFor(data),attach,stamp);const bytes=stamp?DXCDPDFStamp.prepare(raw):raw;return new File([bytes],'DXCD-'+String(r.id).replace(/[^a-zA-Z0-9-]/g,'')+'-phieu-doi-chung.pdf',{type:'application/pdf'});
}
const issuing=new Set();const TEMPLATE_VERSION='1.29',currentKey=r=>'DXCD-'+r.id+'-v'+TEMPLATE_VERSION.replace(/\./g,'');
async function latest(r){return DXCDPDFStamp.store(currentKey(r));}
async function current(r){const n=await DXCDPDFStamp.store(currentKey(r));if(n?.final)return n;for(const suffix of ['-v28','-v23']){const old=await DXCDPDFStamp.store('DXCD-'+r.id+suffix);if(old?.final)return old;}return n;}
async function previous(r){for(const suffix of ['-v28','-v23','-v22','-v21','']){const old=await DXCDPDFStamp.store('DXCD-'+r.id+suffix);if(old?.final)return old;}return null;}
async function issue(r,notify=()=>{},newCopy=false){if(root.DXCDRecordArchived?.(r.id))throw Error('Hồ sơ đã ngưng sử dụng.');
const key=currentKey(r);
if(issuing.has(key))throw Error('Hồ sơ đang được cấp dấu.');
issuing.add(key);
try{
let saved=newCopy?await DXCDPDFStamp.store(key):await current(r);
if(saved?.final){await DXCDPDFStamp.verify(new Uint8Array(saved.final));return {kind:'skip',final:new Uint8Array(saved.final),draft:saved.draft?new Uint8Array(saved.draft):null};}
const existingProof=DXCDTimestamp.get(r);if(newCopy&&(await previous(r))?.final&&(!existingProof?.response||existingProof.manifest!==DXCDTimestamp.manifest(r)))throw Error('Thiếu dấu JSON ban đầu tương ứng. Giữ PDF cũ; không tự tạo dấu JSON khác.');
const v=await DXCDTimestamp.ensureVerified(r,notify),provider=v.provider;if(!['Open TSA','FreeTSA'].includes(provider))throw Error('Chưa xác định TSA');
let draft=saved?.draft&&saved.provider===provider?new Uint8Array(saved.draft):null;
if(!draft){notify('Đang lập phiếu PDF từ hồ sơ đã kiểm chứng…');draft=new Uint8Array(await (await build(r,true)).arrayBuffer());await DXCDPDFStamp.store(key,{draft,provider});}
const nonce=crypto.getRandomValues(new Uint8Array(16));nonce[0]=(nonce[0]&127)||1;
const query=DXCDTimestamp.query(await DXCDPDFStamp.hash(DXCDPDFStamp.split(draft).range),nonce);
notify('Bước 2/2: cấp dấu trực tiếp cho PDF');let tsr=await DXCDTimestamp.requestProvider(query,provider,msg=>notify('Bước 2/2 · '+msg));
const result=await DXCDPDFStamp.bind(draft,tsr,nonce,provider);
const verified=await DXCDPDFStamp.verify(result.bytes,provider);if(verified.provider!==provider)throw Error('Nhà cung cấp dấu PDF không khớp hồ sơ');
saved=await DXCDPDFStamp.store(key);if(saved?.final)return {kind:'skip',final:new Uint8Array(saved.final),draft:saved.draft?new Uint8Array(saved.draft):null};
await DXCDPDFStamp.store(key,{draft,final:result.bytes,tsr,provider});
document.dispatchEvent(new CustomEvent('dxcd-proof-updated',{detail:{id:r.id}}));
return {kind:'verified',draft,final:result.bytes,verification:result.verification+' · Dấu PDF: '+verified.localTime+' (giờ Việt Nam)'};
}finally{issuing.delete(key);}
}
function mount(el,r,onProof=()=>{}){
const box=document.createElement('div');box.className='certificate-actions';const p=document.createElement('p');p.className='muted';const key=currentKey(r);let draft=null,final=null,busy=false;
const button=(name,fn,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=name;if(primary)b.className='primary';b.onclick=fn;box.append(b);return b;};
const saveFile=async f=>{if(!f)return;try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return;}}catch(e){if(e.name==='AbortError')return;}DXCDTimestamp.file(f,f.name,f.type);};
const file=(bytes,name,type='application/pdf')=>new File([bytes],name,{type});
const reportName='DXCD-'+r.id+'-phieu-doi-chung';
function show(){save.hidden=!final;preview.hidden=!final;manual.hidden=true;}
function status(s){p.textContent=s;}
async function complete(tsr,nonce){if(root.DXCDRecordArchived?.(r.id))throw Error('Hồ sơ đã ngưng sử dụng.');if(issuing.has(key))throw Error('Hồ sơ đang được cấp dấu tự động.');issuing.add(key);try{const existing=await DXCDPDFStamp.store(key);if(existing?.final){final=new Uint8Array(existing.final);show();status('PDF đã có dấu; không ghi đè.');return;}if(!draft)throw Error('Chưa có PDF đang chờ dấu');const result=await DXCDPDFStamp.bind(draft,tsr,nonce);await DXCDTimestamp.ensureVerified(r,status);await DXCDPDFStamp.verify(result.bytes);await DXCDPDFStamp.store(key,{draft,final:result.bytes,tsr});final=result.bytes;status('Đã nhúng token TSA trực tiếp vào PDF. '+result.verification);show();document.dispatchEvent(new CustomEvent('dxcd-proof-updated',{detail:{id:r.id}}));}finally{issuing.delete(key);}}
const start=button('Tạo & cấp dấu TSA cho PDF',async()=>{if(busy)return;busy=true;start.disabled=true;try{const x=await issue(r,status);draft=x.draft;final=x.final;status(x.kind==='skip'?'PDF đã có dấu; không cấp lại.':'Đã nhúng token TSA trực tiếp vào PDF. '+x.verification);show();}catch(e){try{const x=await DXCDPDFStamp.store(key);if(x?.draft)draft=new Uint8Array(x.draft);if(x?.final)final=new Uint8Array(x.final);}catch(_){}status('Chưa cấp dấu trực tiếp: '+e.message+'. Có thể thử lại khi TSA sẵn sàng.');show();}finally{busy=false;start.disabled=false;onProof();}},true);
const remake=button('Cấp PDF mẫu v1.29 mới (giữ bản cũ)',async()=>{if(busy)return;if(!confirm('Tạo PDF mới và cấp dấu PDF tại thời điểm hiện tại? Dấu JSON và tất cả PDF cũ được giữ nguyên.'))return;busy=true;remake.disabled=true;try{const x=await issue(r,status,true);draft=x.draft;final=x.final;status(x.kind==='skip'?'PDF v1.29 đã có dấu; không cấp lại.':'Đã cấp PDF mẫu mới. '+x.verification);show();}catch(e){status('Chưa cấp PDF mẫu mới: '+e.message);}finally{busy=false;remake.disabled=false;onProof();}});
const save=button('Lưu / Chia sẻ PDF đã nhúng dấu',()=>saveFile(file(final,reportName+'-RFC3161.pdf')));
const preview=button('Xem PDF đã nhúng dấu',()=>{if(!final)return;const u=URL.createObjectURL(file(final,reportName+'-RFC3161.pdf')),a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';a.click();setTimeout(()=>URL.revokeObjectURL(u),120000);});
const manual=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Khi kết nối lỗi: cấp dấu tại FreeTSA';const hint=document.createElement('p');hint.textContent='Lưu tệp ByteRange .bin dưới đây, chọn tệp này tại FreeTSA Online Signature (KHÔNG chọn PDF), tải TimeStampResponse rồi nhập vào đây. PDF chờ được lưu cục bộ nếu thiết bị cho phép. Chỉ mã băm gửi tới FreeTSA.';
const make=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;return b;};
const link=document.createElement('a');link.href='https://freetsa.org/index_en_app.php';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Mở FreeTSA chính thức';const input=document.createElement('input');input.type='file';input.accept='.tsr,application/timestamp-reply,application/octet-stream';input.hidden=true;input.onchange=async()=>{if(busy)return;busy=true;try{if(input.files[0]){if(input.files[0].size>131072)throw Error('TSR quá lớn');await complete(new Uint8Array(await input.files[0].arrayBuffer()),null);}}catch(e){status(e.message);}finally{busy=false;input.value='';}};
const loadDraft=document.createElement('input');loadDraft.type='file';loadDraft.accept='.pdf,application/pdf';loadDraft.hidden=true;loadDraft.onchange=async()=>{try{if(!loadDraft.files[0])return;if(issuing.has(key)||(await DXCDPDFStamp.store(key))?.final)throw Error('Hồ sơ đã có dấu hoặc đang cấp dấu; không ghi đè.');const f=loadDraft.files[0];if(f.size>64*1048576)throw Error('PDF quá lớn');const b=new Uint8Array(await f.arrayBuffer());if(DXCDPDFStamp.split(b).contents.some(x=>x))throw Error('PDF đã chứa token.');const expected=new TextEncoder().encode(DXCDTimestamp.manifest(r));let found=false;outer:for(let i=0;i<=b.length-expected.length;i++){if(b[i]!==expected[0])continue;for(let j=0;j<expected.length;j++)if(b[i+j]!==expected[j])continue outer;found=true;break;}if(!found)throw Error('PDF không chứa hồ sơ hiện tại.');draft=b;final=null;await DXCDPDFStamp.store(key,{draft});show();status('Đã mở PDF chờ dấu.');}catch(e){status(e.message);}finally{loadDraft.value='';}};
manual.append(summary,hint,make('Lưu dữ liệu ByteRange .bin',()=>{if(draft)saveFile(file(DXCDPDFStamp.split(draft).range,key+'-byterange.bin','application/octet-stream'));}),make('Lưu PDF chờ dấu',()=>{if(draft)saveFile(file(draft,reportName+'-CHO-DAU.pdf'));}),link,make('Nhập phản hồi TSR của PDF',()=>input.click()),input);
box.append(manual);button('Xuất phiếu PDF chưa cấp dấu trực tiếp',async()=>{if(busy)return;busy=true;try{const f=await build(r,false);DXCDTimestamp.file(f,f.name,f.type);}catch(e){status(e.message);}finally{busy=false;}});
const history=document.createElement('details'),historyTitle=document.createElement('summary');historyTitle.textContent='PDF phiên bản trước (lịch sử)';history.append(historyTitle);history.hidden=true;box.append(history);
for(const [suffix,label] of [['-v28','v1.28'],['-v23','v1.23'],['-v22','v1.22'],['-v21','v1.21'],['','Trước v1.21']])DXCDPDFStamp.store('DXCD-'+r.id+suffix).then(old=>{if(!old?.final&&!old?.draft)return;history.hidden=false;const bt=make('Lưu PDF '+label,()=>saveFile(file(old.final||old.draft,reportName+'-LICH-SU-'+label.replace(/[^0-9.]/g,'')+(old.final?'':'-CHO-DAU')+'.pdf')));history.append(bt);if(!final&&!draft&&old.final)status('Có PDF mẫu cũ; chứng cứ cũ vẫn được giữ.');}).catch(()=>{});
box.append(p);el.append(box);show();current(r).then(x=>{if(!draft&&x?.draft){draft=new Uint8Array(x.draft);if(x.final){final=new Uint8Array(x.final);status('PDF đã lưu có token TSA; kiểm tra lại qua QR.');}else status('Có PDF đang chờ dấu; có thể thử lại hoặc nhập TSR.');show();}}).catch(()=>{});
}
root.DXCDCertificate={mount,build,pdf,issue,current,previous,latest,templateVersion:TEMPLATE_VERSION,isIssuing:()=>issuing.size>0};
})(typeof window==='undefined'?globalThis:window);