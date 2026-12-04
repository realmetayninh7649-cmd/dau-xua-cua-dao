/* Fixed version 3-L QR, byte mode, mask 0. URL only; not an ownership attestation. */
(function(root){'use strict';
function qr(value){const a=Array.from(value,c=>c.charCodeAt(0));if(a.some(c=>c>127)||a.length>53)throw Error('QR URL too long');const bits=[];function append(n,k){for(let i=k-1;i>=0;i--)bits.push(n>>>i&1);}append(4,4);append(a.length,8);a.forEach(b=>append(b,8));append(0,Math.min(4,440-bits.length));while(bits.length%8)bits.push(0);const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((n,b)=>n*2+b,0));for(let i=0;data.length<55;i++)data.push(i%2?17:236);
function mul(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x;}return z;}
const gen=Array(15).fill(0);gen[14]=1;let r=1;for(let i=0;i<15;i++){for(let j=0;j<15;j++){gen[j]=mul(gen[j],r);if(j<14)gen[j]^=gen[j+1];}r=mul(r,2);}const ecc=Array(15).fill(0);for(const b of data){const f=b^ecc.shift();ecc.push(0);for(let i=0;i<15;i++)ecc[i]^=mul(gen[i],f);}const bytes=data.concat(ecc);
const n=29,m=Array.from({length:n},()=>Array(n).fill(false)),reserved=Array.from({length:n},()=>Array(n).fill(false));
function set(x,y,b){if(x>=0&&x<n&&y>=0&&y<n){m[y][x]=!!b;reserved[y][x]=true;}}
for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
for(const [cx,cy] of [[3,3],[25,3],[3,25]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const d=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,d!==2&&d!==4);}
for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)set(22+x,22+y,Math.max(Math.abs(x),Math.abs(y))!==1);
const fmt=0x77c4,bit=i=>(fmt>>>i)&1;for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));for(let i=0;i<8;i++)set(n-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,n-15+i,bit(i));set(8,n-8,true);
let index=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let vert=0;vert<n;vert++){const y=((right+1)&2)===0?n-1-vert:vert;for(let j=0;j<2;j++){const x=right-j;if(reserved[y][x])continue;const b=index<bytes.length*8?((bytes[index>>>3]>>>(7-(index&7)))&1):0;index++;m[y][x]=!!(b^((x+y)%2===0));}}}return m;}
root.DXCDQR={qr};
})(typeof window==='undefined'?globalThis:window);