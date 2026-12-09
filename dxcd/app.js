(()=>{'use strict';const $=id=>document.getElementById(id),STORE='dxcd-protect-registry-v1', OWNER="TIỆM PHỤC CHẾ ẢNH - CAO DAI LA MÉMOIRE";
let mode='encode',file=null,inputURL=null,output=null,outputURL=null,busy=false,generation=0,vaultPanel=null;
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(await crypto.subtle.digest('SHA-256',b));
async function seed(k){return new DataView(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('DXCD-v1:'+k))).getUint32(0);}
function read(){const raw=localStorage.getItem(STORE);if(!raw)return [];const a=JSON.parse(raw);if(!Array.isArray(a))throw Error('Sổ nhận diện bị lỗi.');return a;}
function save(a){localStorage.setItem(STORE,JSON.stringify(a));}
function isArchived(r){return r?.lifecycle?.state==='archived';}
function activeRecords(rows){return rows.filter(r=>!isArchived(r));}
function changeLifecycle(rows,id,archive,at){return rows.map(r=>{if(r.id!==id||isArchived(r)===archive)return r;const event={state:archive?'archived':'active',at,reason:archive?'Hồ sơ lỗi / ngưng sử dụng':'Khôi phục sử dụng'};return {...r,lifecycle:event,lifecycleHistory:[...(Array.isArray(r.lifecycleHistory)?r.lifecycleHistory:[]),event]};});}
window.DXCDRecordArchived=id=>isArchived(read().find(r=>r.id===id));
function setLifecycle(r,archive){if(busy||vaultPanel?.isBusy()||DXCDCertificate.isIssuing())return;const message=archive?'Ngưng sử dụng hồ sơ “'+r.title+'” (DXCD-'+r.id+')? Giữ nguyên ảnh, PDF, dấu thời gian và lịch sử.':'Khôi phục hồ sơ “'+r.title+'” (DXCD-'+r.id+') vào danh sách sử dụng?';if(!confirm(message))return;try{save(changeLifecycle(read(),r.id,archive,new Date().toISOString()));render();}catch(e){alert('Không lưu được trạng thái: '+e.message);}}

function status(s,err=false){const e=$('status');e.hidden=!s;e.textContent=s?batchPrefix+s:s;e.classList.toggle('error',err);}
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
 enc.prepare();const alphaCount=enc.result().transparent;png=DXCDPng.create(w,h,alphaCount>0);
 await pass('Đang nhúng dấu nhẹ',(data,ty)=>{enc.embed(data,ty);return png.write(data);},40,55);
 const quality=enc.result(true);
 if(!quality.adequate||quality.code!==id||(quality.psnr!==null&&quality.psnr<48))throw Error('Không đạt kiểm tra chất lượng hoặc dấu không đọc lại được. Không xuất ảnh.');
 const blob=await png.finish();
 status('Đang kiểm tra bản PNG thực tế…');
 const outURL=URL.createObjectURL(blob);
 try{const outImage=new Image();outImage.src=outURL;await outImage.decode();if(outImage.naturalWidth!==w||outImage.naturalHeight!==h)throw Error('Kích thước PNG không khớp.');
 const check=DXCDWatermark.createAdaptiveProcessor(w,h,k,null);
 for(let ty=0;ty<32;ty++){const y0=Math.floor(ty*h/32),bh=Math.floor((ty+1)*h/32)-y0;c.height=bh;ctx.imageSmoothingEnabled=false;ctx.drawImage(outImage,0,y0,w,bh,0,0,w,bh);check.scan(ctx.getImageData(0,0,w,bh).data,ty);await yieldUI();}
 const result=check.result();if(!result.adequate||result.code!==id||result.transparent!==alphaCount)throw Error('Bản PNG thực tế không đọc lại được dấu. Không xuất ảnh.');
 }finally{URL.revokeObjectURL(outURL);}
 return {result:quality,blob};
 }catch(e){if(png)await png.abort();throw e;}finally{c.width=c.height=1;}
}
function fingerprint(c){const s=document.createElement('canvas');s.width=9;s.height=8;const t=s.getContext('2d');t.drawImage(c,0,0,9,8);const d=t.getImageData(0,0,9,8).data,L=i=>.299*d[i]+.587*d[i+1]+.114*d[i+2];let b='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(y*9+x)*4;b+=L(i)>L(i+4)?'1':'0';}return b;}
function dist(a,b){return typeof b==='string'&&a.length===64&&b.length===64?Array.from(a,(v,i)=>v!==b[i]?1:0).reduce((x,y)=>x+y,0):64;}
function valid(r){if(r?.kind==='document')return /^[0-9a-f]{16}$/.test(r.id)&&/^[0-9a-f]{64}$/.test(r.originalHash)&&r.outputHash===r.originalHash&&typeof r.title==='string'&&r.title.length<=200&&typeof r.fileName==='string'&&r.fileName.length<=500&&typeof r.mime==='string'&&r.mime.length<=200&&Number.isSafeInteger(r.size)&&r.size>=0&&r.size<=134217728&&typeof r.date==='string'&&!isNaN(Date.parse(r.date))&&typeof r.unit==='string'&&r.unit.length<=200&&r.algorithm==='DXCD-FILE-SHA256-v1';return r&&/^[0-9a-f]{16}$/.test(r.id)&&/^[0-9a-f]{64}$/.test(r.originalHash)&&/^[0-9a-f]{64}$/.test(r.outputHash)&&/^[01]{64}$/.test(r.fingerprint)&&typeof r.title==='string'&&r.title.length<=200&&typeof r.date==='string'&&!isNaN(Date.parse(r.date))&&(r.unit===undefined||(typeof r.unit==='string'&&r.unit.length<=200));}
function tab(t){if(busy||vaultPanel?.isBusy())return;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===t)));$('work').hidden=!['encode','verify'].includes(t);$('registry').hidden=t!=='registry';$('settings').hidden=t!=='settings';if(t==='registry')render();if(['encode','verify'].includes(t))docMode(t);if(['encode','verify'].includes(t)&&mode!==t){mode=t;if(selectedImages.length>1){selectedImages=[];$('file').value='';} $('file').multiple=t==='encode';$('image-pick-title').textContent=t==='encode'?'＋ Chọn một hoặc nhiều ảnh':'＋ Chọn ảnh';updateImageSelection();status('');$('mode-title').textContent=t==='encode'?'Đánh dấu ảnh':'Kiểm tra ảnh';$('mode-desc').textContent=t==='encode'?'Tạo bản sao có dấu nhận diện, giữ nguyên tập tin gốc.':'Đối chiếu dấu, mã SHA-256 và ảnh tương tự trong sổ.';$('title-label').hidden=t==='verify';$('evidence').hidden=t!=='verify';$('run').textContent=t==='encode'?'Tạo ảnh có dấu':'Kiểm tra ảnh';$('generate-key').hidden=t==='verify';}window.scrollTo(0,0);}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));

let selectedImages=[],batchStop=false,batchPrefix='';
function updateImageSelection(){
 generation++;clearOutput();$('image-batch-results').replaceChildren();$('image-batch-results').hidden=true;
 if(inputURL)URL.revokeObjectURL(inputURL);inputURL=null;file=selectedImages[0]||null;
 $('preview').hidden=!file||selectedImages.length>1;$('file-info').hidden=!file;
 $('image-selection-list').replaceChildren();$('image-selection-list').hidden=selectedImages.length<2;
 if(selectedImages.length>1){
  $('file-info').textContent=selectedImages.length+' ảnh · '+(selectedImages.reduce((n,f)=>n+f.size,0)/1048576).toFixed(2)+' MB';
  selectedImages.forEach(f=>{const li=document.createElement('li');li.textContent=f.name;$('image-selection-list').append(li);});
  $('preview').removeAttribute('src');
 }else if(file){
  inputURL=URL.createObjectURL(file);$('preview').src=inputURL;
  $('file-info').textContent=file.name+' · '+(file.size/1048576).toFixed(2)+' MB';
  const selected=file,probe=new Image();probe.onload=()=>{if(file===selected&&selectedImages.length===1)$('file-info').textContent=selected.name+' · '+probe.naturalWidth+' × '+probe.naturalHeight+' px · '+(probe.naturalWidth*probe.naturalHeight/1000000).toFixed(1)+' MP · '+(selected.size/1048576).toFixed(2)+' MB';};probe.src=inputURL;
 }else $('preview').removeAttribute('src');
 $('run').textContent=mode==='verify'?'Kiểm tra ảnh':selectedImages.length>1?'Đánh dấu '+selectedImages.length+' ảnh':'Tạo ảnh có dấu';
 status('');
}
function batchTitle(title,f,i,n){if(!title)return f.name.slice(0,200);const suffix=' – Trang '+String(i+1).padStart(String(n).length, '0');return title.slice(0,200-suffix.length)+suffix;}
async function createEvidenceBatch(rows,title){
 const sorted=activeRecords(rows).slice().sort((a,b)=>a.id.localeCompare(b.id));
 if(!sorted.length)throw Error('Chưa có hồ sơ.');
 const manifest=JSON.stringify({format:'DXCD-batch-evidence-v1',records:sorted.map(r=>JSON.parse(DXCDTimestamp.manifest(r)))},null,2)+'\n';
 const id='batch-'+(await sha(new TextEncoder().encode(manifest))).slice(0,32),store='dxcd-batches-v1',batches=JSON.parse(localStorage.getItem(store)||'[]');
 let batch=batches.find(x=>x.id===id);
 if(!batch){batch={id,title:(title||'Lô '+sorted.length+' hồ sơ').slice(0,200),batchManifest:manifest};batches.push(batch);localStorage.setItem(store,JSON.stringify(batches));}
 return batch;
}
$('image-batch-stop').onclick=()=>{batchStop=true;$('image-batch-stop').disabled=true;};
async function runImageBatch(k,title){
 const fs=selectedImages.slice(),host=$('image-batch-results'),progress=$('image-batch-progress'),stop=$('image-batch-stop'),records=[];
 let processed=0,failed=0,storageFailure=false;batchStop=false;host.replaceChildren();host.hidden=false;host.inert=true;
 progress.hidden=false;progress.max=fs.length;progress.value=0;stop.hidden=false;stop.disabled=false;
 $('key').disabled=$('title').disabled=$('generate-key').disabled=$('reveal').disabled=true;
 try{
 for(let i=0;i<fs.length&&!batchStop;i++){
  const f=fs[i];batchPrefix='Ảnh '+(i+1)+'/'+fs.length+' · ';status('Đang mở '+f.name+'…');
  const line=document.createElement('div');line.className='notice';host.append(line);
  let rec=null,protectedFile=null;
  try{
   const {image,w,h}=await decode(f),hash=await sha(await f.arrayBuffer()),fp=fingerprint(image);
   const id=hex(crypto.getRandomValues(new Uint8Array(8))),{blob,result:quality}=await processBands(image,w,h,k,id);
   if(!blob)throw Error('Không xuất được PNG.');
   rec={id,title:batchTitle(title,f,i,fs.length),unit:OWNER,date:new Date().toISOString(),originalHash:hash,outputHash:await sha(await blob.arrayBuffer()),fingerprint:fp,w,h,algorithm:'DXCD-ADAPTIVE-v2',quality:{maxDelta:quality.maxDelta,psnr:quality.psnr,changedPixels:quality.changed}};
   protectedFile=new File([blob],DXCDVault.name(rec),{type:'image/png'});
   try{save([...read(),rec]);await DXCDVault.put(rec,protectedFile,rec.outputHash);}
   catch(e){
    storageFailure=true;
    const msg=document.createElement('p');msg.textContent='CHƯA LƯU HOÀN TẤT: '+rec.title+' · DXCD-'+rec.id+' · '+e.message+'. Lưu PNG và hồ sơ JSON ra Tệp trước khi rời màn hình.';line.append(msg);
    const recoveryFile=protectedFile,recoveryRecord=rec;
    const b=document.createElement('button');b.type='button';b.textContent='Lưu PNG thành phẩm';b.onclick=()=>download(recoveryFile,recoveryFile.name);line.append(b);
    const j=document.createElement('button');j.type='button';j.textContent='Lưu hồ sơ JSON';j.onclick=()=>download(new Blob([JSON.stringify([recoveryRecord],null,2)],{type:'application/json'}),'DXCD-'+recoveryRecord.id+'.json');line.append(j);
    throw Error('Dừng để bảo toàn thành phẩm; kiểm tra dung lượng kho.');
   }
   records.push(rec);
   const d=document.createElement('details'),s=document.createElement('summary'),v=document.createElement('div'),ts=document.createElement('div');
   s.textContent='Đã lưu · '+rec.title+' · '+w+' × '+h+' px · DXCD-'+id;d.append(s,v,ts);line.append(d);
   const savedRecord=rec;let mounted=false;
   d.addEventListener('toggle',()=>{if(d.open&&!mounted){mounted=true;DXCDVault.row(v,savedRecord);DXCDTimestamp.mount(ts,savedRecord);}});
  }catch(e){failed++;const p=document.createElement('p');p.textContent='Chưa hoàn tất: '+f.name+' — '+e.message;line.append(p);}
  processed++;progress.value=processed;
  if(storageFailure)break;
  await new Promise(r=>setTimeout(r,0));
 }
 }finally{
  batchPrefix='';stop.hidden=true;progress.hidden=true;host.inert=false;
  $('key').disabled=$('title').disabled=$('generate-key').disabled=$('reveal').disabled=false;
  if(vaultPanel)vaultPanel.update();
 }
 if(records.length){
  const b=document.createElement('button'),p=document.createElement('div');b.type='button';b.className='primary';b.textContent='Chứng thực chung '+records.length+' ảnh đã lưu (TSA)';host.prepend(b,p);
  b.onclick=async()=>{if(busy)return;b.disabled=true;try{
   const ids=new Set(records.map(r=>r.id)),current=activeRecords(read()).filter(r=>ids.has(r.id));if(current.length!==records.length)throw Error('Có hồ sơ đã ngưng sử dụng hoặc không còn trong sổ.');
   const batch=await createEvidenceBatch(current,title?'Lô ảnh – '+title:'Lô '+current.length+' ảnh');
   p.replaceChildren();DXCDTimestamp.mount(p,batch);
   if($('batch-evidence').childNodes.length)mountBatch();
  }catch(e){p.textContent=e.message;b.disabled=false;}};
 }
 status('Đã lưu '+records.length+'/'+fs.length+' ảnh · '+failed+' chưa hoàn tất · '+(fs.length-processed)+' chưa xử lý.\nMỗi ảnh có mã riêng. Không tự cấp dấu TSA; chọn cấp riêng từng ảnh hoặc chứng thực chung lô này.'+(storageFailure?'\nĐã dừng do lỗi lưu kho. Hãy lưu tệp khôi phục trước khi chọn lại.':''),failed>0);
 if(!storageFailure){selectedImages=[];$('file').value='';file=null;$('file-info').hidden=true;$('image-selection-list').hidden=true;$('image-selection-list').replaceChildren();$('run').textContent='Tạo ảnh có dấu';}
}

$('file').onchange=()=>{if(busy)return;const fs=[...$('file').files];if(fs.length>50){$('file').value='';selectedImages=[];updateImageSelection();status('Chọn tối đa 50 ảnh/lần.',true);return;}selectedImages=mode==='verify'?fs.slice(0,1):fs;updateImageSelection();};

$('reveal').onclick=()=>{const p=$('key');p.type=p.type==='password'?'text':'password';$('reveal').textContent=p.type==='password'?'Hiện mã khóa':'Ẩn mã khóa';};
$('generate-key').onclick=()=>{if(busy)return;$('key').value=hex(crypto.getRandomValues(new Uint8Array(16)));$('key').type='text';$('reveal').textContent='Ẩn mã khóa';status('Đã tạo khóa. Hãy sao chép và lưu an toàn trước khi sử dụng.');};
$('before').onclick=()=>{if(inputURL)$('preview').src=inputURL;};$('after').onclick=()=>{if(outputURL)$('preview').src=outputURL;};
$('run').onclick=async()=>{if(busy||vaultPanel?.isBusy()||DXCDCertificate.isIssuing())return;busy=true;$('run').disabled=true;$('file').disabled=true;clearOutput();try{if(!file)throw Error('Chưa chọn ảnh.');const key=$('key').value;if(key.length<12)throw Error('Nhập mã khóa ít nhất 12 ký tự.');const title=$('title').value.trim();status('Đang xử lý ảnh trên thiết bị…');await new Promise(r=>setTimeout(r,50));const k=await seed(key);if(mode==='encode'&&selectedImages.length>1){await runImageBatch(k,title);return;}const {image,w,h}=await decode(file),hash=await sha(await file.arrayBuffer()),fp=fingerprint(image),rows=read();
if(mode==='encode'){const id=hex(crypto.getRandomValues(new Uint8Array(8)));const {blob,result:quality}=await processBands(image,w,h,k,id);if(!blob)throw Error('Không xuất được PNG.');const rec={id,title:title||file.name.slice(0,200),unit:OWNER,date:new Date().toISOString(),originalHash:hash,outputHash:await sha(await blob.arrayBuffer()),fingerprint:fp,w,h,algorithm:'DXCD-ADAPTIVE-v2',quality:{maxDelta:quality.maxDelta,psnr:quality.psnr,changedPixels:quality.changed}};save([...rows,rec]);output=new File([blob],DXCDVault.name(rec),{type:'image/png'});let vaultMessage='';try{await DXCDVault.put(rec,output,rec.outputHash);vaultMessage='Đã tự lưu PNG nguyên vẹn trong Kho ảnh.';}catch(e){vaultMessage='CHƯA lưu được vào Kho ảnh: '+e.message+'. Hãy lưu PNG ra Tệp trước khi rời màn hình.';}if(vaultPanel) vaultPanel.update();outputURL=URL.createObjectURL(output);$('preview').src=outputURL;$('compare').hidden=false;$('export-row').hidden=false;DXCDTimestamp.mount($('timestamp-new'),rec);status('Đã tạo và đọc lại dấu thành công.\nĐơn vị: '+OWNER+'\nMã: DXCD-'+id+'\n'+w+' × '+h+' px · '+(blob.size/1048576).toFixed(2)+' MB\nChế độ thẩm mỹ: tối đa 2 mức màu ở kênh xanh lam; vùng ít chi tiết và điểm ảnh không hoàn toàn đục được giữ nguyên khi nhúng dấu.\n'+vaultMessage+'\nHãy so sánh ảnh; sao lưu PNG ra Tệp để giữ lâu dài.');}
else{const {result:z,legacy:old}=await processBands(image,w,h,k,null),exact=rows.find(r=>r.kind!=='document'&&(r.outputHash===hash||r.originalHash===hash)),hit=rows.find(r=>r.algorithm==='DXCD-ADAPTIVE-v2'&&z.adequate&&r.id===z.code)||rows.find(r=>r.kind!=='document'&&r.algorithm!=='DXCD-ADAPTIVE-v2'&&!old.transparent&&r.id===old.code),similar=rows.filter(r=>r.kind!=='document').map(r=>({r,d:dist(fp,r.fingerprint)})).filter(x=>x.d<=8).sort((a,b)=>a.d-b.d).slice(0,5);status((exact?'SHA-256 trùng chính xác ('+(exact.outputHash===hash?'bản có dấu':'bản gốc')+'): '+exact.title+(isArchived(exact)?' [NGƯNG SỬ DỤNG]':'')+'\nĐơn vị: '+(exact.unit||'Chưa ghi nhận (hồ sơ cũ)')+'\n':'')+(hit?'Mã dấu trùng sổ: DXCD-'+hit.id+' · '+hit.title+(isArchived(hit)?' [NGƯNG SỬ DỤNG]':'')+'\nĐơn vị: '+(hit.unit||'Chưa ghi nhận (hồ sơ cũ)')+'\nKhoảng cách vân tay: '+dist(fp,hit.fingerprint)+'/64':'Không tìm thấy mã dấu trùng sổ; không kết luận ảnh chưa đánh dấu.')+(similar.length?'\nẢnh tương tự (gợi ý):\n'+similar.map(x=>x.r.title+' · DXCD-'+x.r.id+' ('+x.d+'/64)').join('\n'):'')+'\nDấu vân tay đo được (dHash 64 bit): '+fp+'\nSHA-256 tệp đang kiểm tra: '+hash+'\nSổ hiện có '+rows.length+' hồ sơ.');}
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


let docType=false,docBusy=false;
function docMode(t){$('doc-mode-title').textContent=t==='verify'?'Kiểm tra tài liệu':'Đăng ký tài liệu';$('doc-run').textContent=t==='verify'?'Đối chiếu SHA-256':'Tạo hồ sơ tài liệu';$('doc-title-label').hidden=$('doc-unit-label').hidden=t==='verify';$('doc-ts').replaceChildren();$('doc-status').hidden=true;}
function selectType(isDoc){if(busy||docBusy)return;docType=isDoc;$('image-work').hidden=isDoc;$('document-work').hidden=!isDoc;$('type-image').setAttribute('aria-pressed',String(!isDoc));$('type-document').setAttribute('aria-pressed',String(isDoc));docMode(mode);}
$('type-image').onclick=()=>selectType(false);$('type-document').onclick=()=>selectType(true);
$('doc-file').onchange=()=>{$('doc-ts').replaceChildren();$('doc-status').hidden=true;const fs=[...$('doc-file').files];$('doc-info').textContent=fs.length?fs.length+' tệp · '+(fs.reduce((n,f)=>n+f.size,0)/1048576).toFixed(2)+' MiB':'';};
$('doc-run').onclick=async()=>{if(docBusy||busy)return;const fs=[...$('doc-file').files],target=mode,unit=$('doc-unit').value.trim(),title=$('doc-title').value.trim(),state=$('doc-status');const say=(s,error=false)=>{state.textContent=s;state.hidden=false;state.classList.toggle('error',error);};
if(!fs.length||fs.length>50){say('Chọn từ 1 đến 50 tệp.',true);return;}if(fs.some(f=>f.size>134217728)){say('Có tệp vượt 128 MiB. Không xử lý hoặc sửa tệp.',true);return;}docBusy=true;busy=true;$('doc-run').disabled=$('doc-file').disabled=true;$('doc-ts').replaceChildren();
try{const results=[],matched=[];for(let i=0;i<fs.length;i++){const f=fs[i];say('Đang tính SHA-256 '+(i+1)+'/'+fs.length+'…');const hash=await sha(await f.arrayBuffer());const rows=read(),hits=rows.filter(r=>r.originalHash===hash||r.outputHash===hash);
if(target==='verify'){results.push(f.name+'\nSHA-256: '+hash+'\n'+(hits.length?'TRÙNG TỆP: '+hits.map(r=>r.title+' (DXCD-'+r.id+')'+(isArchived(r)?' [NGƯNG SỬ DỤNG]':'')).join('; '):'Chưa tìm thấy mã băm trong sổ. Không kết luận về quyền sở hữu.'));matched.push(...hits);}
else{let rec=hits.find(r=>r.kind==='document'&&!isArchived(r));if(!rec){rec={kind:'document',id:hex(crypto.getRandomValues(new Uint8Array(8))),title:(fs.length===1&&title?title:f.name).slice(0,200),unit,date:new Date().toISOString(),originalHash:hash,outputHash:hash,fileName:f.name.slice(0,500),mime:(f.type||'application/octet-stream').slice(0,200),size:f.size,algorithm:'DXCD-FILE-SHA256-v1'};save([...rows,rec]);}results.push(f.name+' · DXCD-'+rec.id+'\nSHA-256: '+hash);matched.push(rec);}await new Promise(r=>setTimeout(r,0));}
say((target==='verify'?'Đã đối chiếu.':'Đã lưu hồ sơ; tài liệu nguyên vẹn.')+'\n'+results.join('\n\n'));if(fs.length===1&&matched.length===1)DXCDTimestamp.mount($('doc-ts'),matched[0]);else if(target==='encode'){const p=document.createElement('p');p.textContent='Mở Sổ hồ sơ → Chứng thực theo lô để xin dấu thời gian chung.';$('doc-ts').append(p);}
}catch(e){say('Chưa hoàn tất: '+e.message+' Các hồ sơ đã lưu trước lỗi vẫn được giữ.',true);}finally{busy=docBusy=false;$('doc-run').disabled=$('doc-file').disabled=false;}};
function mountBatch(){
 const el=$('batch-evidence');el.replaceChildren();const h=document.createElement('h3');h.textContent='Chứng thực theo lô & sao lưu';const p=document.createElement('p');p.className='muted';p.textContent='Gộp hồ sơ thành một chứng cứ thời gian; không xin dấu từng ảnh. Ảnh thêm sau không thuộc lô cũ.';const list=document.createElement('div'),state=document.createElement('p');state.className='muted';const a=document.createElement('button');a.type='button';a.className='primary';a.textContent='Tạo lô cho tất cả hồ sơ hiện có';
 const store='dxcd-batches-v1';const get=()=>JSON.parse(localStorage.getItem(store)||'[]');
 function show(openId){list.replaceChildren();for(const batch of get().slice().reverse()){const d=document.createElement('details'),s=document.createElement('summary'),panel=document.createElement('div');s.textContent=batch.title+' · '+batch.id;d.append(s,panel);d.addEventListener('toggle',()=>{if(d.open&&!panel.childNodes.length)DXCDTimestamp.mount(panel,batch);});list.append(d);if(batch.id===openId)d.open=true;}}
 a.onclick=async()=>{a.disabled=true;try{const rows=activeRecords(read());const batch=await createEvidenceBatch(rows,'Lô '+rows.length+' hồ sơ');show(batch.id);state.textContent='Đã tạo lô '+rows.length+' hồ sơ. Xin dấu một lần cho lô này.';}catch(e){state.textContent=e.message;}finally{a.disabled=false;}};
 const backup=document.createElement('button');backup.type='button';backup.textContent='Sao lưu toàn bộ hồ sơ & chứng cứ';backup.onclick=async()=>{try{const data=JSON.stringify({format:'DXCD-full-backup-v1',records:read(),batches:get(),timestamps:DXCDTimestamp.getAll(),tsaCertificate:DXCDTSAVerifier.certificateBackup()},null,2),f=new File([data],'DXCD-full-backup.json',{type:'application/json'});if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return;}catch(e){if(e.name==='AbortError')return;}}DXCDTimestamp.file(data,f.name,'application/json');}catch(e){state.textContent=e.message;}};
 el.append(h,p,a,backup,state,list);show();
}
async function scanVaultMark(f,secret,rows){const k=await seed(secret),{image,w,h}=await decode(f),{result:z,legacy:old}=await processBands(image,w,h,k,null);return rows.find(r=>r.kind!=='document'&&((r.algorithm==='DXCD-ADAPTIVE-v2'&&z.adequate&&r.id===z.code)||(r.algorithm!=='DXCD-ADAPTIVE-v2'&&!old.transparent&&r.id===old.code)))||null;}
let registryLimit=30,registryObserver=null,registryQueue=Promise.resolve();
const thumbCache=new Map();
function registryRows(a,q,filter,sort){const f=a.filter(r=>(filter==='archived'?isArchived(r):!isArchived(r)&&(filter==='all'||(filter==='image'&&r.kind!=='document')||(filter==='document'&&r.kind==='document')))&&(r.title.toLowerCase().includes(q)||('dxcd-'+r.id).includes(q)||(r.unit||'').toLowerCase().includes(q)));return f.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'vi')||b.date.localeCompare(a.date):sort==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));}
function make(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;}
async function thumbnail(item){const key=item.id+':'+item.hash;if(thumbCache.has(key))return thumbCache.get(key);const u=URL.createObjectURL(item.blob),img=new Image();try{img.src=u;await img.decode();const scale=Math.min(1,144/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const cx=c.getContext('2d');if(!cx)throw Error('Không tạo được ảnh nhỏ');cx.fillStyle='#f1f3f1';cx.fillRect(0,0,c.width,c.height);cx.drawImage(img,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',0.84);c.width=c.height=1;thumbCache.set(key,data);if(thumbCache.size>80)thumbCache.delete(thumbCache.keys().next().value);return data;}finally{URL.revokeObjectURL(u);}}
async function refreshRecordProof(card,r){const proof=card.querySelector('.record-proof');if(!proof||!card.isConnected)return;try{const x=DXCDTimestamp.get(r),p=await DXCDCertificate.current(r),old=await DXCDCertificate.previous(r);if(!card.isConnected)return;proof.className='record-proof';if(p?.final){proof.textContent='PDF đã nhúng dấu';proof.classList.add('has-proof');}else if(p?.draft){proof.textContent='PDF mới chờ cấp dấu';}else if(old?.final){proof.textContent='PDF cũ · cần cập nhật';}else if(x?.response&&x.manifest===DXCDTimestamp.manifest(r)){proof.textContent='Đã nhận TSR';proof.classList.add('has-proof');}else{proof.textContent='Chưa cấp dấu riêng';}}catch(e){if(card.isConnected)proof.textContent='Chưa đọc được trạng thái';}}
async function hydrateRecord(card,r){if(!card.isConnected)return;const ph=card.querySelector('.record-thumb'),st=card.querySelector('.record-file');if(r.kind!=='document'){try{const item=await DXCDVault.get(r.id);if(!card.isConnected)return;if(item?.blob&&item.hash===r.outputHash){st.textContent='Ảnh đã lưu';st.classList.add('has-file');try{const src=await thumbnail(item);if(card.isConnected){const img=make('img','record-mini');img.alt='';img.src=src;ph.replaceChildren(img);}}catch(_){} }else{st.textContent='Chưa lưu tệp ảnh';ph.textContent='ẢNH';}}catch(e){st.textContent='Không đọc được kho';}}await refreshRecordProof(card,r);}
function render(reset=true){const list=$('records');if(reset)registryLimit=30;if(registryObserver){registryObserver.disconnect();registryObserver=null;}list.replaceChildren();try{const a=read(),q=$('search').value.toLowerCase().trim();if(!$('batch-evidence').childNodes.length)mountBatch();if(!vaultPanel)vaultPanel=DXCDVault.mount($('vault-panel'),read,render,()=>busy,scanVaultMark);const f=registryRows(a,q,$('record-filter').value,$('record-sort').value);$('count').textContent=f.length+' hồ sơ hiển thị · '+activeRecords(a).length+' đang dùng · '+a.filter(isArchived).length+' ngưng sử dụng';if(!f.length){list.textContent='Chưa có hồ sơ phù hợp.';return;}
const map=new Map();const schedule=(card,r)=>{registryQueue=registryQueue.catch(()=>{}).then(()=>hydrateRecord(card,r));};if(typeof IntersectionObserver==='function')registryObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){registryObserver?.unobserve(e.target);const r=map.get(e.target);if(r)schedule(e.target,r);}},{rootMargin:'160px'});
for(const r of f.slice(0,registryLimit)){const card=make('details','record compact-record');card.dataset.recordId=r.id;if(isArchived(r))card.classList.add('archived-record');const top=make('summary','record-head'),ph=make('span','record-thumb',r.kind==='document'?'TỆP':'ẢNH'),meta=make('span','record-meta'),name=make('b','record-name',r.title),id=make('small','record-id','DXCD-'+r.id),date=make('small','record-date',new Date(r.date).toLocaleDateString('vi-VN')),states=make('span','record-states'),st=make('span','record-file',r.kind==='document'?'Tài liệu':'Đã đăng ký ảnh'),proof=make('span','record-proof','Đang kiểm tra…'),arrow=make('span','record-arrow','›');arrow.setAttribute('aria-hidden','true');states.append(st,proof);if(isArchived(r))states.append(make('span','archive-tag','Ngưng sử dụng'));meta.append(name,id,date,states);top.append(ph,meta,arrow);const body=make('div','record-body');card.append(top,body);let mounted=false;
card.addEventListener('toggle',()=>{if(card.open){if(!mounted){mounted=true;const unit=make('p','muted','Đơn vị: '+(r.unit||'Chưa ghi nhận (hồ sơ cũ)'));const detail=make('details','record-inner'),s=make('summary',null,'Mã SHA-256'),code=make('code',null,r.kind==='document'?'SHA-256 tệp nguyên vẹn: '+r.originalHash:'Gốc: '+r.originalHash+' | Bản có dấu: '+r.outputHash);detail.append(s,code);body.append(unit,detail);if(isArchived(r)){body.append(make('p','notice','Hồ sơ ngưng sử dụng nội bộ từ '+new Date(r.lifecycle.at).toLocaleString('vi-VN')+'. Dấu TSA trước đây không bị thu hồi.'));}const lifecycleButton=make('button',isArchived(r)?'restore-record':'archive-record',isArchived(r)?'Khôi phục hồ sơ':'Ngưng sử dụng hồ sơ lỗi');lifecycleButton.type='button';lifecycleButton.onclick=()=>setLifecycle(r,!isArchived(r));body.append(lifecycleButton);if(r.kind!=='document'){const vh=make('div','vault-row');body.append(vh);DXCDVault.row(vh,r);}const ts=make('details','record-inner'),summary=make('summary',null,'Dấu thời gian & giấy chứng thực PDF'),panel=make('div');ts.append(summary,panel);body.append(ts);ts.addEventListener('toggle',()=>{if(ts.open&&!panel.childNodes.length){if(isArchived(r)){const p=make('p','muted','Chỉ xem và xuất chứng cứ cũ; không cấp dấu mới.');panel.append(p);const x=DXCDTimestamp.get(r);if(x?.response){const bt=make('button',null,'Lưu TSR đã cấp');bt.type='button';bt.onclick=()=>{const bytes=Uint8Array.from(atob(x.response),c=>c.charCodeAt(0));DXCDTimestamp.file(bytes,'DXCD-'+r.id+'.tsr','application/timestamp-reply');};panel.append(bt);}DXCDCertificate.current(r).then(async current=>current?.final?current:await DXCDCertificate.previous(r)).then(saved=>{if(!saved?.final)return;const bt=make('button',null,'Lưu / chia sẻ PDF đã cấp');bt.type='button';bt.onclick=()=>DXCDVault.share(new Blob([saved.final],{type:'application/pdf'}),'DXCD-'+r.id+'-RFC3161.pdf');panel.append(bt);}).catch(e=>panel.append(make('p','muted',e.message)));}else DXCDTimestamp.mount(panel,r);}if(!ts.open)refreshRecordProof(card,r);});}refreshRecordProof(card,r);}else refreshRecordProof(card,r);});list.append(card);map.set(card,r);if(registryObserver)registryObserver.observe(card);else schedule(card,r);}
if(f.length>registryLimit){const more=make('button','record-more','Xem thêm '+Math.min(30,f.length-registryLimit)+' hồ sơ');more.type='button';more.onclick=()=>{registryLimit+=30;render(false);};list.append(more);}
}catch(e){list.textContent=e.message;}}
document.addEventListener('dxcd-proof-updated',e=>{const id=e.detail?.id;if(!id)return;const card=[...$('records').querySelectorAll('.compact-record')].find(x=>x.dataset.recordId===id),r=read().find(x=>x.id===id);if(card&&r)refreshRecordProof(card,r);});
$('search').oninput=()=>render();$('record-filter').onchange=()=>render();$('record-sort').onchange=()=>render();$('export').onclick=()=>{try{download(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}),'DXCD-so-nhan-dien.json');}catch(e){$('registry-status').hidden=false;$('registry-status').textContent=e.message;}};
$('import-button').onclick=()=>{if(!vaultPanel?.isBusy())$('import-file').click();};$('import-file').onchange=async()=>{const s=$('registry-status');s.hidden=false;try{const f=$('import-file').files[0];if(!f)return;if(f.size>10000000)throw Error('Sổ quá lớn.');const a=JSON.parse(await f.text());if(!Array.isArray(a)||!a.every(valid))throw Error('Sổ không hợp lệ.');const m=new Map(read().map(r=>[r.id,r]));for(const r of a)if(!m.has(r.id))m.set(r.id,r);save([...m.values()]);s.textContent='Đã nhập sổ. '+m.size+' hồ sơ.';render();}catch(e){s.textContent=e.message;}finally{$('import-file').value='';}};
let bulkRunning=false,bulkStop=false;
$('open-tsa-health').onclick=async()=>{
 if(busy||DXCDCertificate.isIssuing())return;busy=true;const button=$('open-tsa-health'),state=$('open-tsa-health-status'),ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),90000);
 button.disabled=true;state.hidden=false;state.textContent='Đang kiểm thử Open TSA qua Render. Không gửi hồ sơ thật…';
 try{const res=await fetch('https://dxcd-freetsa-relay.onrender.com/open-tsa-test',{method:'POST',signal:ctl.signal});if(!res.ok)throw Error('HTTP '+res.status+' – máy chủ thử nghiệm chưa sẵn sàng hoặc đang giới hạn lượt.');
 const x=await res.json();
 if(x.productionEnabled!==false)throw Error('Phản hồi kiểm thử không hợp lệ.');
 state.textContent=x.ok?'ĐÃ CẤP DẤU THỬ · OpenSSL xác minh khớp CA Open TSA đã ghim (cả TSQ và SHA-256).\nSHA-256 chứng thư gốc: '+x.rootFingerprint+'\n'+x.rootSubject+'\nHết hạn CA: '+x.rootValidTo+'\nCA ghim riêng của DXCD; chưa xác nhận độ tin cậy pháp lý độc lập hoặc thu hồi.':'CHƯA THÀNH CÔNG · '+x.stage+' · '+(x.http?'HTTP '+x.http+' · ':'')+x.code+' · '+(x.detail||'');
 }catch(e){state.textContent='Chưa kiểm thử được: '+e.message;}finally{clearTimeout(timer);button.disabled=false;busy=false;}
};
$('tsa-health').onclick=async()=>{if(busy||DXCDCertificate.isIssuing())return;busy=true;const b=$('tsa-health'),s=$('tsa-health-status');b.disabled=true;s.hidden=false;try{const v=await DXCDTimestamp.probe(msg=>s.textContent=msg);s.textContent='CẤP DẤU THỬ THÀNH CÔNG · Chữ ký khớp chứng thư ghim · '+v.localTime+' (giờ Việt Nam).';}catch(e){s.textContent='CHƯA SẴN SÀNG: '+e.message;}finally{b.disabled=false;busy=false;}};
$('bulk-stop').onclick=()=>{bulkStop=true;$('bulk-stop').disabled=true;$('bulk-status').textContent='Sẽ dừng sau hồ sơ đang xử lý. Các PDF đã lưu vẫn được giữ.';};
$('bulk-issue').onclick=()=>runBulk(false);
$('bulk-upgrade').onclick=()=>runBulk(true);
async function runBulk(upgrade){
if(busy||bulkRunning||vaultPanel?.isBusy()||DXCDCertificate.isIssuing())return;
const state=$('bulk-status'),progress=$('bulk-progress'),results=$('bulk-results'),start=$('bulk-issue'),update=$('bulk-upgrade'),stop=$('bulk-stop');
let rows;try{rows=activeRecords(read()).slice().sort((a,b)=>b.date.localeCompare(a.date));}catch(e){state.hidden=false;state.textContent=e.message;return;}
if(!rows.length){state.hidden=false;state.textContent='Chưa có hồ sơ.';return;}
if(upgrade&&!confirm('Cập nhật PDF đã cấp lên mẫu '+DXCDCertificate.templateVersion+' cho tất cả hồ sơ đang sử dụng? Giữ nguyên dấu JSON và PDF cũ. PDF mới nhận dấu tại thời điểm hiện tại. Hồ sơ chưa có PDF sẽ không được cấp trong chế độ này.'))return;
bulkRunning=true;bulkStop=false;busy=true;start.disabled=true;update.disabled=true;stop.hidden=false;stop.disabled=false;state.hidden=false;progress.hidden=false;progress.max=rows.length;progress.value=0;results.replaceChildren();$('records').inert=true;
const tools=[...$('registry').querySelectorAll('.registry-tools')];tools.forEach(x=>x.inert=true);
const filters=[$('search'),$('record-filter'),$('record-sort')];filters.forEach(x=>x.disabled=true);
const tally={verified:0,unverified:0,skip:0,noPDF:0,error:0};let processed=0,networkFailures=0,preflightError='';
const report=(s)=>{const p=document.createElement('p');p.textContent=s;results.append(p);};
// Relay requests are paced centrally by DXCDTimestamp.relayRun; no fixed per-record sleep.
try{
 if(upgrade){
 // Process Open TSA first so unavailable legacy FreeTSA cannot block Open TSA updates.
 const rank=r=>DXCDTimestamp.get(r)?.provider==='Open TSA'?0:1;
 rows.sort((a,b)=>rank(a)-rank(b)||b.date.localeCompare(a.date));
 }else{
 let needsTSA=false;
 for(const r of rows){if(bulkStop)break;if(!(await DXCDCertificate.current(r))?.final){needsTSA=true;break;}}
 if(needsTSA&&!bulkStop){state.textContent='Kiểm tra cấp dấu thử trước khi xử lý hồ sơ…';try{await DXCDTimestamp.probeAny(msg=>{if(!bulkStop)state.textContent=msg;});}catch(e){preflightError=e.message;report('Chưa chạy hồ sơ nào: '+e.message);return;}}
 }
 for(const r of rows){
 if(bulkStop)break;
 state.textContent='Hồ sơ '+(processed+1)+'/'+rows.length+': '+r.title;
 let attempted=false,halt=false;
 try{
 if((upgrade?await DXCDCertificate.latest(r):await DXCDCertificate.current(r))?.final){tally.skip++;}
 else if(upgrade&&!(await DXCDCertificate.previous(r))?.final){tally.noPDF++;}
 else{
 attempted=true;
 const x=await DXCDCertificate.issue(r,msg=>{if(!bulkStop)state.textContent=(processed+1)+'/'+rows.length+' · '+r.title+'\n'+msg;},upgrade);
 tally[x.kind]++;networkFailures=0;
 if(x.kind!=='skip')report((x.kind==='verified'?(upgrade?'Đã cập nhật PDF mẫu mới: ':'Đã cấp, chữ ký khớp chứng thư ghim: '):'Đã nhúng dấu, cần kiểm tra chữ ký: ')+r.title);
 if(x.kind==='skip')attempted=false;
 }
 }catch(e){tally.error++;report('Chưa hoàn tất: '+r.title+' — '+e.message);networkFailures=e.network?networkFailures+1:0;halt=e.limited||/\bHTTP 429\b/.test(e.message);}
 processed++;progress.value=processed;
 if(halt||networkFailures>=2){report(halt?'Tạm dừng do giới hạn lượt yêu cầu. PDF cũ vẫn được giữ.':'Tạm dừng do 2 lỗi kết nối liên tiếp. Bấm lại để tiếp tục các hồ sơ còn thiếu.');break;}
 if(processed<rows.length&&!bulkStop)await new Promise(r=>setTimeout(r,0));
 }
}catch(e){preflightError=e.message;report('Dừng kiểm tra: '+e.message);}finally{
 bulkRunning=false;busy=false;start.disabled=false;update.disabled=false;stop.hidden=true;$('records').inert=false;tools.forEach(x=>x.inert=false);filters.forEach(x=>x.disabled=false);
 state.textContent=(upgrade?'Cập nhật mẫu PDF '+DXCDCertificate.templateVersion:'Cấp dấu hồ sơ')+'\nĐã xử lý '+processed+'/'+rows.length+' hồ sơ.\n'+(upgrade?'Đã cập nhật PDF: ':'Cấp mới, chữ ký khớp chứng thư ghim: ')+tally.verified+' · Đã nhúng, chưa xác minh: '+tally.unverified+' · '+(upgrade?'Đã có mẫu mới, bỏ qua: ':'Đã có PDF, bỏ qua: ')+tally.skip+(upgrade?' · Chưa có PDF cũ, bỏ qua: '+tally.noPDF:'')+' · Lỗi: '+tally.error+(processed<rows.length?' · Còn '+(rows.length-processed)+' hồ sơ chưa chạy.':'')+'\nPDF đã cấp được lưu trong kho thiết bị. PDF cũ được giữ nguyên.'+(preflightError?'\nDừng trước khi cấp dấu: '+preflightError:'');render(false);
}
}
const APP_VERSION='1.31';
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
 if(busy||vaultPanel?.isBusy()){refreshStatus('Ảnh đang xử lý. Hãy hoàn tất trước khi làm mới.',true);return;}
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