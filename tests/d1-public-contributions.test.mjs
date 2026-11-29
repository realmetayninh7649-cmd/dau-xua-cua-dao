import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../workers/gdd-d1/src/worker.mjs';
const BASE='https://gdd-d1-api-staging.realmetayninh7649.workers.dev';
const ORIGIN='https://dauxuacuadao.info.vn';
const saved=[],queries=[],inserted=[];
const profile={id:'12345678-1234-4123-8123-123456789012',full_name:'THÁI ĐỐI THANH',archive_code:'CS-CTD.GS-00028',slug:'thai-doi-thanh'};
let rateOK=true,pending=0,recent=0,failDB=false;
const bucket={put:async(key,body,options)=>{
 assert.match(key,/^contributions\/pending\/[a-f\d-]{36}\/attachment(?:-(?:[2-9]|10))?\.(jpg|png|webp|pdf)$/);
 assert.equal(options.customMetadata.published,'false');
 assert.match(options.httpMetadata.cacheControl,/private/);
 saved.push({key,body,options});return {etag:'fake'};
}};
const db={prepare(sql){
 queries.push(sql);
 return {
  first:async()=>({n:sql.includes("status='pending'")?pending:recent}),
  bind(...args){return {
   first:async()=>sql.includes('FROM people WHERE id=')?(args[0]===profile.id?profile:null):({n:recent}),
   run:async()=>{if(failDB)throw Error('synthetic database error');if(sql.startsWith('INSERT INTO submissions'))inserted.push(args);return {success:true,meta:{changes:1}}}
  }}
 };
}};
const env={DB:db,SUBMISSIONS_BUCKET:bucket,
 CONTRIBUTION_RATE:{limit:async()=>({success:rateOK})}};
function form({withFile=false,website='',category='Hình ảnh',consent='on'}={}){
 const f=new FormData();
 const fields={sender_name:'Nguyễn Văn Thử',sender_email:'sample@example.invalid',category,
   title:'Tư liệu kiểm thử không công bố',description:'Tư liệu này dùng để thử tiếp nhận.',
   source:'Gia tộc',source_url:'https://example.org/reference',website,consent};
 for(const [k,v] of Object.entries(fields))f.set(k,v);
 if(withFile)f.set('attachment',new Blob([Uint8Array.from([0x25,0x50,0x44,0x46,0x2d,0x30,0x2e,0x31])],
  {type:'application/pdf'}),'test.pdf');
 return f;
}
async function call(formData,{origin=ORIGIN,method='POST',testEnv=env}={}){
 const r=await worker.fetch(new Request(BASE+'/api/v1/contributions',{
  method,headers:{Origin:origin,'CF-Connecting-IP':'198.51.100.7'},
  body:method==='POST'?formData:undefined
 }),testEnv,{});
 return {status:r.status,body:await r.json(),headers:r.headers};
}
test('rejects cross-site, unauthorized and disabled-rate contribution requests',async()=>{
 const count=saved.length;
 assert.equal((await call(form(),{origin:'https://evil.invalid'})).status,403);
 assert.equal((await call(form(),{testEnv:{DB:db,SUBMISSIONS_BUCKET:bucket}})).status,503);
 rateOK=false;
 assert.equal((await call(form())).status,429);
 rateOK=true;
 assert.equal(saved.length,count);
});
test('private text-only submission goes only to non-public D1 submissions inbox',async()=>{
 queries.length=0;
 const r=await call(form());
 assert.equal(r.status,201);
 assert.equal(r.body.accepted,true);
 assert.equal(r.body.private,true);
 assert.equal(r.body.attachment_saved,false);
 assert.match(r.body.reference,/^[a-f\d-]{36}$/);
 assert.equal(r.headers.get('Access-Control-Allow-Origin'),ORIGIN);
 assert.ok(queries.some(x=>x.startsWith('INSERT INTO submissions(')));
 assert.ok(queries.every(x=>!x.startsWith('SELECT * FROM submissions')));
 assert.equal((await worker.fetch(new Request(BASE+'/api/v1/public/submissions'),env,{})).status,404);
});
test('private PDF upload stored under unlisted R2 prefix, not published',async()=>{
 const old=saved.length;
 const r=await call(form({withFile:true}));
 assert.equal(r.status,201);
 assert.equal(r.body.attachment_saved,true);
 assert.equal(saved.length,old+1);
 assert.equal(r.body.private,true);
 assert.ok(!JSON.stringify(r.body).includes('contributions/pending'));
});
test('honeypot and inbox capacity block storage',async()=>{
 const old=saved.length;
 assert.equal((await call(form({website:'https://spam.invalid'}))).status,202);
 pending=100;
 assert.equal((await call(form())).status,429);
 pending=0;recent=20;
 assert.equal((await call(form())).status,429);
 recent=0;
 assert.equal(saved.length,old);
});
test('D1 insert failure cannot delete private original and never confirms receipt',async()=>{
 failDB=true;
 const old=saved.length;
 const r=await call(form({withFile:true}));
 assert.equal(r.status,503);
 assert.equal(r.body.original_kept_private,true);
 assert.equal(saved.length,old+1);
 failDB=false;
});
test('malformed input has no R2 write, and GET cannot expose inbox',async()=>{
 const before=saved.length;
 assert.equal((await call(form({category:'admin_users'}))).status,400);
 assert.equal((await call(form({consent:'no'}))).status,400);
 assert.equal((await call(undefined,{method:'GET'})).status,405);
 assert.equal(saved.length,before);
});

test('targeted professor contribution validates published profile and stores private canonical context',async()=>{
 const f=form({category:'Hồ sơ Chức sắc'});f.set('profile_id',profile.id);f.set('profile_relation','Thân nhơn');
 assert.equal((await call(f)).status,201);
 const desc=inserted.at(-1)[5];assert.match(desc,/HỒ SƠ ĐƯỢC BỔ SUNG: THÁI ĐỐI THANH/);assert.match(desc,/Mã định danh: CS-CTD.GS-00028/);assert.ok(desc.includes(profile.id));assert.match(desc,/Mối liên hệ: Thân nhơn/);
 f.set('profile_id','12345678-1234-4123-8123-123456789013');assert.equal((await call(f)).status,404);
 f.set('profile_id','invalid');assert.equal((await call(f)).status,400);
});

test('targeted contribution may use phone only, general inbox still requires email',async()=>{
 const f=form({category:'Hồ sơ Chức sắc'});f.set('profile_id',profile.id);f.set('sender_email','');f.set('profile_phone','0901234567');
 assert.equal((await call(f)).status,201);assert.match(inserted.at(-1)[5],/Điện thoại liên hệ: 0901234567/);
 f.set('profile_phone','abc');assert.equal((await call(f)).status,400);
 f.delete('profile_id');f.set('profile_phone','0901234567');assert.equal((await call(f)).status,400);
});

test('multiple private attachments are validated before writing and indexed in one submission',async()=>{
 const f=form({withFile:true});f.append('attachment',new Blob([Uint8Array.from([255,216,255,1])],{type:'image/jpeg'}),'a.jpg');f.append('attachment',new Blob([Uint8Array.from([255,216,255,2])],{type:'image/jpeg'}),'b.jpg');
 const before=saved.length,r=await call(f);assert.equal(r.status,201);assert.equal(r.body.attachment_count,3);assert.equal(saved.length,before+3);
 const paths=JSON.parse(inserted.at(-1)[8]);assert.deepEqual(paths,saved.slice(before).map(x=>x.key));assert.match(paths[1],/attachment-2.jpg$/);
 const invalid=form({withFile:true});invalid.append('attachment',new Blob(['bad'],{type:'image/jpeg'}),'bad.jpg');
 assert.equal((await call(invalid)).status,422);assert.equal(saved.length,before+3);
 const excess=form();for(let i=0;i<11;i++)excess.append('attachment',new Blob([Uint8Array.from([255,216,255])],{type:'image/jpeg'}),'a.jpg');
 assert.equal((await call(excess)).status,400);assert.equal(saved.length,before+3);
});
