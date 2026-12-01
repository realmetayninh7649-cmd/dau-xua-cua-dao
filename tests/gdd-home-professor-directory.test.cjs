const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {Script}=require('node:vm');
test('homepage short professor directory is independent of rotating full-profile cards',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8');
 new Script(source);
 const helperStart=source.indexOf('const professorPhaiOrder=');
 const helperEnd=source.indexOf('  function setRank(value)',helperStart);
 const start=source.indexOf('function renderHomepagePreview(){');
 const end=source.indexOf('  // Bỏ bảng phân loại',start);
 assert.ok(start>=0&&end>start);
 const rows=[
 {id:'short',full_name:'THƯỢNG LƯU THANH',branch:'Cửu Trùng Đài',rank:'Giáo Sư',published:true,summary:'HỒ SƠ GIÁO SƯ RÚT GỌN',image_url:'https://example.invalid/grave.jpg'},
 {id:'full',full_name:'GIÁO SƯ ĐẦY ĐỦ',branch:'Cửu Trùng Đài',rank:'Giáo Sư',published:true,summary:'Tiểu sử',biography:'Công nghiệp'},
 {id:'other',full_name:'PHỐI SƯ',branch:'Cửu Trùng Đài',rank:'Phối Sư',published:true},
 {id:'draft',full_name:'BẢN NHÁP',branch:'Cửu Trùng Đài',rank:'Giáo Sư',published:false,summary:'HỒ SƠ GIÁO SƯ RÚT GỌN'}
 ];
 const box={dataset:{},innerHTML:'',querySelector(){return null}};
 const context={document:{querySelector:()=>box},s:{ready:true},sorted:()=>rows,homeBranches:['Cửu Trùng Đài'],homeRotationTick:0,homeProfessorExpanded:false,norm:x=>String(x||'').toLowerCase(),isProfessor:x=>x.rank==='Giáo Sư',isQuick:x=>['HỒ SƠ GIÁO SƯ RÚT GỌN','HỒ SƠ CHỨC SẮC RÚT GỌN'].includes(String(x.summary||'').split('\n')[0]),safeURL:x=>x||'',esc:x=>String(x??'')};
 new Script(source.slice(helperStart,helperEnd)+'\n'+source.slice(start,end)+'\nrenderHomepagePreview();').runInNewContext(context);
 const [large,names]=box.innerHTML.split('class="gdd-home-professor-directory gdd-home-short-directory"');
 assert.match(large,/3 hồ sơ/);assert.doesNotMatch(large,/\/ 2 hồ sơ/);assert.match(box.innerHTML,/data-gdd-home-agency="Cửu Trùng Đài"/);
 assert.match(large,/data-id="full"/);assert.match(large,/data-id="other"/);
 assert.doesNotMatch(large,/data-id="short"|grave\.jpg/);
 assert.match(names,/data-id="short"/);assert.match(names,/THƯỢNG LƯU THANH/);
 assert.doesNotMatch(names,/<img|BẢN NHÁP|HỒ SƠ GIÁO SƯ RÚT GỌN/);
});

test('professor grouping honors explicitly entered phái and orders Thái, Thượng, Ngọc, Nữ, unknown',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8');
 const start=source.indexOf('const professorPhaiOrder='),end=source.indexOf('  function setRank(value)',start);
 const rows=[{id:'female',gender:'Nữ',full_name:'VÕ HƯƠNG HUÊ'},{id:'ngoc',full_name:'NGỌC KÊ THANH'},{id:'unknown',full_name:'CHƯA RÕ'},{id:'thuong',full_name:'THƯỢNG LƯU THANH'},{id:'thai',full_name:'TRẦN VĂN A',summary:'HỒ SƠ GIÁO SƯ RÚT GỌN\nPhái: Thái'},{id:'explicit',full_name:'NGỌC A',summary:'HỒ SƠ GIÁO SƯ RÚT GỌN\nPhái: Thượng'}];
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim();
 const result=new Script(source.slice(start,end)+'\nJSON.stringify(professorGroups(rows).map(g=>[g.key,g.rows.map(p=>p.id)]))').runInNewContext({rows,norm});
 assert.deepEqual(JSON.parse(result),[['thai',['thai']],['thuong',['explicit','thuong']],['ngoc',['ngoc']],['nu',['female']],['unknown',['unknown']]]);
});

test('professor crown watermark is local, decorative and scoped to the homepage name list',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8');
 const svg=readFileSync('assets/patterns/giao-su-crown-line.svg','utf8');
 assert.match(svg,/<svg[\s\S]*viewBox="0 0 520 480"/);
 assert.match(svg,/stroke="#a48145"/);
 assert.doesNotMatch(svg,/<(?:script|image|foreignObject)\b/);
 assert.ok(source.includes('.gdd-home-professor-directory::before'));
 assert.ok(source.includes('/assets/patterns/giao-su-crown-line.svg'));
 assert.ok(source.includes('opacity:.20;pointer-events:none;z-index:-1'));
 assert.ok(source.includes('background:rgba(255,253,248,.57)'));
});

test('compact professor sheet displays entered age without inventing missing ages',()=>{
 const source=readFileSync('app.js','utf8');
 const a=source.indexOf('function professorSheet(record,visual)'),b=source.indexOf('function openDetail(',a);
 assert.ok(a>=0&&b>a);
 const context={escape:x=>String(x??''),result:null,record:{full_name:'Giáo Sư kiểm thử',summary:'HỒ SƠ GIÁO SƯ RÚT GỌN\nHưởng thọ: 75\nGhi chú: Tư liệu'}};
 new Script(source.slice(a,b)+'\nresult=professorSheet(record,"");').runInNewContext(context);
 assert.match(context.result,/Hưởng thọ: <\/dt><dd>75 tuổi<\/dd>/);
 context.record.summary='HỒ SƠ GIÁO SƯ RÚT GỌN\nGhi chú: Tư liệu';
 new Script(source.slice(a,b)+'\nresult=professorSheet(record,"");').runInNewContext(context);
 assert.doesNotMatch(context.result,/Hưởng thọ/);
});

test('professor contribution invitation uses current record and routes to existing private form',()=>{
 const source=readFileSync('app.js','utf8'),html=readFileSync('index.html','utf8');
 const a=source.indexOf('function professorSheet(record,visual)'),b=source.indexOf('function openDetail(',a);
 const context={escape:x=>String(x??''),result:null,record:{id:'123',full_name:'THÁI ĐỐI THANH',summary:'HỒ SƠ GIÁO SƯ RÚT GỌN'}};
 new Script(source.slice(a,b)+'\nresult=professorSheet(record,"");').runInNewContext(context);
 assert.match(context.result,/data-professor-contribute="123"/);assert.match(context.result,/vị Giáo Sư <strong>THÁI ĐỐI THANH/);
 assert.match(html,/name="profile_id"/);assert.match(html,/name="profile_relation"/);
 assert.match(source,/outgoing\.set\('category','Hồ sơ Chức sắc'\)/);
 new Script(source);
});

test('contribution form accepts multiple files and prepares each image before posting',()=>{
 const source=readFileSync('app.js','utf8'),html=readFileSync('index.html','utf8'),optimizer=readFileSync('gdd-image-optimizer.js','utf8');
 assert.match(html,/name="attachment" type="file" multiple/);
 assert.match(source,/outgoing\.append\('attachment',file,/);
 assert.match(source,/maxUploadBytes:imageBudget/);
 assert.match(source,/attachment_count/);
 assert.match(optimizer,/file\.size<=limit/);
 assert.match(optimizer,/blob\.size<=target/);
 new Script(source);new Script(optimizer);
});

test('phái counts represent the entire published directory, not the two visible names per group',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8');
 const a=source.indexOf('const professorPhaiOrder='),b=source.indexOf('  function setRank(value)',a);
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim();
 const all=[...['Thái','Thượng','Ngọc','Nữ'].flatMap((p,j)=>Array.from({length:j+3},(_,i)=>({id:j+'-'+i,full_name:p+' '+i,summary:'HỒ SƠ GIÁO SƯ RÚT GỌN\nPhái: '+p,published:true})))];
 const ctx={norm,esc:x=>String(x??''),all,result:''};
 new Script(source.slice(a,b)+'\nresult=professorGroupMarkup(professorGroups(all).flatMap(g=>g.rows.slice(0,2)),p=>"<button>"+p.id+"</button>",all);').runInNewContext(ctx);
 assert.deepEqual([...ctx.result.matchAll(/class="gdd-professor-phai-count">(\d+) hồ sơ/g)].map(m=>+m[1]),[3,4,5,6]);
 assert.equal((ctx.result.match(/<button>/g)||[]).length,8);
 assert.ok(source.includes('professorGroupMarkup(visible,sourceMarkup,arr.filter(p=>p.published))'));
});

test('expanded directory supports three agencies, ranked sections and legacy professor records',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8'),app=readFileSync('app.js','utf8');
 const start=source.indexOf('const professorPhaiOrder='),end=source.indexOf('  function setRank(value)',start);
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim();
 const rows=[{id:'1',rank:'Giáo Hữu',full_name:'THÁI A',summary:'HỒ SƠ CHỨC SẮC RÚT GỌN\nPhái: Thái'},{id:'2',rank:'Giáo Sư',full_name:'NGỌC B',summary:'HỒ SƠ GIÁO SƯ RÚT GỌN\nPhái: Ngọc'}];
 const ctx={rows,norm,esc:x=>String(x??''),result:''};
 new Script(source.slice(start,end)+'\nresult=directoryMarkup(rows,"Cửu Trùng Đài",p=>p.id);').runInNewContext(ctx);
 assert.ok(ctx.result.indexOf('GIÁO SƯ')<ctx.result.indexOf('GIÁO HỮU'));
 assert.match(ctx.result,/THÁI GIÁO HỮU/);assert.match(ctx.result,/NGỌC GIÁO SƯ/);assert.equal((ctx.result.match(/<details /g)||[]).length,2);assert.doesNotMatch(ctx.result,/ open>/);
 ctx.rows=[{id:'3',rank:'Đạo Nhơn',full_name:'A'},{id:'4',rank:'Hiền Nhơn',full_name:'B'}];
 const second={rows:ctx.rows,norm,esc:ctx.esc,result:''};
 new Script(source.slice(start,end)+'\nresult=directoryMarkup(rows,"Phước Thiện",p=>p.id);').runInNewContext(second);
 ctx.result=second.result;
 assert.ok(ctx.result.indexOf('HIỀN NHƠN')<ctx.result.indexOf('ĐẠO NHƠN'));assert.doesNotMatch(ctx.result,/CHƯA XÁC ĐỊNH PHÁI/);
 const a=app.indexOf('function professorSheet(record,visual)'),b=app.indexOf('function openDetail(',a);
 const page={escape:x=>String(x??''),record:{rank:'Đạo Nhơn',branch:'Phước Thiện',full_name:'A',summary:'HỒ SƠ CHỨC SẮC RÚT GỌN'},result:''};
 new Script(app.slice(a,b)+'\nresult=professorSheet(record,"");').runInNewContext(page);
 assert.match(page.result,/TIỂU SỬ TÓM TẮT ĐẠO NHƠN/);assert.match(page.result,/vị Đạo Nhơn <strong>A/);
});

test('homepage agency navigation resets old search, selects only the agency and includes all genders',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8');
 const a=source.indexOf('function openHomeAgency(branch)'),b=source.indexOf('  if(preview){',a);
 const branchFilter={options:[{value:'Hiệp Thiên Đài'},{value:'Cửu Trùng Đài'},{value:'Phước Thiện'}],value:'all',dispatchEvent(){}};
 const subgroupFilter={value:'old'},searchInput={value:'old'},location={hash:'#home'};
 const ctx={branchFilter,subgroupFilter,searchInput,location,Event:function(){},selected:null,setSex:x=>ctx.selected=x};
 new Script(source.slice(a,b)+'\nopenHomeAgency("Phước Thiện");').runInNewContext(ctx);
 assert.equal(branchFilter.value,'Phước Thiện');assert.equal(subgroupFilter.value,'all');assert.equal(searchInput.value,'');assert.equal(ctx.selected,'all');assert.equal(location.hash,'#chuc-sac');
 const x=source.indexOf('function matching()'),y=source.indexOf('  const sourceMarkup',x);
 const rows=[{id:'m',branch:'Phước Thiện',gender:'Nam',published:true},{id:'f',branch:'Phước Thiện',gender:'Nữ',published:true},{id:'u',branch:'Phước Thiện',published:true},{id:'other',branch:'Cửu Trùng Đài',published:true},{id:'draft',branch:'Phước Thiện',published:false}];
 const filterCtx={branchFilter,subgroupFilter,searchInput,s:{selectedRank:'all',selectedSex:'all'},norm:x=>String(x||'').toLowerCase(),sorted:()=>rows,result:null};
 new Script(source.slice(x,y)+'\nresult=matching().map(p=>p.id);').runInNewContext(filterCtx);
 assert.deepEqual(Array.from(filterCtx.result),['m','f','u']);
});

test('nameplates are dynamic, escaped and only shown for professors without primary photos',()=>{
 const source=readFileSync('app.js','utf8');
 const a=source.indexOf('function professorSheet(record,visual)'),b=source.indexOf('function openDetail(',a);
 const context={escape:x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),result:null,record:{rank:'Giáo Sư',full_name:'Giáo Sư Thượng Kiên Thanh',summary:'HỒ SƠ GIÁO SƯ RÚT GỌN'}};
 const render=new Script(source.slice(a,b)+'\nresult=professorSheet(record,"<img src=real.jpg>");');
 render.runInNewContext(context);
 assert.match(context.result,/class="gdd-professor-nameplate"/);
 assert.match(context.result,/THƯỢNG KIÊN THANH/);
 assert.match(context.result,/Danh bài minh họa/);
 assert.doesNotMatch(context.result,/<img src=real.jpg>/);
 context.record.full_name='Ngọc Đôi Thanh';render.runInNewContext(context);
 assert.match(context.result,/NGỌC ĐÔI THANH/);assert.doesNotMatch(context.result,/THƯỢNG KIÊN THANH/);
 context.record.image_url='real.jpg';render.runInNewContext(context);
 assert.match(context.result,/<img src=real.jpg>/);assert.doesNotMatch(context.result,/class="gdd-professor-nameplate"/);
 context.record.image_url='';context.record.rank='Phối Sư';render.runInNewContext(context);
 assert.doesNotMatch(context.result,/class="gdd-professor-nameplate"/);
 context.record.rank='Giáo Sư';context.record.full_name='<script>';render.runInNewContext(context);
 assert.doesNotMatch(context.result,/<script>/i);assert.match(context.result,/&lt;SCRIPT&gt;/);
});
