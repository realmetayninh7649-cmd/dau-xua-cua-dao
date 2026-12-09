// Open TSA technical verification. Trust anchor pinned from the successful HTTPS diagnostic.
import {X509Certificate} from 'node:crypto';
import {mkdtemp,writeFile,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
export const OPEN_PIN='e45a75cb526087638107d4a3e9535b51145efddf88c5cabea9b09e0ab439af95';
let cache=null,loading=null;
async function cert(url){const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok||!r.body)throw Error('CA_DOWNLOAD_FAILED');const rd=r.body.getReader(),chunks=[];let size=0;try{while(true){const {done,value}=await rd.read();if(done)break;size+=value.length;if(size>65536){await rd.cancel();throw Error('CA_TOO_LARGE');}chunks.push(Buffer.from(value));}}finally{rd.releaseLock();}return Buffer.concat(chunks);}
async function trust(){if(cache&&Date.now()-cache.at<3600000)return cache;if(loading)return loading;loading=(async()=>{const [a,b]=await Promise.all([cert('https://open-tsa.eu/certs/ca.crt'),cert('https://open-tsa.eu/certs/fullchain.pem')]);const root=new X509Certificate(a),pin=root.fingerprint256.replace(/:/g,'').toLowerCase();if(pin!==OPEN_PIN||!root.ca||!root.checkIssued(root)||!root.verify(root.publicKey))throw Error('OPEN_CA_PIN_MISMATCH');const chain=b.toString('utf8');if(!chain.includes('-----BEGIN CERTIFICATE-----'))throw Error('CHAIN_NOT_PEM');return cache={ca:root.toString(),chain,at:Date.now()};})();try{return await loading;}finally{loading=null;}}
export async function verifyOpen(response,digest,query=null){
 if(!Buffer.isBuffer(response)||response.length<8||response.length>131072||!/^[a-f0-9]{64}$/.test(digest))throw Error('INVALID_PROOF');
 if(query&&(!Buffer.isBuffer(query)||query.length!==77||query.subarray(24,56).toString('hex')!==digest))throw Error('QUERY_HASH_MISMATCH');
 const {ca,chain}=await trust();const dir=await mkdtemp(join(tmpdir(),'dxcd-open-'));
 try{const a=join(dir,'root.pem'),b=join(dir,'chain.pem'),r=join(dir,'response.tsr'),q=join(dir,'query.tsq'),empty=join(dir,'empty');
 await Promise.all([writeFile(a,ca,{mode:0o600}),writeFile(b,chain,{mode:0o600}),writeFile(r,response,{mode:0o600}),mkdir(empty,{mode:0o700}),...(query?[writeFile(q,query,{mode:0o600})]:[])]);
 const env={...process.env,SSL_CERT_FILE:a,SSL_CERT_DIR:empty};
 const help=await exec('openssl',['ts','-help'],{timeout:4000,maxBuffer:32768,env});
 const args=['ts','-verify','-in',r,...(query?['-queryfile',q]:['-digest',digest]),'-CAfile',a,'-CApath',empty,'-untrusted',b];
 if(/(?:^|\s)-CAstore\s/m.test(help.stdout+'\n'+help.stderr))args.push('-CAstore',a);
 const v=await exec('openssl',args,{timeout:8000,maxBuffer:32768,env});
 if(!/Verification:\s*OK/.test(v.stdout))throw Error('OPEN_VERIFY_FAILED');
 return {ok:true,provider:'Open TSA',certificatePin:OPEN_PIN,caPem:ca,chainPem:chain};
 }finally{await rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
