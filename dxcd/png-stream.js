/* Streaming RGB/RGBA PNG export: keep alpha when present. */
(function(root){'use strict';
const table=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function chunk(type,data){const out=new Uint8Array(data.length+12),dv=new DataView(out.buffer);dv.setUint32(0,data.length);for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);out.set(data,8);let crc=0xffffffff;for(let i=4;i<out.length-4;i++)crc=(crc>>>8)^table[(crc^out[i])&255];dv.setUint32(out.length-4,(crc^0xffffffff)>>>0);return out;}
function create(w,h,alpha=false){const channels=alpha?4:3;if(typeof CompressionStream!=='function')throw Error('Safari chưa hỗ trợ xuất PNG theo dải. Hãy cập nhật iOS.');
 const header=new Uint8Array(13),dv=new DataView(header.buffer);dv.setUint32(0,w);dv.setUint32(4,h);header[8]=8;header[9]=alpha?6:2;
 const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('sRGB',new Uint8Array([0]))],stream=new CompressionStream('deflate'),writer=stream.writable.getWriter(),reader=stream.readable.getReader();
 let rows=0;const collect=(async()=>{try{for(;;){const v=await reader.read();if(v.done)break;parts.push(chunk('IDAT',v.value));}}finally{reader.releaseLock();}})();collect.catch(()=>{});
 async function write(data){if(data.length%(4*w)!==0)throw Error('Dữ liệu PNG không đúng.');const n=data.length/(4*w),stride=w*channels+1,buf=new Uint8Array(n*stride);for(let y=0;y<n;y++){const off=y*stride;buf[off]=1;let R=0,G=0,B=0,A=0;for(let x=0;x<w;x++){const i=(y*w+x)*4,j=off+1+x*channels,r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];buf[j]=r-R;buf[j+1]=g-G;buf[j+2]=b-B;if(alpha)buf[j+3]=a-A;R=r;G=g;B=b;A=a;}}await writer.write(buf);rows+=n;}
 async function finish(){if(rows!==h)throw Error('Thiếu dòng ảnh.');await writer.close();await collect;parts.push(chunk('IEND',new Uint8Array(0)));return new Blob(parts,{type:'image/png'});}
 async function abort(){try{await writer.abort();}catch(_){}try{await collect;}catch(_){}}
 return {write,finish,abort};
}
root.DXCDPng={create,chunk};
})(window);