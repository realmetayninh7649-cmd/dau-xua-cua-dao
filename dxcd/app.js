(()=>{'use strict';const $=id=>document.getElementById(id),STORE='dxcd-protect-registry-v1', OWNER="TIỆM PHỤC CHẾ ẢNH - CAO DAI LA MÉMOIRE";
let mode='encode',file=null,inputURL=null,output=null,outputURL=null,busy=false,generation=0;
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(await crypto.subtle.digest('SHA-256',b));
async function seed(k){return new DataView(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('DXCD-v1:'+k))).getUint32(0);}
function read(){const raw=localStorage.getItem(STORE);if(!raw)return [];const a=JSON.parse(raw);if(!Array.isArray(a))throw Error('Sổ nhận diện bị lỗi.');return a;}
function save(a){localStorage.setItem(STORE,JSON.stringify(a));}
function status(s,err=false){const e=$('status');e.hidden=!s;e.textContent=s;e.classList.toggle('error',err);}
function clearOutput(){closeViewer(false);if(outputURL)URL.revokeObjectURL(outputURL);outputURL=null;output=null;$('export-row').hidden=true;$('timestamp-new').replaceChildren();$('save-status').hidden=true;$('compare').hidden=true;if(inputURL)$('preview').src=inputURL;}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function decode(f){if(!f||!/^image\/(jpeg|png|webp)$/.test(f.type))throw Error('Chọn JPG, PNG hoặc WebP (không hỗ trợ HEIC trực tiếp).');const url=URL.createObjectURL(f);try{const i=new Image();i.src=url;await i.decode();const w=i.naturalWidth,h=i.naturalHeight;if(w<256||h<256)throw Error('Ảnh '+w+' × '+h+' px; cần ít nhất 256 × 256 px.');if(w*h>64000000||w>12000||h>12000)throw Error('Ảnh '+w+' × '+h+' px vượt giới hạn thử nghiệm 64 MP hoặc 12.000 px/cạnh. Không tự thu nhỏ ảnh.');return {image:i,w,h};}finally{URL.revokeObjectURL(url);}}
async function processBands(image,w,h,k,id){
 const enc=DXCDWatermark.createAdaptiveProcessor(w,h,k,id),legacy=id===null?DXCDWatermark.createBandProcessor(w,h,k,null):null;
 const c=document.createElement('canvas');c.width=w;const ctx=c.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});if(!ctx)throw Error('Không đủ bộ nhớ xử lý.');
 let png=null;
 const yieldUI=()=>new Promise(r=>setTimeout(r,0));
 async function pass(label,fn,offset,scale){for(let ty=0;ty<32;ty++){const y0=Math.floor(ty*h/32),bh=Math.floor((ty+1)*h/32)-y0;c.height=bh;ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,y0,w,bh,0,0,w,bh);const data=ctx.getImageData(0,0,w,bh).data;await fn(data,ty);status(label+' '+w+' × '+h+' px… '+Math.round(offset+(ty+1)*scale/32)+'%');await yieldUI();}}
 try{
 await pass(id===null?'Đang kiểm tra dấu':'Đang phân tích vùng chi tiết',(data,ty)=>{enc.scan(data,ty);if(legacy)legacy.band(data,ty);},0,id===null?100:40);
 if(id===null)return {result:enc.result(),legacy:legacy.result(),blob:null};
 enc.prepare();png=DXCDPng.create(w,h);
 await pass('Đang nhúng dấu nhẹ',(data,ty)=>{enc.embed(data,ty);return png.write(data);},40,55);
 const quality=enc.result(true);
 if(!quality.adequate||quality.code!==id||(quality.psnr!==null&&quality.psnr<48))throw Error('Không đạt kiểm tra chất lượng hoặc dấu không đọc lại được. Không xuất ảnh.');
 const blob=await png.finish();
 status('Đang kiểm tra bản PNG thực tế…');
 const outURL=URL.createObjectURL(blob);
 try{const outImage=new Image();outImage.src=outURL;await outImage.decode();if(outImage.naturalWidth!==w||outImage.naturalHeight!==h)throw Error('Kích thước PNG không khớp.');
 const check=DXCDWatermark.createAdaptiveProcessor(w,h,k,null);
 for(let ty=0;ty<32;ty++){const y0=Math.floor(ty*h/32),bh=Math.floor((ty+1)*h/32)-y0;c.height=bh;ctx.imageSmoothingEnabled=false;ctx.drawImage(outImage,0,y0,w,bh,0,0,w,bh);check.scan(ctx.getImageData(0,0,w,bh).data,ty);await yieldUI();}
 const result=check.result();if(!result.adequate||result.code!==id||result.transparent)throw Error('Bản PNG thực tế không đọc lại được dấu. Không xuất ảnh.');
 }finally{URL.revokeObjectURL(outURL);}
 return {result:quality,blob};
 }catch(e){if(png)await png.abort();throw e;}finally{c.width=c.height=1;}
}
function fingerprint(c){const s=document.createElement('canvas');s.width=9;s.height=8;const t=s.getContext('2d');t.drawImage(c,0,0,9,8);const d=t.getImageData(0,0,9,8).data,L=i=>.299*d[i]+.587*d[i+1]+.114*d[i+2];let b='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(y*9+x)*4;b+=L(i)>L(i+4)?'1':'0';}return b;}
function dist(a,b){return typeof b==='string'&&a.length===64&&b.length===64?Array.from(a,(v,i)=>v!==b[i]?1:0).reduce((x,y)=>x+y,0):64;}
function valid(r){return r&&/^[0-9a-f]{16}$/.test(r.id)&&/^[0-9a-f]{64}$/.test(r.originalHash)&&/^[0-9a-f]{64}$/.test(r.outputHash)&&/^[01]{64}$/.test(r.fingerprint)&&typeof r.title==='string'&&r.title.length<=200&&typeof r.date==='string'&&!isNaN(Date.parse(r.date))&&(r.unit===undefined||(typeof r.unit==='string'&&r.unit.length<=200));}
function tab(t){if(busy)return;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===t)));$('work').hidden=!['encode','verify'].includes(t);$('registry').hidden=t!=='registry';$('settings').hidden=t!=='settings';if(t==='registry')render();if(['encode','verify'].includes(t)&&mode!==t){mode=t;clearOutput();status('');$('mode-title').textContent=t==='encode'?'Đánh dấu ảnh':'Kiểm tra ảnh';$('mode-desc').textContent=t==='encode'?'Tạo bản sao có dấu nhận diện, giữ nguyên tập tin gốc.':'Đối chiếu dấu, mã SHA-256 và ảnh tương tự trong sổ.';$('title-label').hidden=t==='verify';$('evidence').hidden=t!=='verify';$('run').textContent=t==='encode'?'Tạo ảnh có dấu':'Kiểm tra ảnh';$('generate-key').hidden=t==='verify';}window.scrollTo(0,0);}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$('file').onchange=()=>{if(busy)return;generation++;clearOutput();if(inputURL)URL.revokeObjectURL(inputURL);file=$('file').files[0]||null;inputURL=file?URL.createObjectURL(file):null;$('preview').hidden=!file;$('file-info').hidden=!file;if(file){$('preview').src=inputURL;$('file-info').textContent=file.name+' · '+(file.size/1048576).toFixed(2)+' MB';const selected=file;const probe=new Image();probe.onload=()=>{if(file===selected)$('file-info').textContent=selected.name+' · '+probe.naturalWidth+' × '+probe.naturalHeight+' px · '+(probe.naturalWidth*probe.naturalHeight/1000000).toFixed(1)+' MP · '+(selected.size/1048576).toFixed(2)+' MB';};probe.src=inputURL;}else $('preview').removeAttribute('src');status('');};
$('reveal').onclick=()=>{const p=$('key');p.type=p.type==='password'?'text':'password';$('reveal').textContent=p.type==='password'?'Hiện mã khóa':'Ẩn mã khóa';};
$('generate-key').onclick=()=>{if(busy)return;$('key').value=hex(crypto.getRandomValues(new Uint8Array(16)));$('key').type='text';$('reveal').textContent='Ẩn mã khóa';status('Đã tạo khóa. Hãy sao chép và lưu an toàn trước khi sử dụng.');};
$('before').onclick=()=>{if(inputURL)$('preview').src=inputURL;};$('after').onclick=()=>{if(outputURL)$('preview').src=outputURL;};
$('run').onclick=async()=>{if(busy)return;busy=true;$('run').disabled=true;$('file').disabled=true;clearOutput();try{if(!file)throw Error('Chưa chọn ảnh.');const key=$('key').value;if(key.length<12)throw Error('Nhập mã khóa ít nhất 12 ký tự.');const title=$('title').value.trim();status('Đang xử lý ảnh trên thiết bị…');await new Promise(r=>setTimeout(r,50));const k=await seed(key),{image,w,h}=await decode(file),hash=await sha(await file.arrayBuffer()),fp=fingerprint(image),rows=read();
if(mode==='encode'){const id=hex(crypto.getRandomValues(new Uint8Array(8)));const {blob,result:quality}=await processBands(image,w,h,k,id);if(!blob)throw Error('Không xuất được PNG.');const rec={id,title:title||file.name.slice(0,200),unit:OWNER,date:new Date().toISOString(),originalHash:hash,outputHash:await sha(await blob.arrayBuffer()),fingerprint:fp,w,h,algorithm:'DXCD-ADAPTIVE-v2',quality:{maxDelta:quality.maxDelta,psnr:quality.psnr,changedPixels:quality.changed}};save([...rows,rec]);output=new File([blob],'DXCD-'+id+'.png',{type:'image/png'});outputURL=URL.createObjectURL(output);$('preview').src=outputURL;$('compare').hidden=false;$('export-row').hidden=false;DXCDTimestamp.mount($('timestamp-new'),rec);status('Đã tạo và đọc lại dấu thành công.\nĐơn vị: '+OWNER+'\nMã: DXCD-'+id+'\n'+w+' × '+h+' px · '+(blob.size/1048576).toFixed(2)+' MB\nChế độ thẩm mỹ: tối đa 2 mức màu ở kênh xanh lam; vùng ít chi tiết được giữ nguyên.\nHãy so sánh ảnh rồi bấm Xem và lưu ảnh đã bảo vệ.');}
else{const {result:z,legacy:old}=await processBands(image,w,h,k,null),exact=rows.find(r=>r.outputHash===hash||r.originalHash===hash),hit=z.transparent?null:rows.find(r=>r.algorithm==='DXCD-ADAPTIVE-v2'&&z.adequate&&r.id===z.code)||rows.find(r=>r.algorithm!=='DXCD-ADAPTIVE-v2'&&!old.transparent&&r.id===old.code),similar=rows.map(r=>({r,d:dist(fp,r.fingerprint)})).filter(x=>x.d<=8).sort((a,b)=>a.d-b.d).slice(0,5);status((exact?'SHA-256 trùng chính xác ('+(exact.outputHash===hash?'bản có dấu':'bản gốc')+'): '+exact.title+'\nĐơn vị: '+(exact.unit||'Chưa ghi nhận (hồ sơ cũ)')+'\n':'')+(hit?'Mã dấu trùng sổ: DXCD-'+hit.id+' · '+hit.title+'\nĐơn vị: '+(hit.unit||'Chưa ghi nhận (hồ sơ cũ)')+'\nKhoảng cách vân tay: '+dist(fp,hit.fingerprint)+'/64':'Không tìm thấy mã dấu trùng sổ; không kết luận ảnh chưa đánh dấu.')+(similar.length?'\nẢnh tương tự (gợi ý):\n'+similar.map(x=>x.r.title+' · DXCD-'+x.r.id+' ('+x.d+'/64)').join('\n'):'')+'\nDấu vân tay đo được (dHash 64 bit): '+fp+'\nSHA-256 tệp đang kiểm tra: '+hash+'\nSổ hiện có '+rows.length+' hồ sơ.');}
}catch(e){status('Không hoàn tất: '+e.message,true);}finally{busy=false;$('run').disabled=false;$('file').disabled=false;}};
function saveStatus(message,error=false){const el=$('save-status');el.hidden=!message;el.textContent=message;el.classList.toggle('error',error);}
function closeViewer(restore=true){const viewer=$('photo-viewer');if(!viewer||viewer.hidden)return;viewer.hidden=true;$('viewer-image').removeAttribute('src');document.body.classList.remove('viewing-photo');document.querySelector('header').inert=false;document.querySelector('main').inert=false;document.querySelector('nav').inert=false;if(restore)$('show-output').focus();}
function openViewer(){if(!outputURL||!output)return;const viewer=$('photo-viewer');$('viewer-info').textContent=output.name+' · '+(output.size/1048576).toFixed(1)+' MB';$('viewer-image').src=outputURL;viewer.hidden=false;viewer.scrollTop=0;document.body.classList.add('viewing-photo');document.querySelector('header').inert=true;document.querySelector('main').inert=true;document.querySelector('nav').inert=true;$('viewer-close').focus();}
$('show-output').onclick=openViewer;
$('viewer-close').onclick=()=>closeViewer();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('photo-viewer').hidden)closeViewer();});
$('download').onclick=()=>{if(output&&confirm('Tải tệp PNG có thể mở trình xem tệp của iPhone. Bạn có muốn tiếp tục?'))download(output,output.name);};
$('share').onclick=async()=>{if(!output)return;if(!confirm('Chia sẻ tệp có thể mở giao diện hệ thống iPhone. Tiếp tục?'))return;const payload={files:[output]};try{
 if(typeof navigator.share!=='function'||(typeof navigator.canShare==='function'&&!navigator.canShare(payload))){saveStatus('iPhone chưa cho chia sẻ trực tiếp tệp PNG này (có thể do dung lượng hoặc trình duyệt). Bấm Xem và lưu ảnh đã bảo vệ rồi chạm giữ ảnh để chọn Lưu hình ảnh nếu có. Nếu cần giữ đúng tệp PNG và SHA-256, dùng tùy chọn lưu tệp. Không tự chuyển ứng dụng.',true);return;}
 await navigator.share(payload);saveStatus('Đã chuyển tệp cho bảng chia sẻ. Việc lưu ảnh tùy lựa chọn của bạn trên iPhone.');
 }catch(e){if(e.name==='AbortError'){saveStatus('Đã đóng bảng chia sẻ. Ảnh vẫn ở đây.');return;}saveStatus('Không thể chia sẻ tệp này trực tiếp. Bấm Xem và lưu ảnh đã bảo vệ và chạm giữ ảnh nếu iPhone hỗ trợ, hoặc chọn tải tệp thủ công. Không tự chuyển ứng dụng.',true);}};

function mountBatch(){
 const el=$('batch-evidence');el.replaceChildren();const h=document.createElement('h3');h.textContent='Chứng thực theo lô & sao lưu';const p=document.createElement('p');p.className='muted';p.textContent='Gộp hồ sơ thành một chứng cứ thời gian; không xin dấu từng ảnh. Ảnh thêm sau không thuộc lô cũ.';const list=document.createElement('div'),state=document.createElement('p');state.className='muted';const a=document.createElement('button');a.type='button';a.className='primary';a.textContent='Tạo lô cho tất cả hồ sơ hiện có';
 const store='dxcd-batches-v1';const get=()=>JSON.parse(localStorage.getItem(store)||'[]');
 function show(openId){list.replaceChildren();for(const batch of get().slice().reverse()){const d=document.createElement('details'),s=document.createElement('summary'),panel=document.createElement('div');s.textContent=batch.title+' · '+batch.id;d.append(s,panel);d.addEventListener('toggle',()=>{if(d.open&&!panel.childNodes.length)DXCDTimestamp.mount(panel,batch);});list.append(d);if(batch.id===openId)d.open=true;}}
 a.onclick=async()=>{a.disabled=true;try{const rows=read().slice().sort((x,y)=>x.id.localeCompare(y.id));if(!rows.length)throw Error('Chưa có hồ sơ.');const text=JSON.stringify({format:'DXCD-batch-evidence-v1',records:rows.map(r=>JSON.parse(DXCDTimestamp.manifest(r)))},null,2)+'\n',id='batch-'+(await sha(new TextEncoder().encode(text))).slice(0,32);const batches=get();if(!batches.some(x=>x.id===id)){batches.push({id,title:'Lô '+rows.length+' ảnh',batchManifest:text});localStorage.setItem(store,JSON.stringify(batches));}show(id);state.textContent='Đã tạo lô '+rows.length+' ảnh. Xin dấu một lần cho lô này.';}catch(e){state.textContent=e.message;}finally{a.disabled=false;}};
 const backup=document.createElement('button');backup.type='button';backup.textContent='Sao lưu toàn bộ hồ sơ & chứng cứ';backup.onclick=async()=>{try{const data=JSON.stringify({format:'DXCD-full-backup-v1',records:read(),batches:get(),timestamps:DXCDTimestamp.getAll(),tsaCertificate:DXCDTSAVerifier.certificateBackup()},null,2),f=new File([data],'DXCD-full-backup.json',{type:'application/json'});if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return;}catch(e){if(e.name==='AbortError')return;}}DXCDTimestamp.file(data,f.name,'application/json');}catch(e){state.textContent=e.message;}};
 el.append(h,p,a,backup,state,list);show();
}
function render(){const list=$('records');list.replaceChildren();try{const a=read(),q=$('search').value.toLowerCase().trim();if(!$('batch-evidence').childNodes.length)mountBatch();$('count').textContent=a.length+' hồ sơ lưu cục bộ';const f=a.filter(r=>r.title.toLowerCase().includes(q)||('dxcd-'+r.id).includes(q)||(r.unit||'').toLowerCase().includes(q)).slice().reverse();if(!f.length){list.textContent='Chưa có hồ sơ phù hợp.';return;}for(const r of f){const div=document.createElement('div');div.className='record';const b=document.createElement('b');b.textContent=r.title;const p=document.createElement('small');p.textContent='DXCD-'+r.id+' · '+new Date(r.date).toLocaleString('vi-VN');const detail=document.createElement('details'),s=document.createElement('summary'),code=document.createElement('code');s.textContent='Mã SHA-256';code.textContent='Gốc: '+r.originalHash+' | Bản có dấu: '+r.outputHash;detail.append(s,code);const unit=document.createElement('p');unit.className='muted';unit.textContent='Đơn vị: '+(r.unit||'Chưa ghi nhận (hồ sơ cũ)');div.append(b,p,unit,detail);const ts=document.createElement('details'),summary=document.createElement('summary'),panel=document.createElement('div');summary.textContent='Dấu thời gian & gói chứng cứ';ts.append(summary,panel);div.append(ts);ts.addEventListener('toggle',()=>{if(ts.open&&!panel.childNodes.length)DXCDTimestamp.mount(panel,r);});list.append(div);}}catch(e){list.textContent=e.message;}}
$('search').oninput=render;$('export').onclick=()=>{try{download(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}),'DXCD-so-nhan-dien.json');}catch(e){$('registry-status').hidden=false;$('registry-status').textContent=e.message;}};
$('import-button').onclick=()=>$('import-file').click();$('import-file').onchange=async()=>{const s=$('registry-status');s.hidden=false;try{const f=$('import-file').files[0];if(!f)return;if(f.size>10000000)throw Error('Sổ quá lớn.');const a=JSON.parse(await f.text());if(!Array.isArray(a)||!a.every(valid))throw Error('Sổ không hợp lệ.');const m=new Map(read().map(r=>[r.id,r]));for(const r of a)if(!m.has(r.id))m.set(r.id,r);save([...m.values()]);s.textContent='Đã nhập sổ. '+m.size+' hồ sơ.';render();}catch(e){s.textContent=e.message;}finally{$('import-file').value='';}};
const APP_VERSION='1.11';
let refreshing=false;
let swRegistration=null;
function refreshStatus(message,error=false){const el=$('refresh-status');el.textContent=message;el.hidden=!message;el.classList.toggle('error',error);}
function bounded(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Kết nối hoặc kiểm tra cập nhật quá lâu.')),ms);})]).finally(()=>clearTimeout(timer));}
async function activateUpdate(reg){
 await bounded(reg.update(),10000);
 let worker=reg.waiting||reg.installing;
 if(!worker)return;
 if(worker.state==='installing'){await bounded(new Promise((resolve,reject)=>{const check=()=>{if(['installed','activating','activated'].includes(worker.state)){worker.removeEventListener('statechange',check);resolve();}else if(worker.state==='redundant'){worker.removeEventListener('statechange',check);reject(Error('Bản cập nhật chưa cài thành công.'));}};worker.addEventListener('statechange',check);check();}),15000);}
 worker=reg.waiting||worker;
 if(worker.state==='installed'){
  const activated=new Promise((resolve,reject)=>{const check=()=>{if(worker.state==='activated'){worker.removeEventListener('statechange',check);resolve();}else if(worker.state==='redundant'){worker.removeEventListener('statechange',check);reject(Error('Không kích hoạt được bản mới.'));}};worker.addEventListener('statechange',check);check();});
  worker.postMessage({type:'DXCD_ACTIVATE_UPDATE'});
  await bounded(activated,8000);
 }
}
$('refresh-app').onclick=async()=>{
 if(refreshing)return;
 if(busy){refreshStatus('Ảnh đang xử lý. Hãy hoàn tất trước khi làm mới.',true);return;}
 if((file||output||$('key').value||$('title').value)&&!confirm('Làm mới sẽ đóng ảnh đang mở và xóa mã khóa khỏi ô nhập, nhưng giữ nguyên sổ ảnh. Bạn đã lưu ảnh xuất và cất mã khóa chưa?'))return;
 refreshing=true;$('refresh-app').disabled=true;$('run').disabled=true;$('file').disabled=true;$('import-button').disabled=true;$('generate-key').disabled=true;$('refresh-label').textContent='Đang tải';
 try{
  refreshStatus('Đang kiểm tra phiên bản mới…');
  const url=new URL('./version.json',location.href);url.searchParams.set('_',String(Date.now()));
  const res=await bounded(fetch(url,{cache:'no-store'}),12000);
  if(!res.ok)throw Error('Không truy cập được máy chủ.');
  const latest=await res.json();
  if(typeof latest.version!=='string'||!/^\d+\.\d+(?:\.\d+)?$/.test(latest.version))throw Error('Không đọc được phiên bản máy chủ.');
  if('serviceWorker' in navigator){const reg=swRegistration||await navigator.serviceWorker.getRegistration('./');if(reg)await activateUpdate(reg);}
  refreshStatus(latest.version===APP_VERSION?'Đang tải lại phiên bản hiện tại…':'Đang tải phiên bản '+latest.version+'…');
  const target=new URL('./',location.href);target.searchParams.set('refresh',String(Date.now()));location.replace(target.href);
 }catch(e){refreshStatus('Chưa làm mới: '+e.message+' Sổ ảnh vẫn được giữ nguyên.',true);refreshing=false;$('refresh-app').disabled=false;$('run').disabled=false;$('file').disabled=false;$('import-button').disabled=false;$('generate-key').disabled=false;$('refresh-label').textContent='Làm mới';}
};
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{swRegistration=reg;return navigator.serviceWorker.ready;}).then(()=>$('offline').textContent='Bộ nhớ ngoại tuyến đã sẵn sàng trên thiết bị này.').catch(()=>$('offline').textContent='Chưa cài được bộ nhớ ngoại tuyến; cần kết nối mạng.');}else $('offline').textContent='Trình duyệt chưa hỗ trợ bộ nhớ ngoại tuyến.';
})();