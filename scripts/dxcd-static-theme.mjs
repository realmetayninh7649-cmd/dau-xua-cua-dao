/* Appearance-only migration. Never fetch, regenerate, delete or change an article body. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
export const STATIC_THEME_LINK='<link rel="stylesheet" href="/dxcd-static-heritage.css?v=20261205-02">';
const STYLE=/<link rel="stylesheet" href="\/dxcd-static-heritage\.css\?v=[a-z0-9-]+">/g;
export function withoutTheme(html){return html.replace(STYLE,'')}
export function addStaticTheme(html){
 const original=withoutTheme(html);
 if(!/<\/head>/i.test(original))throw Error('Missing HTML head');
 const result=original.replace(/<\/head>/i,STATIC_THEME_LINK+'$&');
 if(withoutTheme(result)!==original)throw Error('Non-theme HTML changed');
 return result;
}
function digest(s){return crypto.createHash('sha256').update(s).digest('hex')}
export function applyStaticTheme(root=process.cwd(),{check=false}={}){
 const counts={};const before=[],after=[];let changed=0;
 // First validate every target; no writes until the whole set has passed.
 const jobs=[];
 for(const dir of ['ho-so','bien-khao']){
  const folder=path.join(root,dir);counts[dir]=0;
  for(const item of fs.readdirSync(folder,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
   if(!item.isFile()||!item.name.endsWith('.html'))continue;
   const rel=dir+'/'+item.name,filename=path.join(root,rel);
   const html=fs.readFileSync(filename,'utf8');
   if(!html.includes('<link rel="canonical" href="https://dauxuacuadao.info.vn/'+dir+'/')||!/<\/body>/i.test(html))throw Error('Unexpected page: '+rel);
   const next=addStaticTheme(html);counts[dir]++;
   before.push(rel+':'+digest(withoutTheme(html)));after.push(rel+':'+digest(withoutTheme(next)));
   if(next!==html){changed++;jobs.push({filename,next})}
  }
 }
 if(before.join('\n')!==after.join('\n'))throw Error('Article integrity mismatch');
 if(counts['ho-so']<45||counts['bien-khao']<15)throw Error('Unexpected incomplete archive');
 if(check&&changed)throw Error('Missing current theme on '+changed+' pages');
 if(!check)for(const {filename,next} of jobs)fs.writeFileSync(filename,next,'utf8');
 const result={counts,total:before.length,changed,contentDigest:digest(before.join('\n'))};
 console.log('DXCD_STATIC_THEME='+JSON.stringify(result));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)applyStaticTheme(process.cwd(),{check:process.argv.includes('--check')});
