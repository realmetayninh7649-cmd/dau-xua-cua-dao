(function DocumentExportModule(){
  'use strict';
  if(window.__GDDDocumentExport20261107)return;
  window.__GDDDocumentExport20261107=true;
  // Không tạo khung xuất PDF/Word trong Ai Tín, Tưởng Niệm và bộ sưu tập Hình ảnh.
  const allowed={ 'nhan-vat':'people','bai-viet':'posts','tai-lieu-so-hoa':'documents' };
  const labels={people:'TIỂU SỬ VÀ CÔNG NGHIỆP HÀNH ĐẠO',posts:'BIÊN KHẢO ĐẠO SỬ',obituaries:'AI TÍN',documents:'TÀI LIỆU SỐ HÓA',memorial:'TƯỞNG NIỆM CHỨC SẮC'};
  const css=document.createElement('style');
  css.id='gdd-document-export-style';
  css.textContent=`
   .gdd-doc-export{margin:30px 0 17px;padding:17px;background:#f3f5ef;border:1px solid #d5dfd3;border-left:3px solid #af9159;border-radius:5px}
   .gdd-doc-export h3{margin:0 0 6px;color:#235347;font:700 15px/1.5 'Noto Serif',Georgia,serif}
   .gdd-doc-export p{margin:0 0 13px;color:#617268;font:400 11px/1.75 'Be Vietnam Pro',sans-serif}
   .gdd-doc-actions{display:flex;gap:9px;flex-wrap:wrap}.gdd-doc-actions[hidden]{display:none!important}
   #detail-content[data-gdd-record-access='view'] img,#detail-content[data-gdd-record-access='protected'] img{-webkit-touch-callout:none;-webkit-user-drag:none;user-select:none}
   .gdd-doc-actions button,.gdd-doc-ready{display:inline-block;min-height:39px;border:1px solid #20564a;border-radius:5px;background:#20564a;color:#fff;padding:10px 14px;font:700 11px/1.45 'Be Vietnam Pro',sans-serif;text-decoration:none;cursor:pointer}
   .gdd-doc-actions button:last-child{background:#fffdf8;color:#20564a}
   .gdd-doc-actions button:disabled{cursor:progress;opacity:.55}
   .gdd-doc-ready{margin-top:12px;background:#fffdf8;color:#20564a;overflow-wrap:anywhere}
   .gdd-doc-status{margin-top:11px;color:#50695b;font:500 11px/1.65 'Be Vietnam Pro',sans-serif;white-space:pre-line;overflow-wrap:anywhere}
   @media(max-width:480px){.gdd-doc-export{padding:13px}.gdd-doc-actions button{flex:1 1 120px}}
  `;
  document.head.appendChild(css);
  const root=document.getElementById('detail-content');
  let memorialRoot=document.getElementById('gdd-memorial-dialog-body');
  let locked=false;
  function route(){
    const m=location.hash.match(/^#([^/]+)\/(.+)$/);
    if(!m||!allowed[m[1]])return null;
    try{return {kind:allowed[m[1]],slug:decodeURIComponent(m[2]),prefix:m[1]}}catch{return null}
  }
  function makeBar(){
    const x=document.createElement('section');x.className='gdd-doc-export';
    const onlyScans=route()?.kind==='documents';
    x.innerHTML='<h3>Lưu trữ và trích dẫn tư liệu</h3><p>'+(onlyScans?'PDF: chỉ ảnh văn kiện, đúng thứ tự, tự tối ưu tối đa 300 DPI trên giấy A4 để in; ảnh nhỏ giữ nguyên, không thêm bìa hay chữ. Word: có đầy đủ phần thuyết minh, chú thích và nguồn tư liệu.':'Tải toàn văn bài viết, ảnh, chú thích và nguồn tư liệu đã công bố. Tệp được tạo trên thiết bị; website không lưu thêm bản PDF hay Word.')+'</p><div class="gdd-doc-actions"><button type="button" data-gdd-document="pdf">↓ Tải PDF</button><button type="button" data-gdd-document="docx">↓ Tải Word</button></div><div class="gdd-doc-status" role="status" aria-live="polite"></div>';
    return x;
  }
  // Bộ thủ bút này là bài biên khảo gốc nhưng được người dùng chỉ rõ trong mục Hình ảnh.
  const imageAlbumPost='mot-so-thu-but-chu-ky-va-an-moc-cua-chu-vi-tien-boi-dai-dao-l81pg2';
  function belongsToImages(r){
    return r?.kind==='media'||root?.dataset.gddDisplayTarget==='media'||
      (r?.kind==='posts'&&r.slug===imageAlbumPost);
  }
  const accessApi='https://gdd-d1-api-staging.realmetayninh7649.workers.dev/api/v1/public/record-access';
  function needsPolicy(r){return window.SITE_CONFIG?.publicReadProvider==='d1-staging'&&['people','documents','posts'].includes(r?.kind)}
  async function readAccess(r){
    if(!needsPolicy(r))return 'download';
    const q=new URLSearchParams({kind:r.kind,slug:r.slug});
    const response=await fetch(accessApi+'?'+q,{cache:'no-store',credentials:'omit'});
    if(!response.ok)throw Error('Chưa xác minh được quyền tải tư liệu');
    const data=await response.json();if(!['download','view','protected'].includes(data.mode))throw Error('Quyền tải chưa xác định');
    return data.mode;
  }
  function restrictBar(bar,mode){
    bar.dataset.access=mode;
    const buttons=bar.querySelector('.gdd-doc-actions');
    if(buttons)buttons.hidden=mode!=='download';
    bar.querySelectorAll('.gdd-doc-ready').forEach(node=>node.remove());
    const desc=bar.querySelector('p');
    if(mode!=='download'&&desc)desc.textContent=mode==='protected'?'Tư liệu chỉ được xem qua bản có dấu bảo vệ. Không cấp bản tải PDF/Word.':mode==='view'?'Tư liệu chỉ được phép xem trên website, không cấp bản tải.':'Đang xác minh quyền tải tư liệu.';
    if(root)root.dataset.gddRecordAccess=mode;
  }
  function checkBar(bar,r){
    if(!needsPolicy(r))return;
    restrictBar(bar,'checking');
    readAccess(r).then(mode=>{if(bar.isConnected&&route()?.slug===r.slug&&route()?.kind===r.kind){if(mode==='download'){bar.dataset.access=mode;bar.querySelector('.gdd-doc-actions').hidden=false;root.dataset.gddRecordAccess=mode;bar.querySelector('p').textContent=makeBar().querySelector('p').textContent}else restrictBar(bar,mode)}}).catch(()=>{if(bar.isConnected)restrictBar(bar,'unavailable')});
  }
  document.addEventListener('contextmenu',event=>{if(['view','protected'].includes(root?.dataset.gddRecordAccess)&&event.target.closest?.('#detail-content img'))event.preventDefault()});
  document.addEventListener('dragstart',event=>{if(['view','protected'].includes(root?.dataset.gddRecordAccess)&&event.target.closest?.('#detail-content img'))event.preventDefault()});
  function addControls(){
    const r=route();
    if(root){
      const old=root.querySelector('.gdd-doc-export');
      const isArticle=r&&!belongsToImages(r)&&root.querySelector('.detail-title')&&root.querySelector('.detail-body');
      if(!isArticle){old?.remove();delete root.dataset.gddRecordAccess;}else if(!old){const bar=makeBar();root.appendChild(bar);checkBar(bar,r);}
    }
    if(memorialRoot){
      // Khung tưởng niệm vẫn giữ nội dung, ảnh và nguồn; không kèm tiện ích tải PDF/Word.
      memorialRoot.querySelectorAll('.gdd-doc-export').forEach(bar=>bar.remove());
    }
  }
  let scheduled=false;
  function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;addControls()})}
  if(root)new MutationObserver(schedule).observe(root,{childList:true});
  if(memorialRoot)new MutationObserver(schedule).observe(memorialRoot,{childList:true});
  else{
    const wait=new MutationObserver(()=>{
      const found=document.getElementById('gdd-memorial-dialog-body');
      if(found){memorialRoot=found;wait.disconnect();new MutationObserver(schedule).observe(found,{childList:true});schedule()}
    });
    wait.observe(document.body,{childList:true,subtree:true});
  }
  window.addEventListener('hashchange',schedule);
  schedule();
  const tidy=v=>String(v??'').trim();
  const safeURL=v=>{try{const u=new URL(v,location.href);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}};
  const chunks=s=>tidy(s).replace(/\r/g,'').split(/\n\s*\n|\n/).map(tidy).filter(Boolean);
  const safeFilename=s=>tidy(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'tu-lieu-dao-su';
  function snapshot(r){
    const mem=r.kind==='memorial',area=mem?memorialRoot:root;
    if(!area)throw Error('Cửa sổ bài viết chưa sẵn sàng.');
    const title=tidy(area.querySelector(mem?'h2':'.detail-title')?.textContent);
    if(!title)throw Error('Chưa đọc được tựa bài viết.');
    const content=tidy(area.querySelector(mem?'#gdd-memorial-text':'.detail-body')?.textContent);
    const sources=tidy(area.querySelector(mem?'#gdd-memorial-sources':'.detail-source')?.textContent).replace(/^NGUỒN TƯ LIỆU\s*(?:&|VÀ)\s*GHI CHÚ\s*/i,'');
    const image=area.querySelector(mem?'.gdd-memorial-detail-image':'.detail-cover img');
    const gallery=[...area.querySelectorAll('.gdd-album-figure')].map((figure,i)=>({
      // Đọc URL ổn định để xuất PDF/Word: bản xem đã có lưu dấu có thể dùng blob: tạm thời.
      url:safeURL(window.GDDTraceDisplay?.originalFor(figure.querySelector('img'))||
        figure.querySelector('img')?.currentSrc||figure.querySelector('img')?.src),
      caption:tidy(figure.querySelector('figcaption')?.textContent)||'Ảnh tư liệu '+(i+1)
    })).filter(i=>i.url);
    const sourceLink=safeURL(area.querySelector('.detail-external a[href]')?.href);
    const archiveCode=tidy(area.querySelector('[data-gdd-archive-qr]')?.getAttribute('data-archive-code'))||'';
    return {...r,title,content,sources,archiveCode,
      subtitle:tidy(area.querySelector(mem?'.gdd-memorial-detail-meta':'.detail-meta')?.textContent),
      summary:tidy(area.querySelector(mem?'.gdd-memorial-summary':'.detail-summary')?.textContent),
      cover:safeURL(window.GDDTraceDisplay?.originalFor(image)||image?.currentSrc||image?.src),gallery,sourceLink,
      permalink:location.origin+location.pathname+'#'+r.prefix+'/'+encodeURIComponent(r.slug)};
  }
  let supaPromise;
  async function getSupa(){
    const c=window.SITE_CONFIG||{};
    if(!c.supabaseUrl||!c.supabasePublishableKey)throw Error('Chưa có cấu hình kho lưu trữ.');
    if(!supaPromise)supaPromise=import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
      .then(m=>m.createClient(c.supabaseUrl,c.supabasePublishableKey));
    return supaPromise;
  }
  async function readD1Gallery(record,progress){
    const api='https://gdd-d1-api-staging.realmetayninh7649.workers.dev/api/v1/public/';
    if(!['people','posts','documents'].includes(record.kind))throw Error('Chuyên mục không hỗ trợ xuất tệp.');
    const read=async url=>{
      const response=await fetch(url,{credentials:'omit',cache:'no-store'});
      if(!response.ok)throw Error('Kho D1 công khai chưa phản hồi (HTTP '+response.status+')');
      return response.json();
    };
    const owner=(await read(api+record.kind+'/'+encodeURIComponent(record.slug))).data;
    if(!owner||owner.published!==true||!owner.id)throw Error('Không tìm thấy tư liệu đã công bố.');
    if(record.kind==='documents')record.documentFileUrl=safeURL(owner.file_url);
    const result=[];
    for(let offset=0;offset<2000;offset+=100){
      const q=new URLSearchParams({owner_kind:record.kind,owner_id:owner.id,limit:'100',offset:String(offset)});
      const data=(await read(api+'albums?'+q)).data;
      if(!Array.isArray(data)||data.length>100)throw Error('Danh sách ảnh công khai không hợp lệ.');
      for(const img of data){
        if(img.owner_kind!==record.kind||img.owner_id!==owner.id)throw Error('Danh sách ảnh không khớp hồ sơ.');
        const url=safeURL(img.image_url);if(!url)throw Error('Có trang ảnh không có đường dẫn hợp lệ.');
        result.push({url,caption:(tidy(img.caption)||'Ảnh tư liệu '+(result.length+1))+(img.photo_code?' · dauxuacuadao.info.vn | '+img.photo_code:'')});
      }
      if(data.length<100)return result;
      progress('Đã tìm thấy '+result.length+' ảnh đính kèm…');
    }
    throw Error('Bộ ảnh vượt giới hạn xuất tệp an toàn.');
  }
  async function readGallery(record,progress){
    if(record.kind==='memorial')return record.gallery;
    if(window.SITE_CONFIG?.publicReadProvider==='d1-staging')return readD1Gallery(record,progress);
    const client=await getSupa();
    const {data:owner,error:ownerError}=await client.from(record.kind).select(record.kind==='documents'?'id,file_url':'id')
      .eq('slug',record.slug).eq('published',true).maybeSingle();
    if(ownerError||!owner)throw Error('Không thể kiểm tra danh sách ảnh của bài viết: '+(ownerError?.message||'không tìm thấy bản ghi'));
    if(record.kind==='documents')record.documentFileUrl=safeURL(owner.file_url);
    const result=[];
    for(let offset=0;offset<2000;offset+=200){
      const {data,error}=await client.from('archive_gallery_images')
        .select('image_url,caption,sort_order,photo_code').eq('owner_kind',record.kind).eq('owner_id',owner.id)
        .order('sort_order',{ascending:true}).order('created_at',{ascending:true}).range(offset,offset+199);
      if(error)throw Error('Không đọc được bộ ảnh đính kèm: '+error.message);
      for(const img of data||[]){
        const url=safeURL(img.image_url);if(url)result.push({url,caption:(tidy(img.caption)||'Ảnh tư liệu '+(result.length+1))+
          (img.photo_code?' · dauxuacuadao.info.vn | '+img.photo_code:'')});
      }
      if(!data||data.length<200)return result.length?result:record.gallery;
      progress('Đã tìm thấy '+result.length+' ảnh đính kèm…');
    }
    throw Error('Bài có hơn 2.000 ảnh; cần chia nhỏ để xuất trên điện thoại.');
  }
  function loadScript(url,done){
    const key='__gddDocLoad:'+url;
    if(window[key])return window[key];
    window[key]=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=url;script.async=true;
      script.onload=()=>done()?resolve():reject(Error('Thư viện xuất file chưa khởi tạo.'));
      script.onerror=()=>reject(Error('Không tải được thư viện xuất file; kiểm tra kết nối Internet.'));
      document.head.appendChild(script);
    }).catch(e=>{delete window[key];throw e});
    return window[key];
  }
  async function getPdf(){
    await loadScript('https://cdn.jsdelivr.net/npm/pdfmake@0.2.20/build/pdfmake.min.js',()=>!!window.pdfMake);
    await loadScript('https://cdn.jsdelivr.net/npm/pdfmake@0.2.20/build/vfs_fonts.js',
      ()=>!!window.pdfMake);
    return window.pdfMake;
  }
  async function processImage(url){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    let response;
    try{response=await fetch(window.GDDLegacyImages?.displayUrl?.(url)||url,{mode:'cors',credentials:'omit',signal:controller.signal})}
    finally{clearTimeout(timer)}
    if(!response.ok)throw Error('HTTP '+response.status);
    const blob=await response.blob();
    if(!blob.type.startsWith('image/'))throw Error('Tệp không phải ảnh');
    const ref=URL.createObjectURL(blob);
    try{
      const image=new Image();image.decoding='async';
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Không đọc được ảnh'));image.src=ref});
      const ratio=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight));
      const width=Math.max(1,Math.round(image.naturalWidth*ratio)),height=Math.max(1,Math.round(image.naturalHeight*ratio));
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const context=c.getContext('2d',{alpha:false});context.fillStyle='#FFFFFF';context.fillRect(0,0,width,height);context.drawImage(image,0,0,width,height);
      const data=c.toDataURL('image/jpeg',.82);c.width=c.height=0;
      return {data,width,height};
    }finally{URL.revokeObjectURL(ref)}
  }
  async function prepareImages(record,progress){
    const list=[...(record.cover?[{url:record.cover,caption:'Chơn dung / Ảnh bìa'}]:[]),...record.gallery];
    if(record.kind==='documents'&&/\.(?:png|jpg|jpeg|webp)(?:\?|$)/i.test(record.sourceLink))
      list.push({url:record.sourceLink,caption:'Bản ảnh tài liệu gốc'});
    const ok=[],fail=[],cache=new Map();
    for(let i=0;i<list.length;i++){
      progress('Đang xử lý ảnh '+(i+1)+'/'+list.length);
      const item=list[i];
      try{
        let image=cache.get(item.url);
        if(!image){image=await processImage(item.url);cache.set(item.url,image)}
        ok.push({...image,url:item.url,caption:item.caption});
      }catch(e){fail.push({...item,reason:e.message})}
    }
    return {ok,fail};
  }
  // TÀI LIỆU SỐ HÓA: print-only PDF, one ORIGINAL scan per A4 page.
  // Word and PDF for Biên Khảo/Hồ sơ Chức sắc retain the existing scholarly layout.
  function documentScanSources(record){
    const seen=new Set(),result=[];
    const add=url=>{
      const resolved=safeURL(url);
      if(!resolved)return;
      let suffix='';
      try{suffix=new URL(resolved).pathname}catch{return}
      if(!/\.(?:jpe?g|png|webp)$/i.test(suffix)&&!window.GDDPrivatePublishing?.isPreviewURL?.(resolved))return;
      if(seen.has(resolved))return;
      seen.add(resolved);
      result.push(resolved);
    };
    // Original scan linked as the primary document, followed by gallery scans in stored order.
    add(record.documentFileUrl);
    for(const item of record.gallery||[])add(item.url);
    // Backward compatibility for legacy published documents with a visible image but no file_url.
    if(!result.length)add(record.cover);
    if(!result.length)throw Error('Bài số hóa chưa có ảnh chụp tài liệu JPG, PNG hoặc WebP để tạo bản PDF in. Không xuất PDF toàn chữ.');
    return result;
  }
  function readBlobDataURL(blob,mime){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onerror=()=>reject(Error('Thiết bị không đọc được dữ liệu ảnh gốc'));
      reader.onload=()=>{
        const value=String(reader.result||'');
        const comma=value.indexOf(',');
        if(comma<0)reject(Error('Dữ liệu ảnh không đúng dạng Base64'));
        else resolve('data:'+mime+';base64,'+value.slice(comma+1));
      };
      reader.readAsDataURL(blob);
    });
  }
  function approvedPreviewForPrint(url){
    // Only the exact public derivative associated with the published document.
    // Never request a private object or a guessed original/storage path.
    const display=window.GDDLegacyImages?.displayUrl?.(url)||url;
    try{
      const u=new URL(display);
      if(u.origin!=='https://gdd-r2-gateway.realmetayninh7649.workers.dev'||u.search||u.hash||u.username||u.password)return '';
      if(/^\/v1\/public\/[a-f0-9-]{36}\/preview$/i.test(u.pathname))return u.href;
      if(/^\/v1\/legacy-preview\/documents\/[A-Za-z0-9_./-]+\.webp$/i.test(u.pathname)&&!u.pathname.split('/').some(p=>p==='..'||p==='.'))return u.href;
    }catch{}
    return '';
  }
  async function fullResolutionPrintScan(url,{allowPublicPreview=false}={}){
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),45000);
    let response,previewCopy=false;
    try{
      const print=window.GDDLegacyImages?.printUrl?.(url)||url;
      const restricted=window.SITE_CONFIG?.publicReadProvider==='d1-staging'&&new URL(print).hostname.endsWith('.supabase.co');
      const preview=allowPublicPreview?approvedPreviewForPrint(url):'';
      if(!restricted&&print!==preview)response=await fetch(print,{mode:'cors',credentials:'omit',signal:abort.signal});
      if(preview&&(restricted||print===preview||response?.status===404)){
        previewCopy=true;
        response=await fetch(preview,{mode:'cors',credentials:'omit',signal:abort.signal});
      }
      if(!response)throw Error('Ảnh này chưa có bản in công khai tại kho R2');
    }
    finally{clearTimeout(timer)}
    if(!response.ok)throw Error('Nguồn ảnh không trả dữ liệu (HTTP '+response.status+')');
    const blob=await response.blob();
    if(!blob.size||blob.size>35*1024*1024)throw Error('Ảnh không có dữ liệu hoặc quá lớn để xuất trực tiếp trên thiết bị');
    const magic=new Uint8Array(await blob.slice(0,16).arrayBuffer());
    const jpeg=magic[0]===0xff&&magic[1]===0xd8;
    const png=magic[0]===0x89&&magic[1]===0x50&&magic[2]===0x4e&&magic[3]===0x47;
    const webp=magic[0]===0x52&&magic[1]===0x49&&magic[2]===0x46&&magic[3]===0x46
      &&magic[8]===0x57&&magic[9]===0x45&&magic[10]===0x42&&magic[11]===0x50;
    if(!jpeg&&!png&&!webp)throw Error('Nguồn không phải ảnh JPEG, PNG hoặc WebP hợp lệ');
    const temp=URL.createObjectURL(blob);
    try{
      const image=new Image();
      image.decoding='async';
      await new Promise((resolve,reject)=>{
        image.onload=resolve;
        image.onerror=()=>reject(Error('Không giải mã được ảnh nguyên bản'));
        image.src=temp;
      });
      const width=image.naturalWidth,height=image.naturalHeight;
      if(!width||!height)throw Error('Ảnh không có kích thước hợp lệ');
      // Printing A4 at 300 DPI needs at most 2480x3508 pixels (or landscape 3508x2480).
      // Do not upscale smaller archival scans, and never edit or upload their source files.
      const landscape=width>height;
      const maxW=landscape?3508:2480,maxH=landscape?2480:3508;
      const footer=previewCopy?44:0;
      const scale=Math.min(1,maxW/width,(maxH-footer)/height);
      if(!previewCopy&&scale===1 && (jpeg||png)){
        // Preserve native JPEG/PNG bytes when already within the 300-DPI A4 print budget.
        return {data:await readBlobDataURL(blob,jpeg?'image/jpeg':'image/png'),width,height};
      }
      const outW=Math.max(1,Math.round(width*scale));
      const outH=Math.max(1,Math.round(height*scale));
      if(outW*outH>12000000)throw Error('Ảnh quá lớn để xử lý PDF A4 an toàn trên điện thoại');
      const canvas=document.createElement('canvas');
      canvas.width=outW;canvas.height=outH+footer;
      try{
        const ctx=canvas.getContext('2d',{alpha:false});
        if(!ctx)throw Error('Không thể mở vùng xử lý ảnh');
        ctx.imageSmoothingEnabled=true;
        ctx.imageSmoothingQuality='high';
        ctx.fillStyle='#fff';
        ctx.fillRect(0,0,outW,outH+footer);
        ctx.drawImage(image,0,0,outW,outH);
        if(previewCopy){ctx.fillStyle='#444';ctx.font='14px sans-serif';ctx.fillText('dauxuacuadao.info.vn | BAN SAO TU ANH XEM CONG KHAI',8,outH+26,Math.max(1,outW-16));}
        // JPEG scans are exported at 94% quality, instead of embedding oversized originals.
        // PNG and WebP preserve handwriting and fine-line detail via lossless PNG encoding.
        const mime=jpeg||previewCopy?'image/jpeg':'image/png';
        const data=canvas.toDataURL(mime,mime==='image/jpeg'?.94:undefined);
        return {data,width:outW,height:outH+footer,previewCopy};
      }finally{canvas.width=canvas.height=0}
    }finally{URL.revokeObjectURL(temp)}
  }
  async function preparePrintScans(record,progress){
    const urls=documentScanSources(record),result=[];
    for(let i=0;i<urls.length;i++){
      progress('Đang lấy bản ảnh công khai '+(i+1)+'/'+urls.length+'…');
      try{result.push(await fullResolutionPrintScan(urls[i],{allowPublicPreview:record.kind==='documents'&&window.SITE_CONFIG?.publicReadProvider==='d1-staging'}))}
      catch(error){
        // Never omit a page. A public preview copy is marked and reported separately.
        throw Error('Trang ảnh '+(i+1)+'/'+urls.length+' chưa tải được: '+(error?.message||error)+'. Chưa xuất PDF để tránh thiếu trang.');
      }
    }
    return result;
  }
  function imageOnlyDocumentPdf(record,scans){
    if(record.kind!=='documents'||!scans.length)throw Error('Bản PDF in chỉ tạo cho tư liệu số hóa có ảnh chụp');
    const pageW=595.28,pageH=841.89,border=12;
    const innerW=pageW-2*border,innerH=pageH-2*border-3;
    const content=scans.map((im,i)=>{
      const scale=Math.min(innerW/im.width,innerH/im.height);
      const width=Math.min(innerW,im.width*scale),height=Math.min(innerH,im.height*scale);
      return {
        image:im.data,width,height,alignment:'center',
        margin:[0,Math.max(0,(innerH-height)/2),0,0],
        ...(i?{pageBreak:'before'}:{})
      };
    });
    return {
      pageSize:'A4',pageMargins:[border,border,border,border],content,
      info:{title:record.title,author:'Dấu Xưa Cửa Đạo',subject:'Bản chụp tư liệu số hóa – PDF chỉ gồm các trang ảnh'}
      // Intentionally no headers, footer, brand, captions, page numbers or text nodes.
    };
  }
  function pdfDefinition(record,images){
    const brand='#215448',gold='#AA8147',muted='#647568';
    const content=[
      {text:'KHO TƯ LIỆU ĐẠO SỬ',style:'kicker',alignment:'center'},
      {text:'GIỮ ĐẠO GIỮA ĐỜI',style:'brand',alignment:'center'},
      {text:'DẤU XƯA CỬA ĐẠO',style:'muted',alignment:'center',margin:[0,0,0,24]},
      {text:labels[record.kind],style:'kicker',alignment:'center'},
      {text:record.title,style:'title',alignment:'center',margin:[0,8,0,14]}
    ];
    if(record.subtitle)content.push({text:record.subtitle,style:'muted',alignment:'center',margin:[0,0,0,14]});
    const illustrations=images.ok.slice();
    const addPicture=(im,cover)=>{
      const factor=Math.min((cover?300:465)/im.width,(cover?260:425)/im.height,1);
      content.push({image:im.data,width:Math.round(im.width*factor),height:Math.round(im.height*factor),
        alignment:'center',margin:[0,cover?7:14,0,5]});
      content.push({text:im.caption,style:'caption',alignment:'center',margin:[0,0,0,16]});
    };
    if(illustrations.length)addPicture(illustrations.shift(),true);
    if(record.summary)content.push({text:record.summary,style:'lead',margin:[0,10,0,17]});
    content.push({text:'NỘI DUNG TƯ LIỆU',style:'section',margin:[0,18,0,11]});
    for(const p of chunks(record.content||'Nội dung đang được bổ sung.'))
      content.push({text:p,style:'body',margin:[0,0,0,11]});
    if(illustrations.length){
      content.push({text:'HÌNH ẢNH VÀ TÀI LIỆU ĐÍNH KÈM',style:'section',pageBreak:'before',margin:[0,5,0,13]});
      illustrations.forEach(im=>addPicture(im,false));
    }
    if(record.sources){
      content.push({text:'TÀI LIỆU THAM KHẢO',style:'section',margin:[0,20,0,11]});
      for(const p of chunks(record.sources))content.push({text:p,style:'body',margin:[0,0,0,9]});
    }
    if(record.sourceLink)content.push({text:'Tệp tài liệu gốc: '+record.sourceLink,link:record.sourceLink,style:'link',margin:[0,14,0,7]});
    if(images.fail.length){
      content.push({text:'ẢNH KHÔNG THỂ NHÚNG — ĐƯỜNG DẪN NGUỒN',style:'section',margin:[0,20,0,10]});
      for(const x of images.fail)content.push({text:x.caption+': '+x.url,link:x.url,style:'link',margin:[0,0,0,7]});
    }
    content.push({text:'Bài viết gốc: '+record.permalink,link:record.permalink,style:'link',margin:[0,18,0,8]});
    return {pageSize:'A4',pageMargins:[56,66,56,58],content,
      info:{title:record.title,author:'Giữ Đạo Giữa Đời'},
      defaultStyle:{font:'Roboto'},
      styles:{
        brand:{fontSize:19,bold:true,color:brand},
        kicker:{fontSize:9,bold:true,color:gold,characterSpacing:1.2},
        title:{fontSize:18,bold:true,color:brand,lineHeight:1.3},
        muted:{fontSize:10,color:muted},
        lead:{fontSize:11,bold:true,color:brand,lineHeight:1.5},
        section:{fontSize:12,bold:true,color:brand},
        body:{fontSize:11,color:'#314339',lineHeight:1.42},
        caption:{fontSize:9,italics:true,color:muted},
        link:{fontSize:9,color:brand}
      },
      footer:(p,total)=>({columns:[
        {text:'dauxuacuadao.info.vn | '+(record.archiveCode||'DẤU XƯA CỬA ĐẠO'),fontSize:8,color:muted},
        {text:'Trang '+p+'/'+total,fontSize:8,alignment:'right',color:muted}
      ],margin:[56,16,56,0]})
    };
  }
  function zipStoreDocx(files){
 const enc=new TextEncoder();
 const table=new Uint32Array(256);
 for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;table[i]=c>>>0}
 const crc32=bytes=>{let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=table[(c^bytes[i])&255]^(c>>>8);return(c^0xffffffff)>>>0};
 const entries=[],chunks=[];let offset=0;
 const now=new Date(),year=Math.max(1980,now.getFullYear());
 const date=((year-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
 const time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
 for(const item of files){
  const name=enc.encode(item.name),data=typeof item.data==='string'?enc.encode(item.data):item.data;
  if(!data||data.length>=0xffffffff||offset+data.length>=0xffffffff)throw Error('Tệp quá lớn để xuất thành Word trên thiết bị.');
  const crc=crc32(data),h=new Uint8Array(30+name.length),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);
  v.setUint16(10,time,true);v.setUint16(12,date,true);v.setUint32(14,crc,true);
  v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);
  h.set(name,30);entries.push({name,data,crc,offset});chunks.push(h,data);offset+=h.length+data.length;
 }
 const centers=[];let dirSize=0;
 for(const e of entries){
  const h=new Uint8Array(46+e.name.length),v=new DataView(h.buffer);
  v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x0800,true);
  v.setUint16(12,time,true);v.setUint16(14,date,true);v.setUint32(16,e.crc,true);
  v.setUint32(20,e.data.length,true);v.setUint32(24,e.data.length,true);v.setUint16(28,e.name.length,true);
  v.setUint32(42,e.offset,true);h.set(e.name,46);centers.push(h);dirSize+=h.length;
 }
 const eocd=new Uint8Array(22),v=new DataView(eocd.buffer);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);
 v.setUint32(12,dirSize,true);v.setUint32(16,offset,true);
 return new Blob([...chunks,...centers,eocd],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
  async function docxBlob(record,images){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const body=[],rels=[],photoFiles=[];let nextRel=3;
 const rel=(type,target,external=false)=>{
  const id='rId'+nextRel++;
  rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${esc(target)}"${external?' TargetMode="External"':''}/>`);
  return id;
 };
 const run=(value,opt={})=>`<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman"/>${opt.bold?'<w:b/>':''}${opt.italic?'<w:i/>':''}<w:color w:val="${opt.color||'2B4337'}"/><w:sz w:val="${opt.size||24}"/></w:rPr><w:t xml:space="preserve">${esc(value)}</w:t></w:r>`;
 const p=(value,opt={})=>`<w:p><w:pPr><w:jc w:val="${opt.center?'center':'left'}"/><w:spacing w:before="${opt.before||0}" w:after="${opt.after??190}" w:line="360" w:lineRule="auto"/>${opt.keep?'<w:keepNext/>':''}</w:pPr>${run(value,opt)}</w:p>`;
 const heading=t=>body.push(p(t,{bold:true,color:'205246',size:27,after:240,before:230,keep:true}));
 body.push(p('KHO TƯ LIỆU ĐẠO SỬ',{center:true,bold:true,color:'A17E49',size:19,after:120}));
 body.push(p('GIỮ ĐẠO GIỮA ĐỜI',{center:true,bold:true,color:'205246',size:37,after:55}));
 body.push(p('DẤU XƯA CỬA ĐẠO',{center:true,color:'A17E49',size:18,after:450}));
 body.push(p(labels[record.kind]||'TƯ LIỆU ĐẠO SỬ',{center:true,bold:true,color:'A17E49',size:19,after:120}));
 body.push(p(record.title,{center:true,bold:true,color:'205246',size:35,after:210}));
 if(record.subtitle)body.push(p(record.subtitle,{center:true,color:'65736B',size:21,after:250}));
 function photo(im,cover=false){
  const raw=atob(im.data.split(',')[1]),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const fileName='photo-'+(photoFiles.length+1)+'.jpg',id=photoFiles.length+1,rid=rel('image','media/'+fileName);
  photoFiles.push({name:'word/media/'+fileName,data:bytes});
  const factor=Math.min((cover?380:480)/im.width,(cover?350:520)/im.height,1);
  const w=Math.round(im.width*factor)*9525,h=Math.round(im.height*factor)*9525;
  body.push(`<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="220" w:after="80"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${id}" name="Ảnh ${id}" descr="${esc(im.caption||'Ảnh tư liệu')}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Ảnh ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`);
  body.push(p(im.caption||'Ảnh tư liệu',{center:true,italic:true,color:'68756A',size:18,after:310}));
 }
 if(images.ok.length)photo(images.ok[0],true);
 if(record.summary)body.push(p(record.summary,{bold:true,color:'205246',size:24,after:330}));
 heading('NỘI DUNG TƯ LIỆU');
 for(const part of chunks(record.content||'Nội dung đang được bổ sung.'))body.push(p(part));
 if(images.ok.length>1){heading('HÌNH ẢNH VÀ TÀI LIỆU ĐÍNH KÈM');for(const im of images.ok.slice(1))photo(im)}
 if(record.sources){heading('TÀI LIỆU THAM KHẢO');for(const part of chunks(record.sources))body.push(p(part))}
 function hyperlink(label,url){
  const id=rel('hyperlink',url,true);
  body.push(`<w:p><w:pPr><w:spacing w:before="180" w:after="180"/></w:pPr>${run(label,{size:19,color:'205246'})}<w:hyperlink r:id="${id}"><w:r><w:rPr><w:color w:val="205246"/><w:u w:val="single"/><w:sz w:val="19"/></w:rPr><w:t xml:space="preserve">${esc(url)}</w:t></w:r></w:hyperlink></w:p>`);
 }
 if(record.sourceLink)hyperlink('Tệp tài liệu gốc: ',record.sourceLink);
 if(images.fail.length){heading('ẢNH KHÔNG THỂ NHÚNG — ĐƯỜNG DẪN NGUỒN');for(const im of images.fail)hyperlink(im.caption+': ',im.url)}
 hyperlink('Bài viết gốc: ',record.permalink);
 const footerId=rel('footer','footer1.xml');
 const ns='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
 body.push(`<w:sectPr><w:footerReference w:type="default" r:id="${footerId}"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1050" w:right="1050" w:bottom="1050" w:left="1050" w:header="450" w:footer="490"/></w:sectPr>`);
 const documentXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns}><w:body>${body.join('')}</w:body></w:document>`;
 const footerXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${run('dauxuacuadao.info.vn | '+(record.archiveCode||'DẤU XƯA CỬA ĐẠO')+'  ·  Trang ',{size:16,color:'68766E'})}<w:fldSimple w:instr="PAGE"/></w:p></w:ftr>`;
 const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
 const packageRels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
 const docRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;
 const core=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(record.title)}</dc:title><dc:creator>Giữ Đạo Giữa Đời</dc:creator></cp:coreProperties>`;
 return zipStoreDocx([{name:'[Content_Types].xml',data:contentTypes},{name:'_rels/.rels',data:packageRels},
  {name:'docProps/core.xml',data:core},{name:'word/document.xml',data:documentXml},
  {name:'word/_rels/document.xml.rels',data:docRels},{name:'word/footer1.xml',data:footerXml},...photoFiles]);
}
  function attachBlob(blob,record,format,bar,{previewCopy=false}={}){
 const old=bar.querySelector('.gdd-doc-ready');
 if(old){URL.revokeObjectURL(old.href);old.remove()}
 bar.querySelector('.gdd-doc-share')?.remove();
 const name=safeFilename(record.title)+(previewCopy?'-ban-xem':'')+'.'+format;
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=name;link.className='gdd-doc-ready';
 link.textContent='↓ Lưu file '+name;bar.appendChild(link);
 const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
 if(format==='docx' && typeof File==='function' && typeof navigator.share==='function'){
  const share=document.createElement('button');
  share.type='button';share.className='gdd-doc-ready gdd-doc-share';
  share.textContent='Chia sẻ / Lưu vào Tệp';
  share.addEventListener('click',async()=>{
   try{
    const wordFile=new File([blob],name,{type:mime});
    if(typeof navigator.canShare==='function'&&!navigator.canShare({files:[wordFile]})){link.click();return}
    await navigator.share({files:[wordFile],title:record.title});
   }catch(err){if(err?.name!=='AbortError')link.click()}
  });
  bar.appendChild(share);
 }
 if(!previewCopy&&!/iPad|iPhone|iPod/.test(navigator.userAgent))link.click();
}
  async function exportDocument(button,bar){
    if(locked)return;
    const current=route();
    if(!current)return;
    const controls=[...bar.querySelectorAll('[data-gdd-document]')];
    const status=bar.querySelector('.gdd-doc-status');
    const progress=s=>{if(status)status.textContent=s};
    locked=true;controls.forEach(x=>x.disabled=true);
    try{
      if(await readAccess(current)!=='download'){restrictBar(bar,'view');throw Error('Tư liệu chỉ được phép xem trên website');}
      const record=snapshot(current);
      progress('Đang kiểm tra bộ ảnh công khai…');
      record.gallery=await readGallery(record,progress);
      const isPdf=button.dataset.gddDocument==='pdf';
      if(isPdf && record.kind==='documents'){
        const scans=await preparePrintScans(record,progress);
        progress('Đang tạo PDF gồm '+scans.length+' trang ảnh A4, không kèm chữ hoặc trang bìa…');
        const make=await getPdf();
        const blob=await new Promise((resolve,reject)=>{
          try{make.createPdf(imageOnlyDocumentPdf(record,scans)).getBlob(resolve)}catch(e){reject(e)}
        });
        const previewCount=scans.filter(x=>x.previewCopy).length;
        attachBlob(blob,record,'pdf',bar,{previewCopy:previewCount>0});
        progress(previewCount?'Đã tạo đủ '+scans.length+' trang A4 · '+previewCount+' trang dùng ảnh xem công khai do chưa có bản in độ phân giải cao. Bản này có thể kém nét hơn; bấm Lưu file nếu muốn sử dụng.':'Đã tạo PDF '+scans.length+' trang ảnh tư liệu, tối ưu theo khổ A4 tối đa 300 DPI. Bấm liên kết bên dưới để lưu và in.');
      }else{
        const images=await prepareImages(record,progress);
        progress('Đang tạo bản '+(isPdf?'PDF':'Word')+'…');
        if(isPdf){
          const make=await getPdf();
          const blob=await new Promise((resolve,reject)=>{
            try{make.createPdf(pdfDefinition(record,images)).getBlob(resolve)}catch(e){reject(e)}
          });
          attachBlob(blob,record,'pdf',bar);
        }else{
          attachBlob(await docxBlob(record,images),record,'docx',bar);
        }
        progress(images.fail.length?
          'Đã tạo tệp. '+images.fail.length+' ảnh bị nguồn hạn chế tải; đã ghi chú thích và đường dẫn ảnh vào tài liệu. Bấm liên kết bên dưới để lưu.':
          'Đã tạo tệp. Bấm liên kết bên dưới để lưu về thiết bị.');
      }
    }catch(error){
      console.warn('[GDD Document Export]',error);
      progress('Không thể xuất tệp: '+(error?.message||String(error))+'. Xin thử lại.');
    }finally{locked=false;controls.forEach(x=>x.disabled=false)}
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-gdd-document]');
    if(!button)return;
    const bar=button.closest('.gdd-doc-export');if(!bar)return;
    event.preventDefault();event.stopPropagation();
    exportDocument(button,bar);
  });
})();