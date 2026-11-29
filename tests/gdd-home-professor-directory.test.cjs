const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {Script}=require('node:vm');
test('homepage short professor directory is independent of rotating full-profile cards',()=>{
 const source=readFileSync('gdd-people-organizer.js','utf8');
 new Script(source);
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
 const context={document:{querySelector:()=>box},s:{ready:true},sorted:()=>rows,homeBranches:['Cửu Trùng Đài'],homeRotationTick:0,homeProfessorExpanded:false,norm:x=>String(x||'').toLowerCase(),isProfessor:x=>x.rank==='Giáo Sư',isQuick:x=>String(x.summary||'').startsWith('HỒ SƠ GIÁO SƯ RÚT GỌN'),safeURL:x=>x||'',esc:x=>String(x??'')};
 new Script(source.slice(start,end)+'\nrenderHomepagePreview();').runInNewContext(context);
 const [large,names]=box.innerHTML.split('class="gdd-home-professor-directory"');
 assert.match(large,/data-id="full"/);assert.match(large,/data-id="other"/);
 assert.doesNotMatch(large,/data-id="short"|grave\.jpg/);
 assert.match(names,/data-id="short"/);assert.match(names,/THƯỢNG LƯU THANH/);
 assert.doesNotMatch(names,/<img|BẢN NHÁP|HỒ SƠ GIÁO SƯ RÚT GỌN/);
});
