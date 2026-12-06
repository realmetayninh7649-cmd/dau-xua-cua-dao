/* GIỮ ĐẠO GIỮA ĐỜI — Phân mục Nam/Nữ & sắp xếp hồ sơ Chức sắc.
 * Mô-đun bổ sung: không can thiệp các chức năng đăng bài, quản trị hoặc chuyên mục khác.
 * Yêu cầu chạy SUPABASE_PHAN_LOAI_NAM_NU_SAP_XEP.sql trước.
 */
(() => {
  'use strict';
  if (window.__gddPeopleOrganizer20261105) return;
  window.__gddPeopleOrganizer20261105 = true;
  const $=(s,root=document)=>root.querySelector(s);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[._\-/]+/g,' ').replace(/\s+/g,' ').trim();
  const safeURL=v=>{try{
    const input=window.GDDLegacyImages?.displayUrl?.(v)||v;
    const u=new URL(String(input));return /^https?:$/.test(u.protocol)?u.href:'';
  }catch{return '';}};
  const cfg=window.SITE_CONFIG||{};
  const readD1=cfg.publicReadProvider==='d1-staging';
  const root=$('#chuc-sac'),grid=$('#people-grid'),filters=root?.querySelector('.filter-panel');
  const editorList=$('#editor-record-list'),adminArea=$('#admin-editor-area');
  if(!root||!grid||!filters||(!readD1&&(!cfg.supabaseUrl||!cfg.supabasePublishableKey))) return;

  const css=document.createElement('style');css.id='gdd-people-organizer-styles';css.textContent=`
  .gdd-professor-filters{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.gdd-professor-filters button,.gdd-professor-filters select{border:1px solid #c9bea3;background:#fffdf7;color:#234d3e;padding:9px 13px;border-radius:5px;min-height:42px;font:600 12px system-ui}.gdd-professor-filters button[aria-pressed=true]{background:#234d3e;color:white}.gdd-professor-name{display:flex;justify-content:space-between;align-items:center;text-align:left;gap:8px;background:#fffdf7;border:1px solid #c9bea3;border-radius:6px;color:#234d3e;padding:12px 15px;width:100%;font:600 14px 'Noto Serif',Georgia,serif}.gdd-professor-name small{display:block;color:#857859;font:12px system-ui;margin-top:5px}.gdd-compact-professor-detail>.eyebrow,.gdd-compact-professor-detail>.detail-title,.gdd-compact-professor-detail>.detail-meta{display:none}.gdd-professor-sheet{border:1px solid #b9a47b;background:#fffdf7;padding:clamp(12px,3vw,22px);margin:12px 0;color:#234d3e;border-radius:7px}.gdd-professor-sheet header{text-align:center;margin:0 0 18px;padding:0}.gdd-professor-sheet header>span{display:block;color:#968361;font:500 12px/1.5 'Be Vietnam Pro',system-ui,sans-serif;letter-spacing:.05em}.gdd-professor-sheet h3,.gdd-professor-sheet h4{margin:7px 0 0;color:#234d3e;font:700 clamp(15px,3.9vw,20px)/1.4 'Be Vietnam Pro',system-ui,sans-serif;overflow-wrap:anywhere}.gdd-professor-sheet h4{font-size:clamp(18px,4.6vw,25px);margin-top:9px}.gdd-professor-sheet-grid{display:grid;grid-template-columns:minmax(0,30%) minmax(0,1fr);align-items:start;gap:clamp(9px,3vw,18px)}.gdd-professor-photo-column{grid-column:1;grid-row:1;min-width:0;display:flex;flex-direction:column;gap:6px}.gdd-professor-sheet .detail-cover{margin:0!important;min-width:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;aspect-ratio:auto;overflow:hidden;border:1px solid #c9bea3;border-radius:5px;background:#eae5d8}.gdd-professor-sheet .detail-cover img{display:block;width:100%!important;height:auto!important;max-height:none!important;object-fit:contain}.gdd-professor-placeholder{padding:12px 4px;aspect-ratio:3/4;display:flex;align-items:center;justify-content:center;text-align:center;color:#968361;font:400 12px/1.5 system-ui,sans-serif}.gdd-professor-sheet .gdd-image-actions{margin:0!important;display:flex;justify-content:center;min-width:0}.gdd-professor-sheet .gdd-image-action{width:100%;min-width:0;white-space:normal;padding:6px 3px!important;font-size:10px!important;line-height:1.4}.gdd-professor-sheet dl{grid-column:2;grid-row:1;margin:0!important;min-width:0;width:100%;font:400 clamp(12px,3.6vw,16px)/1.6 'Be Vietnam Pro',system-ui,sans-serif;color:#30463c}.gdd-professor-sheet dl div{display:block;padding:0;margin:0 0 8px;border:0;overflow-wrap:anywhere}.gdd-professor-sheet dt,.gdd-professor-sheet dd{display:inline;margin:0!important;font:inherit;color:inherit}.gdd-professor-sheet dt{font-weight:700}.gdd-professor-sheet dd{white-space:pre-line}.gdd-professor-sheet footer{margin-top:16px;padding-top:14px;border-top:1px solid #d4c9b2}.gdd-professor-sheet footer small{display:block;color:#81704f;font:400 12px/1.65 'Be Vietnam Pro',system-ui,sans-serif}.gdd-professor-contribute{margin-top:14px;padding:13px 0 12px;border-top:1px solid #b59a65;border-bottom:1px solid #d4c9b2;color:#665d4c}.gdd-professor-contribute h5{font:700 13px/1.5 'Be Vietnam Pro',system-ui,sans-serif;color:#234d3e;text-align:center;margin:0 0 10px}.gdd-professor-contribute p{font:400 12px/1.8 'Be Vietnam Pro',system-ui,sans-serif;margin:0 0 12px}.gdd-professor-contribute-btn{display:block;width:100%;min-height:44px;padding:9px;border:1px solid #b59a65;background:#f1e9d8;color:#234d3e;border-radius:5px;font:650 12px/1.5 system-ui,sans-serif;cursor:pointer}.gdd-professor-contribute small{text-align:center;margin-top:8px}.gdd-contribution-profile{display:grid;gap:8px;padding:12px;border:1px solid #b59a65;background:#f8f4e9;border-radius:6px;color:#234d3e}.gdd-contribution-profile[hidden]{display:none!important}.gdd-contribution-profile small,.gdd-contribution-profile span{font-size:12px;color:#89734e}.gdd-contribution-profile button{min-height:42px;border:1px solid #c9bea3;background:#fffdf8;border-radius:5px;color:#234d3e}.gdd-professor-close{display:block;margin:15px auto 0;padding:10px 15px;border:0;background:transparent;color:#234d3e;font:600 15px/1.5 system-ui,sans-serif;min-height:44px;cursor:pointer}
  .gdd-home-professor-directory{position:relative;isolation:isolate;overflow:hidden;margin-top:12px;padding:14px 8px 8px;border-top:1px solid #d7cfbb;min-width:0;background:#fbf8ef;border-radius:0 0 5px 5px}.gdd-home-professor-directory::before{content:"";position:absolute;inset:0;background:url("/assets/patterns/giao-su-crown-line.svg") center 46% / min(92%,420px) auto no-repeat;opacity:.20;pointer-events:none;z-index:-1}.gdd-home-professor-directory h5::after{content:"";display:block;width:48px;height:1px;margin-top:7px;background:#b59a65}.gdd-home-professor-directory h5{font:700 12px/1.4 'Be Vietnam Pro',system-ui,sans-serif;color:#967b50;letter-spacing:.045em;margin:0 0 8px}.gdd-home-professor-names{display:grid;gap:5px}.gdd-home-professor-name{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;width:100%;min-height:42px;border:1px solid #ded7c8;border-radius:4px;background:rgba(255,253,248,.57);padding:8px 10px;color:#234d3e;font:600 13px/1.4 'Noto Serif',Georgia,serif;overflow-wrap:anywhere}.gdd-home-professor-name:hover,.gdd-home-professor-name:focus-visible{background:#e8eee5}.gdd-home-professor-more{width:100%;margin-top:8px;background:rgba(255,253,248,.84)}.gdd-home-people-branch:has(.gdd-home-professor-directory) .gdd-home-people-cards{flex:0 0 auto}.gdd-home-people-branch:has(.gdd-home-professor-directory) .gdd-home-person-mini{height:auto}
  .gdd-professor-phai-group{min-width:0;margin:0;padding:0}.gdd-professor-phai-group+.gdd-professor-phai-group{border-top:1px solid #b59a65;margin-top:8px;padding-top:12px}.gdd-professor-phai-heading{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 7px;color:#967b50;font:600 12px/1.5 'Be Vietnam Pro',system-ui,sans-serif;letter-spacing:.06em}.gdd-professor-phai-count{font-size:11px;letter-spacing:0;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums;color:#967b50}.gdd-professor-phai-names{display:grid;gap:6px;min-width:0}.gdd-home-professor-names{gap:8px}#gdd-people-list:has(>.gdd-professor-phai-group){gap:8px}
  .gdd-home-short-directory::before{background:none}.gdd-short-rank{border:1px solid #d8cfba;border-radius:6px;margin:8px 0;background:rgba(255,253,248,.62);min-width:0}.gdd-short-rank>summary{display:flex;align-items:center;gap:8px;list-style:none;cursor:pointer;min-height:45px;padding:9px 11px;color:#234d3e;font:600 13px/1.4 'Be Vietnam Pro',system-ui,sans-serif}.gdd-short-rank>summary::-webkit-details-marker{display:none}.gdd-short-rank>summary strong{flex:1;overflow-wrap:anywhere}.gdd-short-rank>summary span{white-space:nowrap;color:#967b50;font-size:11px;font-weight:500}.gdd-short-rank>summary::after{content:"▾";color:#967b50}.gdd-short-rank[open]>summary::after{content:"▴"}.gdd-short-rank-body{position:relative;isolation:isolate;padding:10px 9px;border-top:1px solid #d8cfba}.gdd-short-rank[data-rank-key="giao su"] .gdd-short-rank-body::before{content:"";position:absolute;inset:0;background:url("/assets/patterns/giao-su-crown-line.svg") center / min(92%,420px) auto no-repeat;opacity:.20;pointer-events:none;z-index:-1}.gdd-short-agency{min-width:0;grid-column:1/-1}.gdd-short-agency h4{color:#234d3e;margin:8px 0}
  #gdd-sex-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:15px 0 20px;align-items:center}
  #gdd-sex-tabs button{font:600 13px/1.45 'Be Vietnam Pro',sans-serif;background:#fffdf8;color:#29584d;border:1px solid #d4d1c4;border-radius:6px;padding:11px 17px;min-height:43px}
  #gdd-sex-tabs button[aria-pressed="true"]{background:#174d43;color:white;border-color:#174d43}
  #gdd-sex-tabs .gdd-sex-note{font-size:12px;color:#817764;margin-left:4px}
  body.gdd-people-enhanced #chuc-sac #people-grid,body.gdd-people-enhanced #chuc-sac .results-footer{display:none!important}
  #gdd-people-list{display:grid;gap:22px;width:100%;min-width:0}#gdd-people-list .person-card{min-width:0;max-width:100%;box-sizing:border-box;margin-inline:0!important}
  #gdd-people-count{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin:19px 0 30px;color:#637168;font-size:12px}
  .gdd-small-btn{border:1px solid #c9d4c8;color:#174d43;background:#fffdf8;font:600 12px 'Be Vietnam Pro',sans-serif;padding:11px 17px;border-radius:5px;min-height:42px}
  .gdd-small-btn:disabled{opacity:.4;cursor:default}
  .gdd-people-gender{font:700 10px 'Be Vietnam Pro',sans-serif;letter-spacing:.07em;color:#a17f51}
  .gdd-people-manager{margin:25px 0 18px;padding:19px 15px;background:#f5f5ee;border:1px solid #d8d8ca;border-radius:8px}
  .gdd-people-manager h4{margin:0 0 6px;font:600 19px/1.4 'Noto Serif',serif;color:#174d43}
  .gdd-people-manager p{font-size:12px;color:#67746a;line-height:1.7;margin:0 0 16px}
  .gdd-manager-tools{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}
  .gdd-manager-tools select{flex:1;min-width:125px;max-width:230px;min-height:43px;border:1px solid #d5d6c9;background:#fffdf8;color:#174d43;border-radius:5px;padding:7px}
  .gdd-manage-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid #dfdfd5}
  .gdd-manage-name{flex:1 1 165px;min-width:130px}.gdd-manage-name strong{display:block;font-size:13px;color:#25463b}.gdd-manage-name small{font-size:11px;color:#788278}
  .gdd-manage-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .gdd-manage-actions select{min-height:40px;padding:6px;border:1px solid #c6d0c1;background:white;border-radius:4px;max-width:145px;color:#264f44;font-size:12px}
  .gdd-manage-actions button{border:1px solid #bdc8b9;background:#fff;color:#174d43;border-radius:4px;padding:7px 11px;min-width:40px;min-height:40px;font-size:15px}
  .gdd-manage-actions button:disabled{opacity:.35;cursor:default}
  #gdd-manager-status{font-size:12px;color:#746a58;margin:8px 0}
  .gdd-menu-gender{font-weight:600!important;color:#174d43!important}
  /* Trang Chủ Chức sắc: 3 cơ quan, 2 hồ sơ mỗi cơ quan; giữ vòng xoay 15 giây. */
  body #gdd-directory [data-preview-section="chuc-sac"] .gdd-preview-cards{display:block!important}
  body #gdd-directory .gdd-home-people-split{
    display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(9px,2vw,18px);
    align-items:stretch;width:100%;min-width:0
  }
  body #gdd-directory .gdd-home-people-branch{
    display:flex;flex-direction:column;align-self:stretch;min-width:0;
    padding:12px;box-sizing:border-box;background:rgba(255,253,247,.4);
    border:1px solid #e0d9ca;border-radius:7px
  }
  body #gdd-directory .gdd-home-agency-more{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:44px;margin-top:10px;padding:9px 7px;border:1px solid #b9c8bc;border-radius:5px;background:#fffdf8;color:#234d3e;cursor:pointer;font:650 12px/1.45 'Be Vietnam Pro',system-ui,sans-serif;text-align:center}body #gdd-directory .gdd-home-agency-more:hover,body #gdd-directory .gdd-home-agency-more:focus-visible{background:#e8eee5}
  body #gdd-directory .gdd-home-people-branch-head{
    display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:5px 7px;
    min-height:47px;box-sizing:border-box;border-bottom:1px solid #e0d8c9;
    margin:0 0 11px;padding:0 0 10px
  }
  body #gdd-directory .gdd-home-people-branch-head h4{
    margin:0;min-width:0;font:700 clamp(14px,1.55vw,18px)/1.4 'Noto Serif',Georgia,serif;color:#205346
  }
  body #gdd-directory .gdd-home-people-branch-head span{
    white-space:nowrap;font:600 10px/1.45 'Be Vietnam Pro',sans-serif;color:#a17d48
  }
  body #gdd-directory .gdd-home-people-cards{
    display:grid;grid-template-columns:minmax(0,1fr);
    grid-template-rows:repeat(2,minmax(0,1fr));gap:11px;flex:1 1 auto;min-width:0
  }
  body #gdd-directory .gdd-home-person-mini{
    display:grid;grid-template-columns:118px minmax(0,1fr);
    grid-template-rows:minmax(0,1fr);align-items:stretch;
    width:100%;height:100%;min-width:0;min-height:183px;box-sizing:border-box
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-thumb{
    display:flex;align-items:center;justify-content:center;
    flex:none;width:100%;min-width:0;max-width:none;height:100%;min-height:0;
    overflow:hidden;background:#eeede5;border-right:1px solid #e5e0d6
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-thumb img{
    display:block;width:100%;height:100%;object-fit:contain;object-position:center
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-copy{
    display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;
    box-sizing:border-box;padding:11px 12px;gap:5px
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-meta{
    display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;
    line-height:1.45;min-height:2.9em;max-height:2.9em;overflow:hidden
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-name{
    display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;
    font-size:14px;line-height:1.36;min-height:4.08em;max-height:4.08em;
    margin:0;overflow:hidden;overflow-wrap:anywhere
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-summary{
    display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;
    font-size:10px;line-height:1.55;min-height:3.1em;max-height:3.1em;
    margin:0;overflow:hidden
  }
  body #gdd-directory .gdd-home-person-mini .gdd-preview-hint{
    display:block;align-self:flex-start;margin-top:auto;font-size:10px;line-height:1.4
  }
  body #gdd-directory .gdd-home-people-branch .gdd-preview-empty{
    grid-column:auto;min-height:183px;box-sizing:border-box;
    display:flex;align-items:center;padding:14px 9px;font-size:11px
  }
  /* iPad và điện thoại: cùng một bố cục ảnh phía trên và nội dung phía dưới. */
  @media(max-width:920px){
    body #gdd-directory .gdd-home-people-branch{padding:9px}
    body #gdd-directory .gdd-home-people-branch-head{min-height:48px}
    body #gdd-directory .gdd-home-person-mini{
      grid-template-columns:minmax(0,1fr);
      grid-template-rows:142px minmax(0,1fr);min-height:322px
    }
    body #gdd-directory .gdd-home-person-mini .gdd-preview-thumb{
      height:142px;min-height:0;border-right:0;border-bottom:1px solid #e5e0d6
    }
    body #gdd-directory .gdd-home-person-mini .gdd-preview-copy{padding:10px;gap:5px}
  }
  @media(max-width:560px){
    body #gdd-directory .gdd-home-people-split{gap:9px}
    body #gdd-directory .gdd-home-people-branch{padding:7px}
    body #gdd-directory .gdd-home-people-branch-head{
      grid-template-columns:minmax(0,1fr) auto;min-height:50px;
      margin-bottom:8px;padding-bottom:7px;align-items:start
    }
    body #gdd-directory .gdd-home-people-branch-head h4{font-size:12px;line-height:1.35}
    body #gdd-directory .gdd-home-people-branch-head span{font-size:9px;line-height:1.35}
    body #gdd-directory .gdd-home-people-cards{gap:8px}
    body #gdd-directory .gdd-home-person-mini{
      grid-template-rows:125px minmax(0,1fr);min-height:305px
    }
    body #gdd-directory .gdd-home-person-mini .gdd-preview-thumb{height:125px;min-height:0}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-copy{padding:8px;gap:4px}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-meta{font-size:10px;line-height:1.35;min-height:2.7em;max-height:2.7em}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-name{
      font-size:12px;line-height:1.35;min-height:4.05em;max-height:4.05em
    }
    body #gdd-directory .gdd-home-person-mini .gdd-preview-summary{
      font-size:9.5px;line-height:1.5;min-height:3em;max-height:3em
    }
    body #gdd-directory .gdd-home-person-mini .gdd-preview-hint{font-size:9.5px}
    body #gdd-directory .gdd-home-people-branch .gdd-preview-empty{min-height:305px}
  }
  @media(max-width:365px){
    body #gdd-directory .gdd-home-people-split{gap:7px}
    body #gdd-directory .gdd-home-people-branch{padding:5px}
    body #gdd-directory .gdd-home-person-mini{grid-template-rows:112px minmax(0,1fr);min-height:288px}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-thumb{height:112px}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-copy{padding:7px}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-name{font-size:11.5px}
    body #gdd-directory .gdd-home-person-mini .gdd-preview-summary{font-size:9px}
    body #gdd-directory .gdd-home-people-branch .gdd-preview-empty{min-height:288px}
  }
  @media(max-width:680px){#gdd-people-list .person-card{width:100%}#gdd-sex-tabs button{flex:1 1 auto} .gdd-manage-row{align-items:stretch}}
  `;
  document.head.append(css);

  const s={client:null,rows:[],selectedRank:'all',selectedSex:'Nam',visible:6,ready:false,busy:false,managerBranch:'all',managerSex:'all',lastFetch:0};
  const tabs=document.createElement('div');tabs.id='gdd-sex-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Phân loại Chức sắc Nam Nữ');
  const sexOptions=[['Nam','Chức sắc Nam'],['Nữ','Chức sắc Nữ'],['Chưa phân loại','Chưa phân loại'],['all','Tất cả Nam / Nữ']];
  for(const [value,label] of sexOptions){const b=document.createElement('button');b.type='button';b.dataset.gddSex=value;b.textContent=label;b.setAttribute('aria-pressed',value===s.selectedSex?'true':'false');tabs.append(b)}
  const notice=document.createElement('span');notice.className='gdd-sex-note';tabs.append(notice);
  filters.insertAdjacentElement('afterend',tabs);
  const area=document.createElement('div');area.id='gdd-people-list';area.setAttribute('aria-live','polite');tabs.insertAdjacentElement('afterend',area);
  const foot=document.createElement('div');foot.id='gdd-people-count';
  const totalLabel=document.createElement('span'),more=document.createElement('button');more.type='button';more.className='gdd-small-btn';foot.append(totalLabel,more);area.insertAdjacentElement('afterend',foot);
  const branchFilter=$('#branch-filter'),subgroupFilter=$('#subgroup-filter'),searchInput=$('#people-search');
  const professorFilter=document.createElement('div');professorFilter.className='gdd-professor-filters';professorFilter.setAttribute('role','group');professorFilter.setAttribute('aria-label','Phẩm vị');
  for(const [value,label] of [['all','Tất cả phẩm vị'],['professor','Giáo Sư'],['short','Hồ sơ sơ lược']]){const b=document.createElement('button');b.type='button';b.dataset.professorRank=value;b.textContent=label;professorFilter.append(b)}
  const phai=document.createElement('select');phai.setAttribute('aria-label','Phái Giáo Sư');for(const [value,label] of [['all','Tất cả phái'],['thai','Thái'],['thuong','Thượng'],['ngoc','Ngọc'],['nu','Nữ'],['unknown','Chưa xác định']])phai.add(new Option(label,value));phai.hidden=true;professorFilter.append(phai);tabs.before(professorFilter);
  const isProfessor=p=>/(^| )giao su( |$)/.test(norm(p.rank))||/^CS-CTD[.]GS-/i.test(p.archive_code||'');
  const isQuick=p=>['HỒ SƠ GIÁO SƯ RÚT GỌN','HỒ SƠ CHỨC SẮC RÚT GỌN'].includes(String(p.summary||'').split('\n')[0]);
  const professorPhaiOrder=[['thai','THÁI GIÁO SƯ'],['thuong','THƯỢNG GIÁO SƯ'],['ngoc','NGỌC GIÁO SƯ'],['nu','NỮ GIÁO SƯ'],['unknown','CHƯA XÁC ĐỊNH PHÁI']];
  function professorPhai(p){
    const explicit=String(p.summary||'').split('\n').find(x=>/^Phái:\s*/i.test(x));
    const value=norm(explicit?.replace(/^Phái:\s*/i,'')||'').replace(/\s+phai$/,'');
    if(professorPhaiOrder.some(([key])=>key===value&&key!=='unknown'))return value;
    if(norm(p.gender)==='nu')return 'nu';
    let name=norm(p.full_name),rank=norm(p.rank);
    if(rank&&name.startsWith(rank+' '))name=name.slice(rank.length+1);
    const m=/^(?:giao su )?(thai|thuong|ngoc)\b/.exec(name);
    return m?m[1]:'unknown';
  }
  function professorGroups(rows){
    return professorPhaiOrder.map(([key,label])=>({key,label,rows:rows.filter(p=>professorPhai(p)===key).sort((a,b)=>String(a.full_name||'').localeCompare(String(b.full_name||''),'vi')||String(a.id).localeCompare(String(b.id)))})).filter(group=>group.rows.length);
  }
  function professorGroupMarkup(rows,renderRow,allRows=rows){
    const totals=new Map(professorGroups(allRows).map(g=>[g.key,g.rows.length]));
    return professorGroups(rows).map(group=>'<section class="gdd-professor-phai-group" data-professor-phai="'+group.key+'" aria-label="'+esc(group.label)+'"><h6 class="gdd-professor-phai-heading"><span>'+esc(group.label)+'</span><span class="gdd-professor-phai-count">'+(totals.get(group.key)??group.rows.length)+' hồ sơ</span></h6><div class="gdd-professor-phai-names">'+group.rows.map(renderRow).join('')+'</div></section>').join('');
  }

  const directoryRanks={
    'Cửu Trùng Đài':['Giáo Tông','Chưởng Pháp','Đầu Sư','Chánh Phối Sư','Phối Sư','Giáo Sư','Giáo Hữu','Lễ Sanh','Chức Việc','Đạo Hữu','Ban Kiến Trúc'],
    'Hiệp Thiên Đài':['Hộ Pháp','Thượng Phẩm','Thượng Sanh','Thập Nhị Thời Quân','Bộ Pháp Chánh','Bộ Nhạc','Ban Thế Đạo'],
    'Phước Thiện':['Phật Tử','Tiên Tử','Thánh Nhơn','Hiền Nhơn','Chơn Nhơn','Đạo Nhơn','Chí Thiện','Giáo Thiện','Hành Thiện','Thính Thiện','Tân Dân','Minh Đức','Thừa Sử'],
    'Hành chánh Đạo':['Chánh Trị Sự','Phó Trị Sự','Thông Sự','Chức Việc','Đạo Hữu']
  };
  function directoryRank(p,branch){
    const r=norm(p.rank),g=norm(p.subgroup),has=x=>(' '+r+' ').includes(' '+norm(x)+' ');
    if(branch==='Hiệp Thiên Đài'){
      if(['Bộ Pháp Chánh','Bộ Nhạc','Ban Thế Đạo'].some(x=>g.includes(norm(x))||has(x)))return ['Bộ Pháp Chánh','Bộ Nhạc','Ban Thế Đạo'].find(x=>g.includes(norm(x))||has(x));
      if(['Thời Quân','Chơn Quân','Bảo Pháp','Bảo Đạo','Bảo Thế','Hiến Pháp','Hiến Đạo','Hiến Thế','Khai Pháp','Khai Đạo','Khai Thế','Tiếp Pháp','Tiếp Đạo','Tiếp Thế'].some(has)&&!has('Bảo Văn Pháp Quân'))return 'Thập Nhị Thời Quân';
    }
    const match=(directoryRanks[branch]||[]).find(has);
    return match||String(p.rank||'Chưa xác định phẩm vị').trim();
  }
  function directoryRankGroups(rows,branch){
    const groups=new Map(),order=directoryRanks[branch]||[];
    for(const p of rows){const label=directoryRank(p,branch),key=norm(label);if(!groups.has(key))groups.set(key,{key,label,rows:[]});groups.get(key).rows.push(p)}
    const index=g=>{const i=order.findIndex(x=>norm(x)===g.key);return i<0?999:i};
    return [...groups.values()].sort((a,b)=>index(a)-index(b)||a.label.localeCompare(b.label,'vi')).map(g=>({...g,rows:g.rows.sort((a,b)=>String(a.full_name||'').localeCompare(String(b.full_name||''),'vi')||String(a.id).localeCompare(String(b.id)))}));
  }
  function directoryMarkup(rows,branch,renderRow,opened=new Set()){
    const groups=directoryRankGroups(rows,branch);
    if(!groups.length)return '';
    return '<section class="gdd-home-professor-directory gdd-home-short-directory" aria-label="Danh bộ Chức Sắc"><h5>DANH BỘ CHỨC SẮC</h5>'+groups.map(group=>{
      const key=branch+':'+group.key;
      const body=branch==='Cửu Trùng Đài'?professorGroups(group.rows).map(phai=>{
        const prefix={thai:'THÁI',thuong:'THƯỢNG',ngoc:'NGỌC',nu:'NỮ'}[phai.key];
        const label=prefix?prefix+' '+group.label.toLocaleUpperCase('vi'):'CHƯA XÁC ĐỊNH PHÁI';
        return '<section class="gdd-professor-phai-group"><h6 class="gdd-professor-phai-heading"><span>'+esc(label)+'</span><span class="gdd-professor-phai-count">'+phai.rows.length+' hồ sơ</span></h6><div class="gdd-professor-phai-names">'+phai.rows.map(renderRow).join('')+'</div></section>';
      }).join(''):'<div class="gdd-professor-phai-names">'+group.rows.map(renderRow).join('')+'</div>';
      return '<details class="gdd-short-rank" data-directory-key="'+esc(key)+'" data-rank-key="'+esc(group.key)+'"'+(opened.has(key)?' open':'')+'><summary><strong>'+esc(group.label.toLocaleUpperCase('vi'))+'</strong><span>'+group.rows.length+' hồ sơ</span></summary><div class="gdd-short-rank-body">'+body+'</div></details>';
    }).join('')+'</section>';
  }
  function setRank(value){s.selectedRank=value;s.visible=6;phai.hidden=value!=='professor';phai.value='all';renderList()}
  professorFilter.addEventListener('click',e=>{const b=e.target.closest('[data-professor-rank]');if(b)setRank(b.dataset.professorRank)});phai.addEventListener('change',()=>{s.visible=6;renderList()});

  function cleanSubgroupLabels(){
    for(const opt of subgroupFilter.options)opt.textContent=opt.textContent.replace(/\s+Nam\/Nữ/g,'');
  }
  cleanSubgroupLabels();
  branchFilter.addEventListener('change',()=>queueMicrotask(cleanSubgroupLabels));
  const subObserver=new MutationObserver(cleanSubgroupLabels);
  subObserver.observe(subgroupFilter,{childList:true});
  document.querySelectorAll('#nav-chuc-sac .mega-menu a[data-subgroup]').forEach(a=>{
    for(const n of a.childNodes)if(n.nodeType===Node.TEXT_NODE)n.textContent=n.textContent.replace(/\s+Nam\/Nữ/g,'');
  });

  function sorted(){return [...s.rows].sort((a,b)=>{
    const av=a.sort_order,bv=b.sort_order;
    if(av==null&&bv!=null)return -1;if(bv==null&&av!=null)return 1;
    if(av!=null&&bv!=null&&av!==bv)return av-bv;
    return String(b.created_at||'').localeCompare(String(a.created_at||''))||String(a.id).localeCompare(String(b.id));
  });}
  function matching(){
    const branch=branchFilter.value,sub=subgroupFilter.value;
    const q=norm(searchInput.value),terms=q.split(' ').filter(Boolean);
    // Mã cũ có thể trùng với mã mới sau lần thống nhất số thứ tự.
    // Nếu người đọc nhập chính xác mã đang dùng, chỉ mở hồ sơ có mã HIỆN HÀNH.
    if(q.startsWith('cs ')&&sorted().some(p=>norm(p.archive_code)===q))
      return sorted().filter(p=>norm(p.archive_code)===q);
    return sorted().filter(p=>{
      // Có nhập tên, Thánh danh, Thế danh hoặc mã: tìm trong TOÀN BỘ hồ sơ,
      // bất kể tab Nam/Nữ, cơ quan hay phân nhóm đang được chọn.
      if(terms.length){
        const haystack=norm([p.archive_code,p.archive_legacy_code,...(p.archive_code_aliases||[]),p.full_name,p.secular_name,
          p.rank,p.branch,p.subgroup,p.birthplace,p.summary,p.biography].join(' '));
        return terms.every(term=>haystack.includes(term));
      }
      if(s.selectedRank==='short')return isQuick(p)&&p.published&&(branch==='all'||p.branch===branch)&&(sub==='all'||p.subgroup===sub);
      if(s.selectedRank==='professor')return isProfessor(p)&&(phai.value==='all'||professorPhai(p)===phai.value);
      // Khi không nhập từ khóa, giữ nguyên chức năng duyệt từng phân mục.
      return (branch==='all'||(p.branch||'Khác')===branch)
        &&(sub==='all'||p.subgroup===sub)
        &&p.published&&(s.selectedSex==='all'||(p.gender||'Chưa phân loại')===s.selectedSex);
    });
  }
  const sourceMarkup=p=>{
    if(isQuick(p)||s.selectedRank==='professor')return '<button type="button" class="gdd-professor-name" data-open-kind="people" data-id="'+esc(p.id)+'"><span><strong>'+esc(p.full_name)+'</strong><small>'+esc(p.secular_name||p.rank||'Giáo Sư')+'</small></span><span aria-hidden="true">›</span></button>';
    const url=safeURL(p.image_url),name=esc(p.full_name),image=url?`<img src="${esc(url)}" alt="Di ảnh ${name}" loading="lazy" decoding="async">`:
      ((typeof window!=='undefined'&&(window.GDDPersonNameplate||window.GDDProfessorNameplate)?.(p))||`<div class="portrait-placeholder"><span class="symbol">✦</span></div>`);
    return `<article class="person-card"><div class="person-media">${image}<span class="card-badge">${esc(p.branch||'TƯ LIỆU ĐẠO SỬ')}</span></div>
      <div class="person-body"><span class="person-rank">${esc(p.rank||'Chức sắc')}</span>
      <div class="gdd-people-gender">${esc(p.gender||'Chưa phân loại')}</div><h3>${name}</h3>
      <span class="person-years">${esc(p.years||'Đang bổ sung niên đại')}</span>
      ${p.archive_code?'<span class="gdd-person-archive-code">Mã định danh: <code>'+esc(p.archive_code)+'</code></span>':''}
      <p>${esc(p.summary||'Hồ sơ tư liệu đang được biên soạn.')}</p>
      <div class="card-bottom"><span>${p.verified?'Đã đối chiếu':'Đang đối chiếu'}</span>
      <button type="button" class="card-link" data-open-kind="people" data-id="${esc(p.id)}">Xem tiểu sử <span>↗</span></button></div></div></article>`;
  };
  function renderList(){if(!s.ready)return;
    const isSearch=Boolean(norm(searchInput.value));
    const arr=matching(),shortMode=s.selectedRank==='short'&&!isSearch,grouped=s.selectedRank==='professor'&&!isSearch,visible=shortMode?arr:grouped?professorGroups(arr).flatMap(g=>g.rows).slice(0,Math.max(30,s.visible)):arr.slice(0,s.selectedRank==='professor'?Math.max(30,s.visible):s.visible);
    professorFilter.querySelectorAll('[data-professor-rank]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.professorRank===s.selectedRank)));
    area.innerHTML=visible.length?(shortMode?[...new Set(visible.map(p=>p.branch||'Khác'))].sort((a,b)=>a.localeCompare(b,'vi')).map(branch=>'<section class="gdd-short-agency"><h4>'+esc(branch)+'</h4>'+directoryMarkup(visible.filter(p=>(p.branch||'Khác')===branch),branch,sourceMarkup)+'</section>').join(''):grouped?professorGroupMarkup(visible,sourceMarkup,arr.filter(p=>p.published)):visible.map(sourceMarkup).join('')):
      isSearch?'<div class="empty-state"><b>Không tìm thấy hồ sơ phù hợp.</b>Xin thử tên không dấu, Thế danh hoặc mã định danh khác.</div>':
      '<div class="empty-state"><b>Chưa có hồ sơ trong phân mục này.</b>Hãy chọn cơ quan khác hoặc kiểm tra mục Chưa phân loại.</div>';
    totalLabel.textContent=isSearch?
      `Đang hiển thị ${visible.length} / ${arr.length} kết quả toàn bộ Chức sắc (Nam, Nữ và chưa phân loại)`:
      `Đang hiển thị ${visible.length} / ${arr.length} hồ sơ${s.selectedSex==='all'?' Chức Sắc':(' '+s.selectedSex.toLowerCase())}`;
    if(s.selectedRank==='professor')totalLabel.textContent=`Đang hiển thị ${visible.length} / ${arr.length} hồ sơ Giáo Sư`;
    if(shortMode)totalLabel.textContent=`${arr.length} hồ sơ Chức Sắc sơ lược`;
    more.hidden=shortMode||arr.length<=(s.selectedRank==='professor'?30:6);more.textContent=arr.length>visible.length?`Xem thêm ${Math.min(s.selectedRank==='professor'?30:6,arr.length-visible.length)} hồ sơ ↗`:'Thu gọn ↑';
    tabs.querySelectorAll('[data-gdd-sex]').forEach(b=>b.setAttribute('aria-pressed',
      String(!isSearch&&b.dataset.gddSex===s.selectedSex)));
    const unsure=sorted().filter(p=>(p.gender||'Chưa phân loại')==='Chưa phân loại').length;
    notice.textContent=isSearch?'Đang tìm trong tất cả hồ sơ; không cần chọn Nam hoặc Nữ.':
      (unsure?`${unsure} hồ sơ chưa phân loại` : '');
    renderHomepagePreview();
  }
  function setSex(sex){if(!sexOptions.some(([v])=>v===sex))return;s.selectedRank='all';phai.hidden=true;s.selectedSex=sex;s.visible=6;renderList();}
  tabs.addEventListener('click',e=>{const b=e.target.closest('[data-gdd-sex]');if(b)setSex(b.dataset.gddSex)});
  more.addEventListener('click',()=>{const total=matching().length,step=s.selectedRank==='professor'?30:6;const current=Math.max(step,s.visible);s.visible=current>=total?step:current+step;renderList();});
  for(const control of [branchFilter,subgroupFilter,searchInput]){
    control.addEventListener(control===searchInput?'input':'change',()=>{if(control!==searchInput&&s.selectedRank!=='short'){s.selectedRank='all';phai.hidden=true;}s.visible=6;renderList()});
  }

  // Giữ các phân nhóm phẩm vị cũ; chỉ thêm hai đường dẫn Nam / Nữ trong mỗi cơ quan.
  const nav=$('#nav-chuc-sac .mega-menu');
  if(nav){
    const addLinks=(section,branch)=>{
      const first=section.querySelector('a');if(!first)return;
      let after=first;
      for(const [sex] of sexOptions.slice(0,2)){
        const a=document.createElement('a');a.href='#chuc-sac';a.className='gdd-menu-gender';
        a.textContent=`Chức sắc ${sex}`;a.dataset.gddBranch=branch;a.dataset.gddSexLink=sex;
        after.insertAdjacentElement('afterend',a);after=a;
      }
    };
    nav.querySelectorAll('section').forEach(section=>{
      const first=section.querySelector('a[data-branch]');if(!first)return;
      const b=first.dataset.branch;
      if(b&&b!=='all')addLinks(section,b);
      if(b==='Cửu Trùng Đài'){const a=document.createElement('a');a.href='#chuc-sac';a.textContent='Giáo Sư · Danh sách hồ sơ';a.dataset.professorLink='1';first.after(a)}
      // Mục "CƠ QUAN KHÁC" có hai cơ quan: mỗi cơ quan chèn hai đường dẫn riêng.
      if(norm(section.querySelector('h3')?.textContent||'').includes('co quan khac')){
        for(const link of [...section.querySelectorAll('a[data-branch]')]){
          if(link===first)continue;
          let after=link;
          for(const sex of ['Nam','Nữ']){
            const a=document.createElement('a');a.href='#chuc-sac';a.className='gdd-menu-gender';a.dataset.gddBranch=link.dataset.branch;a.dataset.gddSexLink=sex;a.textContent=`${sex} · ${link.textContent.trim()}`;
            after.insertAdjacentElement('afterend',a);after=a;
          }
        }
      }
    });
    nav.addEventListener('click',e=>{
      if(e.target.closest('[data-professor-link]')){e.preventDefault();searchInput.value='';branchFilter.value='Cửu Trùng Đài';branchFilter.dispatchEvent(new Event('change',{bubbles:true}));subgroupFilter.value='all';setRank('professor');$('#main-nav')?.classList.remove('is-open');const details=$('#nav-chuc-sac');if(details)details.open=false;location.hash='#chuc-sac';return;}
      const a=e.target.closest('[data-gdd-sex-link]');if(!a)return;
      e.preventDefault();branchFilter.value=a.dataset.gddBranch;
      branchFilter.dispatchEvent(new Event('change',{bubbles:true}));
      subgroupFilter.value='all';setSex(a.dataset.gddSexLink);
      $('#main-nav')?.classList.remove('is-open');
      $('#menu-toggle')?.setAttribute('aria-expanded','false');
      const details=$('#nav-chuc-sac');if(details)details.open=false;
      location.hash='#chuc-sac';
    });
  }
  // Đường dẫn chung TẤT CẢ cơ quan: Nam/Nữ cũng có thể được chọn trên thanh lọc.

  async function fetchRows(){
    let rows=[];
    if(readD1){
      const data=await window.GDDPublicReadOnly?.load();
      if(!Array.isArray(data?.people)||data.people.some(p=>p.published!==true))
        throw Error('D1 public People list is unavailable');
      rows=data.people;
    }else{
      if(!s.client)return;
      for(let from=0;from<10000;from+=1000){
        const {data,error}=await s.client.from('people').select('*')
          .order('created_at',{ascending:false}).order('id',{ascending:true}).range(from,from+999);
        if(error)throw error;rows.push(...(data||[]));if(!data||data.length<1000)break;
      }
    }
    s.rows=rows;s.ready=true;
    if(s.selectedSex==='Nam' && !rows.some(p=>p.gender==='Nam') && !rows.some(p=>p.gender==='Nữ')
       && rows.some(p=>(p.gender||'Chưa phân loại')==='Chưa phân loại')) s.selectedSex='Chưa phân loại';
    document.body.classList.add('gdd-people-enhanced');renderList();
  }
  // Trang Chủ: 2 Chức sắc mỗi cơ quan, tự động đổi cặp sau mỗi 15 giây.
  // Giữ nguyên cách sắp xếp trong quản trị; chỉ thay những thẻ xem trước.
  const homeBranches=['Hiệp Thiên Đài','Cửu Trùng Đài','Phước Thiện'];
  let homeRotationTick=0,homeProfessorExpanded=false;
  function renderHomepagePreview(){
    const box=document.querySelector('[data-preview-section="chuc-sac"] .gdd-preview-cards');
    if(!box||!s.ready)return;
    const ordered=sorted().filter(p=>p.published);
    const compact=ordered.filter(isQuick);
    const branches=[...homeBranches,...new Set(ordered.map(p=>p.branch||'Khác').filter(x=>!homeBranches.includes(x)))];
    const groups=branches.map(branch=>{
      const agencyRows=ordered.filter(p=>norm(p.branch||'Khác')===norm(branch));
      const candidates=agencyRows.filter(p=>!isQuick(p));
      const rows=candidates.length<=2?candidates:Array.from({length:2},(_,i)=>candidates[(homeRotationTick*2+i)%candidates.length]);
      return {branch,rows,total:agencyRows.length,short:agencyRows.filter(isQuick)};
    });
    const signature=JSON.stringify(groups.map(g=>[g.branch,g.total,g.rows.map(p=>[p.id,p.full_name,p.rank,p.archive_code,p.summary,p.image_url,p.sort_order,p.gender,p.subgroup,p.secular_name]),g.short.map(p=>[p.id,p.full_name,p.rank,p.subgroup,professorPhai(p)])]));
    if(box.dataset.gddHomeBranches===signature && box.querySelector('.gdd-home-people-split'))return;
    const opened=new Set(Array.from(box.querySelectorAll?.('details.gdd-short-rank[open]')||[]).map(el=>el.dataset.directoryKey));
    const card=p=>{
      const image=safeURL(p.image_url);
      return `<button type="button" class="gdd-preview-card gdd-home-person-mini" data-open-kind="people" data-id="${esc(p.id)}" aria-label="Xem tiểu sử ${esc(p.full_name)}">
        <span class="gdd-preview-thumb">${image?`<img src="${esc(image)}" alt="Di ảnh ${esc(p.full_name)}" loading="lazy" decoding="async">`:((typeof window!=='undefined'&&(window.GDDPersonNameplate||window.GDDProfessorNameplate)?.(p))||'<span class="gdd-preview-fallback" aria-hidden="true">✦</span>')}</span>
        <span class="gdd-preview-copy"><span class="gdd-preview-meta">${esc(p.rank||'Chức sắc')}</span>
        <strong class="gdd-preview-name">${esc(p.full_name)}</strong>
        ${p.archive_code?'<span class="gdd-person-archive-code gdd-person-archive-code--mini">Mã: <code>'+esc(p.archive_code)+'</code></span>':''}
        <span class="gdd-preview-summary">${esc(p.summary||'Hồ sơ Chức sắc tiền bối')}</span>
        <span class="gdd-preview-hint">Xem chi tiết ↗</span></span></button>`;
    };
    const nameButton=p=>'<button type="button" data-open-kind="people" data-id="'+esc(p.id)+'" class="gdd-home-professor-name"><span>'+esc(p.full_name)+'</span><span aria-hidden="true">›</span></button>';
    const html=groups.map(group=>`
      <section class="gdd-home-people-branch" aria-label="Chức sắc ${esc(group.branch)}">
        <div class="gdd-home-people-branch-head"><h4>${esc(group.branch)}</h4><span>${group.total} hồ sơ</span></div>
        <div class="gdd-home-people-cards">${group.rows.map(card).join('')||
          '<div class="gdd-preview-empty">Đang bổ sung tiểu sử đầy đủ thuộc cơ quan này.</div>'}</div>
        ${directoryMarkup(group.short,group.branch,nameButton,opened)}
        <button type="button" class="gdd-home-agency-more" data-gdd-home-agency="${esc(group.branch)}" aria-label="Xem thêm hồ sơ Chức Sắc ${esc(group.branch)}">Xem thêm hồ sơ Chức Sắc <span aria-hidden="true">↗</span></button>
      </section>`).join('');
    box.innerHTML='<div class="gdd-home-people-split">'+html+'</div>';
    box.dataset.gddHomeBranches=signature;

  }

  // Bỏ bảng phân loại/sắp xếp hàng loạt trong Quản trị để giao diện gọn.
  // Hồ sơ vẫn lấy Nam/Nữ từ biểu mẫu Chức Sắc; thứ tự đã lưu giữ nguyên.
  // Bộ lọc và hiển thị Chức Sắc công khai không thay đổi.
  // Khi app.js tải lại nội dung sau khi đăng, cập nhật dữ liệu mới ở mô-đun.
  if(editorList){let timer=0;new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{
    if(!adminArea?.hidden)fetchRows().catch(()=>{});
  },350)}).observe(editorList,{childList:true});}
  const preview=$('[data-preview-section="chuc-sac"] .gdd-preview-cards');
  function openHomeAgency(branch){
    // Select the agency first, then reset subgroup and include every gender.
    if(!Array.from(branchFilter.options).some(o=>o.value===branch)){
      branchFilter.add(new Option(branch,branch));
    }
    searchInput.value='';
    branchFilter.value=branch;
    branchFilter.dispatchEvent(new Event('change',{bubbles:true}));
    subgroupFilter.value='all';
    setSex('all');
    if(location.hash!=='#chuc-sac')location.hash='#chuc-sac';
    else root.scrollIntoView({block:'start',behavior:'smooth'});
  }
  if(preview){
    preview.addEventListener('click',e=>{
      const button=e.target.closest('[data-gdd-home-agency]');
      if(!button||!preview.contains(button))return;
      e.preventDefault();openHomeAgency(button.dataset.gddHomeAgency);
    });
    new MutationObserver(()=>renderHomepagePreview()).observe(preview,{childList:true});
    // Chỉ xoay khi đang xem Trang Chủ. Ngừng tạm thời nếu tab ẩn,
    // đang mở chi tiết, hoặc đang tương tác bằng chuột/bàn phím với thẻ.
    setInterval(()=>{
      if(!s.ready||document.hidden||preview.closest('#gdd-directory')?.hidden)return;
      // Không dựng lại khối Chức sắc ngoài vùng nhìn: Safari có thể mất neo cuộn ở chân trang.
      const rect=preview.getBoundingClientRect();
      const viewportHeight=window.visualViewport?.height||window.innerHeight;
      if(!rect.width||!rect.height||rect.bottom<=0||rect.top>=viewportHeight)return;
      // Không tự thay nội dung khi người đọc đang xem danh sách mở rộng.
      if(preview.querySelector('details[open]'))return;
      if(document.querySelector('#detail-overlay')?.hidden===false)return;
      if(preview.contains(document.activeElement)&&document.activeElement?.matches?.(':focus-visible'))return;
      if(window.matchMedia('(hover:hover) and (pointer:fine)').matches&&preview.matches(':hover'))return;
      const published=sorted().filter(p=>p.published);
      if(!homeBranches.some(branch=>
        published.filter(p=>norm(p.branch)===norm(branch)&&!isQuick(p)).length>2))return;
      homeRotationTick++;
      renderHomepagePreview();
    },15000);
  }
  async function init(){try{
    if(readD1){await fetchRows();return}
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    s.client=createClient(cfg.supabaseUrl,cfg.supabasePublishableKey,{auth:{autoRefreshToken:true,persistSession:true}});
    await fetchRows();s.client.auth.onAuthStateChange(()=>setTimeout(()=>fetchRows().catch(()=>{}),250));
  }catch(err){console.warn('[GDD People Organizer]',err);notice.textContent='Cần chạy SQL phân loại Chức sắc rồi tải lại trang.';
    // Chưa chạy SQL hoặc lỗi mạng: giữ nguyên trang Chức sắc gốc.
  }}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
