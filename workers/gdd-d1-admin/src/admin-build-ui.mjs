import {ADMIN_BUILD} from './admin-build.mjs';
import {HERITAGE_ADMIN_CSS} from './heritage-admin-theme.mjs';
export const BUILD_CSS=HERITAGE_ADMIN_CSS+'.admin-build-line{box-sizing:border-box;margin:0;padding:7px 12px;background:#e9efe9;color:#214c3d;border-bottom:1px solid #c9d8cc;font:12px/1.5 system-ui,sans-serif;text-align:center;overflow-wrap:anywhere}.admin-build-line strong{font-weight:700}.admin-build-line span{white-space:nowrap}';
export function withAdminBuild(html,build=ADMIN_BUILD){
 const valid=/^v\d{4}\.\d{2}\.\d{2}\.\d+\.\d+$/.test(build.version)&&/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(build.date)&&/^[a-f0-9]{7,12}$/.test(build.commit);
 const label=valid?'<strong>Phiên bản '+build.version+'</strong> · <span>Cập nhật '+build.date+' (VN)</span> · <span>Mã '+build.commit+'</span>':'<strong>Bản kiểm thử nội bộ</strong>';
 const suffix=valid?'?v='+build.version:'';
 const tagged=html.replace(/((?:src|href)=["'])(\/admin\/[\w.-]+\.(?:css|js))(["'])/g,(_m,a,b,c)=>a+b+suffix+c);
 return tagged.replace(/<\/head>/i,'<link rel="stylesheet" href="/admin/build.css'+suffix+'"></head>').replace(/<body(?:\s[^>]*)?>/i,m=>m+'<aside class="admin-build-line" aria-label="Phiên bản quản trị">'+label+'</aside>');
}
