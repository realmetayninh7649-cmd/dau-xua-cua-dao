// Diagnostic only: does not issue or store any user evidence.
import {createHash,randomBytes,X509Certificate} from 'node:crypto';
import {OPEN_PIN,verifyOpen} from './open-tsa-verify.mjs';
import {mkdtemp,writeFile,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile),CA='https://open-tsa.eu/certs/ca.crt',CHAIN='https://open-tsa.eu/certs/fullchain.pem',TSA='https://tsr.open-tsa.eu';
async function limited(url,stage,init={}){
 const r=await fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok){if(r.body)await r.body.cancel().catch(()=>{});throw Object.assign(Error(stage+' HTTP '+r.status),{stage,http:r.status});}
 if(!r.body)throw Error(stage+' EMPTY_BODY');
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>131072){await reader.cancel();throw Error(stage+' TOO_LARGE');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return {data:Buffer.concat(chunks),type:String(r.headers.get('content-type')||'').split(';')[0].toLowerCase()};
}
export async function openTsaTest(){
 let stage='ca-download',dir;
 try{
  const [a,b]=await Promise.all([limited(CA,'ca-download'),limited(CHAIN,'chain-download')]);
  stage='certificate-parse';
  const root=new X509Certificate(a.data);
  if(!root.ca||!root.checkIssued(root)||!root.verify(root.publicKey))throw Error('ROOT_NOT_SELF_SIGNED_CA');
  const chain=b.data.toString('utf8');if(!/-----BEGIN CERTIFICATE-----/.test(chain))throw Error('CHAIN_NOT_PEM');
  const rootFingerprint=root.fingerprint256;if(rootFingerprint.replace(/:/g,'').toLowerCase()!==OPEN_PIN)throw Error('OPEN_CA_PIN_MISMATCH');
  const hash=createHash('sha256').update('DXCD Open TSA synthetic diagnostic v1.27\n').digest();
  const nonce=randomBytes(16);nonce[0]=(nonce[0]&127)||1;
  const q=Buffer.concat([Buffer.from('304b0201013031300d060960864801650304020105000420','hex'),hash,Buffer.from('0210','hex'),nonce,Buffer.from('0101ff','hex')]);
  stage='timestamp-request';const x=await limited(TSA,stage,{method:'POST',headers:{'Content-Type':'application/timestamp-query','Accept':'application/timestamp-reply'},body:q});
  if(x.type!=='application/timestamp-reply')throw Error('UNEXPECTED_CONTENT_TYPE');
  stage='verify-signature-chain';dir=await mkdtemp(join(tmpdir(),'dxcd-opentsa-'));
  const files={ca:join(dir,'root.pem'),chain:join(dir,'chain.pem'),q:join(dir,'sample.tsq'),r:join(dir,'sample.tsr')};
  await Promise.all([writeFile(files.ca,root.toString(),{mode:0o600}),writeFile(files.chain,chain,{mode:0o600}),writeFile(files.q,q,{mode:0o600}),writeFile(files.r,x.data,{mode:0o600})]);
  const emptyCA=join(dir,'empty-ca');await mkdir(emptyCA,{mode:0o700});
  const env={...process.env,SSL_CERT_FILE:files.ca,SSL_CERT_DIR:emptyCA};
  const help=await exec('openssl',['ts','-help'],{timeout:4000,maxBuffer:32768,env});
  const opts=['ts','-verify','-in',files.r,'-queryfile',files.q,'-CAfile',files.ca,'-CApath',emptyCA,'-untrusted',files.chain];
  if(/(?:^|\s)-CAstore\s/m.test(help.stdout+'\n'+help.stderr))opts.push('-CAstore',files.ca);
  const result=await exec('openssl',opts,{timeout:8000,maxBuffer:32768,env});
  if(!/Verification:\s*OK/.test(result.stdout))throw Error('VERIFY_NOT_OK');
  stage='verify-production-path';await verifyOpen(x.data,hash.toString('hex'),q);await verifyOpen(x.data,hash.toString('hex'));
  return {ok:true,stage:'verified-pinned-ca-query-and-digest',rootFingerprint,rootSubject:root.subject.slice(0,400),rootValidTo:root.validTo,bytes:x.data.length,testedAt:new Date().toISOString(),productionEnabled:false};
 }catch(e){
  const code=e?.cause?.code||e?.code||e?.name||'UNKNOWN';
  return {ok:false,stage:e.stage||stage,code:String(code).slice(0,64),http:Number.isInteger(e.http)?e.http:undefined,detail:String(e.stderr||e.message||'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\/tmp\/dxcd-opentsa-[A-Za-z0-9]+/g,'[temp]').slice(0,300),testedAt:new Date().toISOString(),productionEnabled:false};
 }finally{if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
