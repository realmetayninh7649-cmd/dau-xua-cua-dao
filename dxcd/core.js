/* DXCD watermark v1: keyed redundant spatial-frequency QIM. Experimental. */
(function(root){
'use strict';
const N=32, BITS=64, STEP=10;
function order(seed){let x=seed>>>0||1;const a=Array.from({length:N*N},(_,i)=>i);for(let i=a.length-1;i>0;i--){x^=x<<13;x^=x>>>17;x^=x<<5;const j=(x>>>0)%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function basis(n){return Array.from({length:n},(_,i)=>Math.sin(2*Math.PI*(i+.5)/n));}
function process(data,w,h,seed,id){
 if(w<256||h<256)throw Error('Ảnh cần tối thiểu 256 × 256 pixel.');
 if(id!=null&&!/^[0-9a-f]{16}$/i.test(id))throw Error('Mã không hợp lệ.');
 const bits=id==null?null:Array.from(id,c=>parseInt(c,16).toString(2).padStart(4,'0')).join('');
 const votes=Array(BITS).fill(0);let transparent=0;
 const lum=(i)=>.299*data[i]+.587*data[i+1]+.114*data[i+2];
 order(seed).forEach((tile,k)=>{
  const tx=tile%N,ty=Math.floor(tile/N),x0=Math.floor(tx*w/N),x1=Math.floor((tx+1)*w/N),y0=Math.floor(ty*h/N),y1=Math.floor((ty+1)*h/N),xx=basis(x1-x0),yy=basis(y1-y0);
  let p=0,n=0,opaque=true;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*w+x)*4,z=xx[x-x0]*yy[y-y0];if(data[i+3]!==255)opaque=false;p+=lum(i)*z;n+=z*z;}
  if(!opaque){transparent++;return;}
  const coef=p/n, j=k%BITS;
  if(bits===null){const q=Math.round(coef/STEP);votes[j]+=((q%2+2)%2?1:-1);return;}
  const b=Number(bits[j]),target=(2*Math.round((coef/STEP-b)/2)+b)*STEP,delta=target-coef;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*w+x)*4,d=delta*xx[x-x0]*yy[y-y0];for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,Math.round(data[i+c]+d)));}
 });
 let code='';for(let j=0;j<BITS;j+=4)code+=parseInt(votes.slice(j,j+4).map(v=>v>0?'1':'0').join(''),2).toString(16);
 return {code,votes,transparent};
}

/* Row-band processing preserves the original QIM tile layout and legacy codes. */
function createBandProcessor(w,h,seed,id){
 if(w<256||h<256)throw Error('Ảnh cần tối thiểu 256 × 256 pixel.');
 if(id!=null&&!/^[0-9a-f]{16}$/i.test(id))throw Error('Mã không hợp lệ.');
 const bits=id==null?null:Array.from(id,c=>parseInt(c,16).toString(2).padStart(4,'0')).join('');
 const indices=new Array(N*N);order(seed).forEach((tile,k)=>{indices[tile]=k%BITS;});
 const votes=Array(BITS).fill(0);let transparent=0;
 const xb=Array.from({length:N},(_,tx)=>basis(Math.floor((tx+1)*w/N)-Math.floor(tx*w/N)));
 function band(data,ty){
  const bh=Math.floor((ty+1)*h/N)-Math.floor(ty*h/N),yy=basis(bh);
  if(data.length!==w*bh*4)throw Error('Dải ảnh không đúng kích thước.');
  for(let tx=0;tx<N;tx++){
   const x0=Math.floor(tx*w/N),x1=Math.floor((tx+1)*w/N),xx=xb[tx],j=indices[ty*N+tx];let p=0,n=0,opaque=true;
   for(let y=0;y<bh;y++)for(let x=x0;x<x1;x++){const i=(y*w+x)*4,z=xx[x-x0]*yy[y];if(data[i+3]!==255)opaque=false;p+=(.299*data[i]+.587*data[i+1]+.114*data[i+2])*z;n+=z*z;}
   if(!opaque){transparent++;continue;}
   const coef=p/n;
   if(bits===null){const q=Math.round(coef/STEP);votes[j]+=((q%2+2)%2?1:-1);continue;}
   const b=Number(bits[j]),delta=(2*Math.round((coef/STEP-b)/2)+b)*STEP-coef;
   for(let y=0;y<bh;y++)for(let x=x0;x<x1;x++){const i=(y*w+x)*4,d=delta*xx[x-x0]*yy[y];for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,Math.round(data[i+c]+d)));}
  }
 }
 function result(){let code='';for(let j=0;j<BITS;j+=4)code+=parseInt(votes.slice(j,j+4).map(v=>v>0?'1':'0').join(''),2).toString(16);return {code,votes,transparent};}
 return {band,result};
}
root.DXCDWatermark={process,createBandProcessor};
})(typeof window==='undefined'?globalThis:window);
