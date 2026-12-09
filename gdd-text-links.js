/* Linkify plain text, never interpret editorial HTML. */
(()=>{
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function html(value){
  const text=String(value??'');let out='',cursor=0;
  for(const match of text.matchAll(/https?:\/\/[^\s<>"'\u201c\u201d\u2018\u2019]+/gi)){
   const i=match.index;if(i>0&&/[a-z0-9_]/i.test(text[i-1]))continue;
   let raw=match[0].replace(/[.,;:!?…]+$/,'');
   while(/[)\]}]$/.test(raw)){
    const end=raw.slice(-1),open={')':'(',']':'[','}':'{'}[end];
    if(raw.split(end).length<=raw.split(open).length)break;
    raw=raw.slice(0,-1);
   }
   let url;try{url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password)continue}catch{continue}
   out+=escape(text.slice(cursor,i).normalize('NFC'))+'<a class="gdd-text-link" href="'+escape(url.href)+'" target="_blank" rel="noopener noreferrer">'+escape(raw.normalize('NFC'))+'</a>';
   if(drivePreview(url.href))out+='<button type="button" class="gdd-drive-read" data-gdd-drive="'+escape(url.href)+'">Đọc tài liệu trực tiếp</button>';
   cursor=i+raw.length;
  }
  return out+escape(text.slice(cursor).normalize('NFC'));
 }
function drivePreview(raw){
 let u;try{u=new URL(raw)}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 const id=/^[A-Za-z0-9_-]{5,200}$/;let out=null,m;
 if(u.hostname==='drive.google.com'){
  m=u.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{5,200})(?:\/(?:view|preview|edit))?\/?$/);
  const file=m?m[1]:/^\/(?:open|uc)\/?$/.test(u.pathname)?u.searchParams.get('id'):null;
  if(file&&id.test(file))out=new URL('https://drive.google.com/file/d/'+file+'/preview');
 }else if(u.hostname==='docs.google.com'){
  m=u.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/(e\/)?([A-Za-z0-9_-]{5,200})(?:\/(edit|view|preview|pub|pubhtml|embed|present))?\/?$/);
  if(m){
   const [,type,published,file,action]=m;
   if(published||['pub','pubhtml'].includes(action)){
    if(type==='document'&&action==='pub'){out=new URL('https://docs.google.com/document/d/'+(published?'e/':'')+file+'/pub');out.searchParams.set('embedded','true')}
    if(type==='spreadsheets'&&action==='pubhtml'){out=new URL('https://docs.google.com/spreadsheets/d/'+(published?'e/':'')+file+'/pubhtml');out.searchParams.set('widget','true');out.searchParams.set('headers','false')}
    if(type==='presentation'&&['pub','embed'].includes(action)){out=new URL('https://docs.google.com/presentation/d/'+(published?'e/':'')+file+'/embed')}
   }else out=new URL('https://docs.google.com/'+type+'/d/'+file+'/'+(type==='presentation'?'embed':'preview'));
   if(out&&type==='spreadsheets'){
    const gid=u.searchParams.get('gid')||new URLSearchParams(u.hash.slice(1)).get('gid');
    if(gid&&/^\d{1,20}$/.test(gid))out.searchParams.set('gid',gid);
   }
  }
 }
 if(!out)return null;
 const key=u.searchParams.get('resourcekey');if(key&&/^[A-Za-z0-9_-]{1,256}$/.test(key))out.searchParams.set('resourcekey',key);
 return {preview:out.href,original:u.href};
}
function installReader(){
 let active=null;
 function make(tag,cls,label){const el=document.createElement(tag);if(cls)el.className=cls;if(label)el.textContent=label;return el}
 function open(source,trigger){
  const item=drivePreview(source);if(!item||active)return;
  const dialog=make('dialog','gdd-drive-dialog');
  if(typeof dialog.showModal!=='function'){window.open(item.original,'_blank','noopener,noreferrer');return}
  const bar=make('div','gdd-drive-bar');
  const title=make('strong','gdd-drive-title','ĐỌC TÀI LIỆU · GOOGLE DRIVE');title.id='gdd-drive-title';dialog.setAttribute('aria-labelledby',title.id);
  const original=make('a','gdd-drive-original','Mở bản gốc ↗');original.href=item.original;original.target='_blank';original.rel='noopener noreferrer';
  const close=make('button','gdd-drive-close','Đóng ×');close.type='button';
  const frame=make('iframe','gdd-drive-frame');frame.title='Trình đọc tài liệu Google';frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads');frame.setAttribute('allowfullscreen','');frame.setAttribute('allow','fullscreen');
  const note=make('p','gdd-drive-note','Nếu tài liệu không hiển thị, hãy chọn “Mở bản gốc” và kiểm tra quyền chia sẻ trên Google.');
  bar.append(title,original,close);dialog.append(bar,frame,note);document.body.append(dialog);active=dialog;
  let cleaned=false;function cleanup(){if(cleaned)return;cleaned=true;frame.removeAttribute('src');dialog.remove();if(active===dialog)active=null;if(trigger?.isConnected)trigger.focus({preventScroll:true})}
  close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',cleanup,{once:true});
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close()});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  try{dialog.showModal();frame.src=item.preview;close.focus({preventScroll:true})}catch{cleanup();window.open(item.original,'_blank','noopener,noreferrer')}
 }
 document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button>0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const button=e.target?.closest?.('button[data-gdd-drive]');if(!button)return;
  const raw=button.getAttribute('data-gdd-drive');if(!drivePreview(raw))return;
  e.preventDefault();e.stopPropagation();open(raw,button);
 },true);
}
 globalThis.GDDTextLinks=Object.freeze({html,drivePreview});
 installReader();
})();
