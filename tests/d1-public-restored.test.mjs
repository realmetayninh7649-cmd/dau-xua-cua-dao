import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../workers/gdd-d1/src/worker.mjs';
import {readFileSync} from 'node:fs';

const config=JSON.parse(readFileSync('workers/gdd-d1/wrangler.jsonc','utf8'));
assert.equal(config.d1_databases[0].database_name,'gdd-dao-su-editor-live-clone-20261124');
const published=Array.from({length:50},(_,i)=>({
 id:String(i+1).padStart(8,'0')+'-0000-4000-8000-000000000001',
 slug:'ho-so-cong-khai-'+i,full_name:'Hồ sơ công khai '+i,published:1,verified:1
}));
const draft={id:'88888888-0000-4000-8000-000000000002',slug:'bi-mat-ban-nhap',
 full_name:'Hồ sơ chưa công bố',published:0,verified:0};
const posts=Array.from({length:17},(_,i)=>({slug:'post-'+i,title:'Bài '+i,published:1}));
let issued=[];
const db={prepare(sql){
 issued.push(sql);
 assert.match(sql,/^SELECT /);
 const bind=(...args)=>({
  first:async()=>{
   if(sql.includes('FROM "people"')&&sql.includes('published=1 AND slug=?'))
      return published.find(r=>r.slug===args[0])||null;
   if(sql.includes('SELECT id FROM "people"'))
      return published.find(r=>r.id===args[0])||null;
   return null;
  },
  all:async()=>{
   let src=sql.includes('FROM "people"')?published:
     sql.includes('FROM "posts"')?posts:[];
   assert.match(sql,/published=1/,'Every public content query must filter published=1');
   if(sql.includes('LIMIT ? OFFSET ?'))src=src.slice(args[1],args[1]+args[0]);
   return {results:src};
  }
 });
 return {bind};
}};
async function call(path,method='GET',ctx={}){
 const res=await worker.fetch(new Request('https://staging.test'+path,{method}),{DB:db},ctx);
 return {status:res.status,body:await res.json()};
}
test('D1 full restore serves only 50 published people, never the two private rows',async()=>{
 issued=[];
 const r=await call('/api/v1/public/people?limit=100');
 assert.equal(r.status,200);
 assert.equal(r.body.data.length,50);
 assert.ok(r.body.data.every(p=>p.published===true));
 assert.equal(r.body.data.some(p=>p.id===draft.id),false);
 assert.ok(issued.every(s=>s.startsWith('SELECT ')));
});
test('unpublished slug is invisible, while published slug is readable',async()=>{
 const hidden=await call('/api/v1/public/people/bi-mat-ban-nhap');
 assert.equal(hidden.status,404);
 const ok=await call('/api/v1/public/people/ho-so-cong-khai-1');
 assert.equal(ok.status,200);
 assert.equal(ok.body.data.published,true);
});
test('private tables and every mutation are unavailable',async()=>{
 for(const path of ['/api/v1/public/admin_users','/api/v1/public/submissions',
 '/api/v1/public/gdd_r2_assets','/api/v1/public/gdd_visit_sessions'])
  assert.equal((await call(path)).status,404);
 for(const method of ['POST','PUT','PATCH','DELETE'])
  assert.equal((await call('/api/v1/public/people',method)).status,405);
});
test('public post listing respects published filter and pagination',async()=>{
 const r=await call('/api/v1/public/posts?limit=100');
 assert.equal(r.body.data.length,17);
 assert.ok(r.body.data.every(p=>p.published===true));
 assert.equal((await call('/api/v1/public/posts?limit=101')).status,400);
});
test('without database binding no records can be served',async()=>{
 const res=await worker.fetch(new Request('https://staging.test/api/v1/public/people'),{},{});
 assert.equal(res.status,503);
});

test('gallery and placement endpoints filter by published parent, never list private orphan records',async()=>{
 const called=[];
 const filteredDb={prepare(sql){
   called.push(sql);
   assert.ok(/^SELECT /.test(sql));
   assert.ok(sql.includes('p.published=1'),'Must check parent publication');
   for(const kind of ['people','posts','media','videos','obituaries','documents'])
     assert.ok(sql.includes("owner_kind='"+kind+"'"),'Missing allowed owner '+kind);
   return {bind:(limit,offset)=>({
     all:async()=>({results:sql.includes('archive_gallery_images')
       ?[{id:'visible-image',owner_kind:'people',owner_id:'published-id',image_url:'https://example.invalid/preview.webp'}]
       :[{owner_kind:'posts',owner_id:'published-id',target_kind:'homepage'}]})
   })};
 }};
 for(const kind of ['gallery','placements']){
   const res=await worker.fetch(new Request('https://staging.test/api/v1/public/'+kind+'?limit=100'),{DB:filteredDb},{});
   assert.equal(res.status,200);
   assert.equal((await res.json()).data.length,1);
 }
 assert.equal(called.length,2);
 assert.equal((await call('/api/v1/public/gallery?limit=101')).status,400);
});

test('attachment download requires explicit permission and published owning record',async()=>{
 const owner='33333333-3333-4333-a333-333333333333',id='11111111-1111-4111-a111-111111111111',asset='22222222-2222-4222-a222-222222222222';
 const key='originals/'+owner+'/'+asset+'/original.pdf',path='/api/v1/public/attachments/posts/'+id+'/'+asset+'/download';
 let allowed=false,publishedParent=true,reads=0,single=false;
 const env={DB:{prepare(sql){
   assert.match(sql,/a\.allow_download=1/);assert.match(sql,/p\.published=1/);assert.match(sql,/a\.role='attachment'/);
   return {bind:(a,k,i)=>({first:async()=>allowed&&publishedParent&&a===asset&&k==='posts'&&i===id?{asset_id:asset,owner_id:owner,original_name:'document.pdf',original_bytes:5,view_source:single?'single_pdf':null}:null})};
 }},SUBMISSIONS_BUCKET:{get:async k=>{reads++;if(k==='meta/'+asset+'.json')return {json:async()=>({id:asset,owner,key,kind:'document',mime:'application/pdf'})};if(k===key)return{size:5,body:'%PDF-'};throw Error('unexpected key')}}};
 const go=(p=path,method='GET')=>worker.fetch(new Request('https://staging.test'+p,{method}),env,{});
 assert.equal((await go()).status,404);assert.equal(reads,0);
 allowed=true;publishedParent=false;assert.equal((await go()).status,404);assert.equal(reads,0);
 publishedParent=true;const r=await go();assert.equal(r.status,200);assert.equal(await r.text(),'%PDF-');assert.match(r.headers.get('Content-Disposition'),/^attachment/);assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 assert.equal((await go(path+'?view=1')).status,404);
 single=true;const inline=await go(path+'?view=1');assert.equal(inline.status,200);assert.match(inline.headers.get('Content-Disposition'),/^inline/);assert.equal(await inline.text(),'%PDF-');
 allowed=false;assert.equal((await go()).status,404);assert.equal((await go(path+'?view=1')).status,404);assert.equal((await go(path,'POST')).status,405);
});


test('approved inline PDF supports byte ranges only after existing permission checks',async()=>{
 const owner='33333333-3333-4333-a333-333333333333',id='11111111-1111-4111-a111-111111111111',asset='22222222-2222-4222-a222-222222222222';
 const key='originals/'+owner+'/'+asset+'/original.pdf';const path='/api/v1/public/attachments/documents/'+id+'/'+asset+'/download?view=1';
 let allowed=true;const env={DB:{prepare(sql){assert.match(sql,/a\.allow_download=1/);assert.match(sql,/p\.published=1/);return {bind:()=>({first:async()=>allowed?{asset_id:asset,owner_id:owner,original_name:'test.pdf',original_bytes:5,view_source:'single_pdf'}:null})}}},SUBMISSIONS_BUCKET:{get:async(k,o)=>k==='meta/'+asset+'.json'?{json:async()=>({id:asset,owner,key,kind:'document',mime:'application/pdf'})}:{size:5,body:o?.range?'%P':'%PDF-'}}};
 const go=(range,origin='https://dauxuacuadao.info.vn')=>worker.fetch(new Request('https://staging.test'+path,{headers:{Range:range,Origin:origin}}),env,{});
 const res=await go('bytes=0-1');assert.equal(res.status,206);assert.equal(res.headers.get('Content-Range'),'bytes 0-1/5');assert.equal(res.headers.get('Access-Control-Allow-Origin'),'https://dauxuacuadao.info.vn');assert.equal(await res.text(),'%P');
 assert.equal((await go('bytes=10-20')).status,416);assert.equal((await go('bytes=0-1','https://other.invalid')).headers.get('Access-Control-Allow-Origin'),null);
 allowed=false;assert.equal((await go('bytes=0-1')).status,404);
});

test('Biên Khảo and Hình Ảnh public access checks reject restricted attachment downloads',async()=>{
 const id='11111111-1111-4111-a111-111111111111',asset='22222222-2222-4222-a222-222222222222';
 for(const kind of ['posts','media']){
  const env={
   RECORD_ACCESS_REQUIRED:'yes',
   DB:{prepare(sql){return {bind:()=>({first:async()=>{assert.match(sql,/gdd_record_access/);return {mode:'protected'}}})}}},
   SUBMISSIONS_BUCKET:{get:async()=>{throw Error('restricted original must not be read')}}
  };
  const res=await worker.fetch(new Request('https://test.invalid/api/v1/public/attachments/'+kind+'/'+id+'/'+asset+'/download'),env,{});
  assert.equal(res.status,404);
 }
});
