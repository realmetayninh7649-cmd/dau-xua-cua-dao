const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let click,created=0;const context={URL,URLSearchParams,document:{addEventListener:(event,fn)=>{if(event==='click')click=fn},createElement(){created++;throw Error('Unexpected eager DOM creation')}}};
vm.createContext(context);vm.runInContext(fs.readFileSync('gdd-text-links.js','utf8'),context);
const {html,drivePreview}=context.GDDTextLinks;
const cases=[
['https://drive.google.com/file/d/abcDE_123/view?usp=sharing&resourcekey=0-foo','https://drive.google.com/file/d/abcDE_123/preview?resourcekey=0-foo'],
['https://drive.google.com/open?id=abcDE_123','https://drive.google.com/file/d/abcDE_123/preview'],
['https://drive.google.com/uc?id=abcDE_123&export=download','https://drive.google.com/file/d/abcDE_123/preview'],
['https://docs.google.com/document/d/abcDE_123/edit','https://docs.google.com/document/d/abcDE_123/preview'],
['https://docs.google.com/spreadsheets/d/abcDE_123/edit#gid=123','https://docs.google.com/spreadsheets/d/abcDE_123/preview?gid=123'],
['https://docs.google.com/presentation/d/abcDE_123/edit','https://docs.google.com/presentation/d/abcDE_123/embed'],
['https://docs.google.com/document/d/e/abcDE_123/pub','https://docs.google.com/document/d/e/abcDE_123/pub?embedded=true'],
['https://docs.google.com/spreadsheets/d/e/abcDE_123/pubhtml?gid=0','https://docs.google.com/spreadsheets/d/e/abcDE_123/pubhtml?widget=true&headers=false&gid=0'],
['https://docs.google.com/presentation/d/e/abcDE_123/pub','https://docs.google.com/presentation/d/e/abcDE_123/embed'],
['https://drive.google.com/drive/folders/abcDE_123',null],
['https://drive.google.com.evil.example/file/d/abcDE_123/view',null],
['https://evil.example/?url=https://drive.google.com/file/d/abcDE_123/view',null],
['https://x@drive.google.com/file/d/abcDE_123/view',null],
['http://drive.google.com/file/d/abcDE_123/view',null],
['https://drive.google.com:444/file/d/abcDE_123/view',null],
['https://drive.google.com/open?id=abc%2Fdef',null],
['javascript:alert(1)',null],
['https://docs.google.com/forms/d/abcDE_123/edit',null]];
for(const [raw,expected] of cases){assert.equal(drivePreview(raw)?.preview??null,expected,raw);if(expected)assert.equal(drivePreview(raw).original,new URL(raw).href)}
const linked=html('Nguồn: https://drive.google.com/file/d/abcDE_123/view?x=1&resourcekey=0-foo. <script>alert(1)</script>');
assert(linked.includes('Đọc tài liệu trực tiếp'));assert(linked.includes('x=1&amp;resourcekey=0-foo'));assert(!linked.includes('<script>'));assert(!linked.includes('<iframe'));assert.equal(created,0);assert.equal(typeof click,'function');
assert(!html('https://example.org/test').includes('data-gdd-drive'));assert(!html('https://drive.google.com.evil.example/file/d/abcDE_123/view').includes('data-gdd-drive'));assert(html('https://example.org').includes('target="_blank"'));
console.log('PASS: '+cases.length+' URL tests, safe escaping, original links, lazy loading and ordinary links');
