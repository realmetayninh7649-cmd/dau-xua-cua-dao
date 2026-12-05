import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';

const BASE='https://dauxuacuadao.info.vn';
const browser=await chromium.launch({headless:true,
 executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
 args:['--no-sandbox','--disable-dev-shm-usage']});
const minimum={people:50,posts:17,documents:21,media:13,videos:8,
 obituaries:2,gdd_memorials:5,gdd_audio_programs:2,
 gdd_calendar_memorials:0,gallery:615,placements:8};
const errors=[];
const kinds=Object.keys(minimum);
const api='https://gdd-d1-api-staging.realmetayninh7649.workers.dev';
async function directRows(kind){const rows=[];for(let offset=0;offset<=5000;offset+=100){const res=await fetch(api+'/api/v1/public/'+kind+'?limit=100&offset='+offset,{headers:{Origin:BASE}});assert.ok(res.ok,'D1 public API '+kind);const data=await res.json();assert.ok(Array.isArray(data.data));if(!['gallery','placements'].includes(kind))assert.ok(data.data.every(r=>r.published===true),'unpublished row '+kind);rows.push(...data.data);if(data.data.length<100)return rows}throw Error('D1 pagination incomplete '+kind)}
async function waitRelease(){for(let i=0;i<45;i++){try{const r=await fetch(BASE+'/?dxcd_release=20261205-heritage',{cache:'no-store'});const body=await r.text();if(r.ok&&body.includes('dxcd-heritage.css')&&!body.includes('GDD_MAINTENANCE_BEGIN'))return}catch{}await new Promise(r=>setTimeout(r,4000))}throw Error('Public release not yet confirmed');}
await waitRelease();
const current=Object.fromEntries(await Promise.all(kinds.map(async k=>[k,(await directRows(k)).length])));
console.log('CURRENT_PUBLIC_COUNTS='+JSON.stringify(current));
try{
 await fs.mkdir('/tmp/gdd-production-site-smoke',{recursive:true});
 for(const [name,width,height] of [['desktop',1280,900],['iphone',390,844]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push({view:name,message:String(e.message).slice(0,120)}));
  await page.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>{
    const banner=document.getElementById('mode-banner');
    return banner&&banner.hidden&&window.GDDPublicReadOnly
      &&(document.getElementById('people-grid')?.children.length||0)>0;
  },{timeout:35000});
  const result=await page.evaluate(async()=>{
    const archive=await window.GDDPublicReadOnly.load();
    return {
      backend:archive.backend,
      counts:Object.fromEntries(['people','posts','documents','media','videos','obituaries',
        'gdd_memorials','gdd_audio_programs','gdd_calendar_memorials','gallery','placements']
         .map(k=>[k,archive[k]?.length??-1])),
      loginHidden:document.getElementById('admin-login-area')?.hidden,
      editorHidden:document.getElementById('admin-editor-area')?.hidden,
      publishedOnly:archive.people.every(p=>p.published===true),
      cards:document.getElementById('people-grid')?.children.length,
      docWidth:document.documentElement.scrollWidth,
      viewport:innerWidth
    };
  });
  assert.equal(result.backend,'d1','live backend is not D1');
  for(const [kind,n] of Object.entries(current)){
   assert.equal(result.counts[kind],n,'live public count mismatch against current D1 in '+kind);
   assert.ok(n>=minimum[kind],'current count below original published baseline in '+kind);
  }
  assert.equal(result.loginHidden,true);
  assert.equal(result.editorHidden,true);
  assert.ok(result.publishedOnly);
  assert.ok(result.cards>0,'public cards missing');
  assert.ok(result.docWidth<=result.viewport+3,'page overflows viewport');
  await page.waitForFunction(()=>['gdd-online-count','gdd-total-visits','gdd-total-downloads']
    .every(id=>{const el=document.getElementById(id);
      return el&&/^[0-9.]+$/.test(el.textContent.trim())}),null,{timeout:28000});
  const live=await page.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('#gdd-directory .gdd-preview-thumb img')];
    imgs.forEach(img=>{img.loading='eager'});
    const loaded=await Promise.all(imgs.map(img=>Promise.race([
      img.decode().then(()=>img.naturalWidth>0).catch(()=>false),
      new Promise(resolve=>setTimeout(()=>resolve(false),10000))
    ])));
    const counters=Object.fromEntries(['gdd-online-count','gdd-total-visits','gdd-total-downloads']
      .map(id=>[id,document.getElementById(id)?.textContent.trim()]));
    return {images:imgs.length,loaded:loaded.filter(Boolean).length,
      broken:loaded.filter(x=>!x).length,counters};
  });
  assert.ok(live.images>=10,'Insufficient public preview images');
  assert.ok(live.loaded>=10,'Most public R2 images must render');
  console.log('PRODUCTION_R2_COVERS_D1_STATS_'+name.toUpperCase()+'=PASS '+JSON.stringify(live));
  await page.screenshot({path:'/tmp/gdd-production-site-smoke/'+name+'.png',fullPage:false});
  console.log('PRODUCTION_D1_WEBSITE_UI_'+name.toUpperCase()+'=PASS',JSON.stringify(result));
  assert.equal(await page.locator('#admin-open').isVisible(),false,'public editor remains private');
  assert.equal(await page.locator('#admin-open').isDisabled(),true,'public editor remains disabled');
  await page.locator('#dx-heritage-title').waitFor({state:'visible',timeout:15000});
  await page.locator('a[href="#lich-su-ban-dao-su"]').click();
  await page.locator('#lich-su-ban-dao-su').waitFor({state:'visible'});
  await page.locator('a[href="#hinh-anh-ban-dao-su"]').click();
  await page.locator('#hinh-anh-ban-dao-su').waitFor({state:'visible'});
  await page.goto(BASE+'/#chuc-sac',{waitUntil:'domcontentloaded'});
  await page.locator('#people-search').waitFor({state:'visible'});
  await page.goto(BASE+'/#hinh-anh',{waitUntil:'domcontentloaded'});
  await page.locator('#gallery-grid').waitFor({state:'visible'});
  console.log('PRODUCTION_HERITAGE_AND_ORIGINAL_ROUTES_'+name.toUpperCase()+'=PASS');
  await page.close();
 }
 const page=await browser.newPage();
 for(const path of ['/r2-xem.html','/bien-khao/index.html',
   '/ho-so/duc-quyen-giao-tong-le-van-trung-0zks4j.html']){
   const response=await page.goto(BASE+path,{waitUntil:'domcontentloaded',timeout:40000});
   assert.equal(response?.status(),200,'Staging direct deep link failure '+path);
   console.log('LIVE_SITE_DEEP_LINK=PASS '+path);
 }
 await page.close();
 console.log('LIVE_PAGE_SCRIPT_ERRORS='+errors.length);
 assert.equal(errors.length,0,'Public website has unhandled script errors');
 for(const issue of errors.slice(0,12))console.log('LIVE_PUBLIC_PAGEERROR_DETAIL='+JSON.stringify(issue));
 console.log('MAIN_PRODUCTION_REOPENED_D1_PUBLIC=TRUE');
}finally{await browser.close()}
