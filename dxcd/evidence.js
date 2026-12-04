/* Independent evidence panel. No key, upload, registry mutation, or synthetic marks. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async f=>hex(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()));
function stats(a,b,acc,w,y0,hh,h){
 if(a.length!==b.length||a.length!==w*hh*4)throw Error('Kích thước dữ liệu không khớp.');
 for(let y=0;y<hh;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,cell=Math.min(63,Math.floor((y0+y)*64/h))*64+Math.min(63,Math.floor(x*64/w));
  acc.samples[cell]++;
  let m=0;for(let c=0;c<4;c++){const d=Math.abs(a[i+c]-b[i+c]);m=Math.max(m,d);if(c<3)acc.squared+=d*d;}
  if(m){acc.changed++;acc.cells[cell]++;acc.max=Math.max(acc.max,m);}
 }
 return acc;
}
function fresh(){return {samples:new Uint32Array(4096),cells:new Uint32Array(4096),changed:0,squared:0,max:0};}
async function decode(f){if(!/^image\/(jpeg|png|webp)$/.test(f.type))throw Error('Chọn ảnh JPG, PNG hoặc WebP.');const u=URL.createObjectURL(f);try{const im=new Image();im.src=u;await im.decode();if(im.naturalWidth*im.naturalHeight>64000000||Math.max(im.naturalWidth,im.naturalHeight)>12000)throw Error('Ảnh vượt giới hạn 64 MP hoặc 12.000 px/cạnh.');return im;}finally{URL.revokeObjectURL(u);}}
function fingerprint(im){const c=document.createElement('canvas');c.width=9;c.height=8;const t=c.getContext('2d',{colorSpace:'srgb'});t.drawImage(im,0,0,9,8);const d=t.getImageData(0,0,9,8).data,L=i=>.299*d[i]+.587*d[i+1]+.114*d[i+2];let bits='';for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=(y*9+x)*4;bits+=L(i)>L(i+4)?'1':'0';}return bits;}
function message(t,error=false){const e=$('evidence-status');e.hidden=!t;e.textContent=t;e.classList.toggle('error',error);}
let active=false,revision=0;
function reset(){revision++;$('evidence-result').hidden=true;$('evidence-map').hidden=true;$('evidence-report').value='';message('');}
for(const id of ['file','evidence-original','evidence-expected'])$(id).addEventListener(id==='evidence-expected'?'input':'change',reset);
function paint(im,a,w,h){const c=$('evidence-canvas'),s=Math.min(1,1000/Math.max(w,h));c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));const t=c.getContext('2d');t.drawImage(im,0,0,c.width,c.height);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=y*64+x;if(!a.cells[i])continue;const fraction=a.cells[i]/a.samples[i];t.fillStyle='rgba(255,'+Math.round(190*(1-fraction))+',0,'+(0.18+0.65*Math.sqrt(fraction))+')';t.fillRect(x*c.width/64,y*c.height/64,c.width/64,c.height/64);}
 $('evidence-map').hidden=false;
}
async function compare(im,ref,w,h,tick){const a=fresh(),c=document.createElement('canvas'),d=document.createElement('canvas');c.width=d.width=w;const x=c.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'}),y=d.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});if(!x||!y)throw Error('Không đủ bộ nhớ.');try{for(let top=0;top<h;){const n=Math.min(128,h-top);c.height=d.height=n;x.imageSmoothingEnabled=y.imageSmoothingEnabled=false;x.drawImage(im,0,top,w,n,0,0,w,n);y.drawImage(ref,0,top,w,n,0,0,w,n);stats(x.getImageData(0,0,w,n).data,y.getImageData(0,0,w,n).data,a,w,top,n,h);top+=n;tick(top/h);await new Promise(r=>setTimeout(r,0));}return a;}finally{c.width=c.height=d.width=d.height=1;}}
$('evidence-run').onclick=async()=>{if(active)return;reset();const stamp=revision,f=$('file').files[0],original=$('evidence-original').files[0],expected=$('evidence-expected').value.trim().toLowerCase();if(!f){message('Chọn ảnh cần kiểm tra ở phía trên.',true);return;}if(expected&&!/^[0-9a-f]{64}$/.test(expected)){message('SHA-256 tham chiếu phải đủ 64 ký tự hex.',true);return;}active=true;$('evidence-run').disabled=true;try{message('Đang tính SHA-256 từ tệp thực tế…');const digest=await hash(f),im=await decode(f),w=im.naturalWidth,h=im.naturalHeight,fp=fingerprint(im);const lines=['DXCD – ĐỐI CHỨNG KỸ THUẬT (v1.7)','Tệp kiểm tra: '+f.name,'Kích thước: '+w+' × '+h+' px','SHA-256: '+digest,'dHash 64 bit: '+fp,'Thời điểm kiểm tra theo đồng hồ thiết bị: '+new Date().toISOString()];
 if(expected)lines.push('SHA-256 tham chiếu: '+expected,'So sánh SHA-256: '+(expected===digest?'TRÙNG KHỚP TỆP CHÍNH XÁC':'KHÔNG TRÙNG TỆP'));
 let a=null;if(original){const [ref,oh]=await Promise.all([decode(original),hash(original)]);lines.push('Tệp tham chiếu: '+original.name,'SHA-256 tham chiếu gốc: '+oh,'Kích thước tham chiếu: '+ref.naturalWidth+' × '+ref.naturalHeight+' px');const rf=fingerprint(ref),distance=Array.from(fp,(b,i)=>b!==rf[i]?1:0).reduce((x,y)=>x+y,0);lines.push('dHash tham chiếu: '+rf,'Khoảng cách dHash: '+distance+'/64 (gợi ý tương đồng, không chứng minh sở hữu)');if(ref.naturalWidth===w&&ref.naturalHeight===h){a=await compare(im,ref,w,h,n=>{if(stamp===revision)message('Đang đo sai khác… '+Math.round(n*100)+'%');});const mse=a.squared/(w*h*3);lines.push('Điểm ảnh RGBA khác: '+a.changed+' / '+w*h+' ('+(100*a.changed/(w*h)).toFixed(4)+'%)','Sai khác kênh lớn nhất: '+a.max+'/255','PSNR RGB: '+(mse?(10*Math.log10(255**2/mse)).toFixed(2)+' dB':'∞ (RGB giống nhau)'),'Bản đồ là sai khác thực giữa hai ảnh đã giải mã sRGB, không khẳng định nguyên nhân.');}else lines.push('Không lập bản đồ điểm ảnh: kích thước khác nhau; không tự resize.');}
 lines.push('Kết luận giới hạn: dữ liệu tự tính, không xác thực danh tính, quyền sở hữu hay thời điểm tạo ảnh; không phải chứng thư bên thứ ba.');if(stamp!==revision)return;$('evidence-report').value=lines.join('\n');$('evidence-result').hidden=false;if(a)paint(im,a,w,h);message('Đã đo xong. Có thể đối chiếu SHA-256 bằng công cụ bên ngoài.');
 }catch(e){if(stamp===revision)message('Không hoàn tất: '+e.message,true);}finally{active=false;$('evidence-run').disabled=false;}};
$('evidence-copy').onclick=async()=>{try{await navigator.clipboard.writeText($('evidence-report').value);message('Đã sao chép kết quả.');}catch(_){$('evidence-report').focus();$('evidence-report').select();message('Hãy sao chép phần văn bản đã chọn.');}};
})();