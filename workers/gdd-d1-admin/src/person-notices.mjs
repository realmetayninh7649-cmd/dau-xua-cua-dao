// Access-only notification API. Push contains no private names, images, or extracted text.
const enc=new TextEncoder();
const b64=v=>btoa(String.fromCharCode(...new Uint8Array(v))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function allowedPushEndpoint(v){
 if(typeof v!=='string'||v.length>2048)return false;
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&u.pathname.length>1&&(
 u.hostname==='web.push.apple.com'||u.hostname.endsWith('.web.push.apple.com')||u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com');
 }catch{return false}
}
async function pushKey(db){
 let r=await db.prepare('SELECT public_key,private_jwk FROM gdd_private_ocr_push_key WHERE id=1').first();
 if(r)return r;
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const pub=b64(await crypto.subtle.exportKey('raw',pair.publicKey)),priv=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey));
 await db.prepare('INSERT OR IGNORE INTO gdd_private_ocr_push_key(id,public_key,private_jwk) VALUES(1,?,?)').bind(pub,priv).run();
 return db.prepare('SELECT public_key,private_jwk FROM gdd_private_ocr_push_key WHERE id=1').first();
}
// Return fixed diagnostic codes only; never return endpoint tokens, JWTs or private keys.
export const pushDiagnostic=status=>({'-1':'push_signing_failed','-2':'push_timeout','-3':'push_network_failed','-4':'push_redirect_refused','-5':'push_request_invalid'}[status]||'push_service_HTTP_'+status);
export async function sendPush(key,endpoint,fetcher=fetch){
 if(!allowedPushEndpoint(endpoint))return 400;
 let authorization;
 try{
  const aud=new URL(endpoint).origin,head=b64(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'}))),payload=b64(enc.encode(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+3600,sub:'https://dauxuacuadao.info.vn/'})));
  const input=head+'.'+payload;
  const priv=await crypto.subtle.importKey('jwk',JSON.parse(key.private_jwk),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const signature=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},priv,enc.encode(input)));
  if(signature.length!==64||!(/^[A-Za-z0-9_-]{87}$/.test(key.public_key)))return -1;
  authorization='vapid t='+input+'.'+b64(signature)+', k='+key.public_key;
 }catch{return -1}
 // Apple allows an empty payload. Supply an explicit fixed-size body so the runtime
 // constructs a zero-length POST. Never follow redirects carrying VAPID credentials.
 let request;
 const controller=new AbortController();
 try{request=new Request(endpoint,{method:'POST',redirect:'manual',headers:{Authorization:authorization,TTL:'3600',Urgency:'normal'},body:new Uint8Array(0),signal:controller.signal})}catch{return -5}
 const timer=setTimeout(()=>controller.abort(),15000);
 try{
  const r=await fetcher(request);
  if(r.status>=300&&r.status<400)return -4;
  return r.status;
 }catch{return controller.signal.aborted?-2:-3}
 finally{clearTimeout(timer)}
}
async function recordDelivery(db,endpoint,status){
 await db.prepare('INSERT INTO gdd_private_ocr_push_delivery(endpoint,last_status,last_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(endpoint) DO UPDATE SET last_status=excluded.last_status,last_at=CURRENT_TIMESTAMP').bind(endpoint,status).run();
 if(status===404||status===410)await db.prepare('UPDATE gdd_private_ocr_push_devices SET enabled=0 WHERE endpoint=?').bind(endpoint).run();
}
async function sendAndRecord(db,key,endpoint){
 let status=-3;try{status=await sendPush(key,endpoint)}catch{}
 await recordDelivery(db,endpoint,status);return status;
}
async function notifyDevices(db){
 const key=await db.prepare('SELECT public_key,private_jwk FROM gdd_private_ocr_push_key WHERE id=1').first();
 if(!key)return {accepted:0};
 const devices=await db.prepare('SELECT endpoint FROM gdd_private_ocr_push_devices WHERE enabled=1 LIMIT 10').all();let accepted=0;
 for(const d of devices.results||[]){try{
 const s=await sendAndRecord(db,key,d.endpoint);if(s>=200&&s<300)accepted++;
 }catch{/* Persistent notice remains visible even if push delivery fails. */}}
 return {accepted};
}
export function noticeFor(stats,control,budget,now){
 const active=Number(stats.queued||0)+Number(stats.running||0),done=Number(stats.done||0),failed=Number(stats.failed||0);
 const day=new Date(now*1000).toISOString().slice(0,10);
 if(active&&Number(control.pause_until||0)>now)return {kind:'paused',signature:'paused:'+control.pause_until,message:'AI tạm dừng do dịch vụ gặp lỗi hoặc giới hạn. Còn '+active+' tư liệu chờ; bản gốc an toàn.'};
 if(active&&Number(budget||0)+2400>8000)return {kind:'budget',signature:'budget:'+day,message:'Đã chạm ngân sách dự phòng AI hôm nay. Còn '+active+' tư liệu chờ; tự tiếp tục sau khi sang ngày mới.'};
 if(!active&&done+failed>0)return {kind:'finished',signature:'finished:'+done+':'+failed,message:'Đợt xử lý đã kết thúc: '+done+' lượt hoàn tất, '+failed+' lượt cần kiểm tra. Mời xem kết quả và đối chiếu tư liệu chưa xác minh.'};
 if(active&&failed>0)return {kind:'error',signature:'error:'+failed,message:failed+' lượt AI cần kiểm tra; các tư liệu khác vẫn trong hàng đợi.'};
 return {kind:active?'working':'idle',signature:'',message:''};
}
export async function checkPersonNotices(env){
 const db=env.DB;if(!db)return;
 const now=Math.floor(Date.now()/1000),token=crypto.randomUUID();
 const lock=await db.prepare("UPDATE gdd_private_ocr_notice_state SET lease_until=?,lease_token=? WHERE id=1 AND lease_until<=? RETURNING phase,signature").bind(now+120,token,now).first();
 if(!lock)return;
 try{
  const rows=await db.prepare("SELECT state,COUNT(*) AS n FROM gdd_private_person_queue GROUP BY state").all(),stats=Object.fromEntries((rows.results||[]).map(r=>[r.state,r.n]));
  const control=await db.prepare('SELECT pause_until FROM gdd_private_person_queue_control WHERE id=1').first()||{};
  const day=new Date(now*1000).toISOString().slice(0,10),budget=await db.prepare('SELECT neurons FROM gdd_private_person_ai_budget WHERE day=?').bind(day).first();
  const n=noticeFor(stats,control,budget?.neurons||0,now);
  // Persistent notice is inserted before attempting best-effort push. No repeated
  // notifications on identical states; a renewed active phase allows a new completion.
  if(n.message&&lock.signature!==n.signature){
    const id=crypto.randomUUID();
    await db.batch([db.prepare('INSERT INTO gdd_private_ocr_notices(id,kind,message) VALUES(?,?,?)').bind(id,n.kind,n.message),db.prepare('UPDATE gdd_private_ocr_notice_state SET phase=?,signature=? WHERE id=1 AND lease_token=?').bind(n.kind,n.signature,token)]);
    await notifyDevices(db);
  }else if(!n.message&&lock.phase!==n.kind)await db.prepare('UPDATE gdd_private_ocr_notice_state SET phase=?,signature=? WHERE id=1 AND lease_token=?').bind(n.kind,n.signature,token).run();
 }finally{await db.prepare("UPDATE gdd_private_ocr_notice_state SET lease_until=0,lease_token='' WHERE id=1 AND lease_token=?").bind(token).run()}
}
export async function personNoticeAPI(req,env,path,json){
 const db=env.DB;if(!db)return json({error:'notice_unavailable'},503);
 if(req.method==='GET'&&path==='notices'){
  const r=await db.prepare('SELECT id,kind,message,created_at FROM gdd_private_ocr_notices ORDER BY created_at DESC,id DESC LIMIT 20').all();
  return json({notices:r.results||[]});
 }
 if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return json({error:'method_not_allowed'},405);
 if(path==='push/key'){const key=await pushKey(db);return json({public_key:key.public_key})}
 const raw=await req.text();if(raw.length>4096)return json({error:'invalid_request'},400);
 let body;try{body=JSON.parse(raw)}catch{return json({error:'invalid_request'},400)}
 if(!allowedPushEndpoint(body?.endpoint))return json({error:'unsupported_push_endpoint'},400);
 if(path==='push/status'){
  const d=await db.prepare('SELECT d.enabled,s.last_status,s.last_at FROM gdd_private_ocr_push_devices d LEFT JOIN gdd_private_ocr_push_delivery s ON s.endpoint=d.endpoint WHERE d.endpoint=?').bind(body.endpoint).first();
  return json({enabled:Boolean(d?.enabled),last_status:d?.last_status??null,last_at:d?.last_at??null});
 }
 if(path==='push/subscribe'){
  const r=await db.prepare('SELECT COUNT(*) AS n FROM gdd_private_ocr_push_devices WHERE enabled=1 AND endpoint<>?').bind(body.endpoint).first();
  if(Number(r?.n||0)>=10)return json({error:'device_limit'},409);
  await db.prepare('INSERT INTO gdd_private_ocr_push_devices(endpoint,enabled) VALUES(?,1) ON CONFLICT(endpoint) DO UPDATE SET enabled=1').bind(body.endpoint).run();return json({subscribed:true});
 }
 if(path==='push/unsubscribe'){await db.prepare('UPDATE gdd_private_ocr_push_devices SET enabled=0 WHERE endpoint=?').bind(body.endpoint).run();return json({subscribed:false})}
 if(path==='push/test'){
  const d=await db.prepare('SELECT endpoint FROM gdd_private_ocr_push_devices WHERE endpoint=? AND enabled=1').bind(body.endpoint).first();if(!d)return json({error:'not_subscribed'},409);
  const key=await pushKey(db);const s=await sendAndRecord(db,key,d.endpoint);if(s<=0)return json({error:pushDiagnostic(s)},502);
  return s>=200&&s<300?json({accepted:true}):json({error:pushDiagnostic(s)},502);
 }
 return json({error:'not_found'},404);
}
export const PERSON_NOTICE_SW="self.addEventListener('push',event=>{event.waitUntil(self.registration.showNotification('Dấu Xưa Cửa Đạo',{body:'Có cập nhật về tiến độ số hóa. Mở Quản trị để xem chi tiết.',tag:'gdd-private-ocr-'+Date.now(),icon:'/admin/icon-192.png'}))});self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const target=new URL('/admin/person-research',self.location.origin).href;const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of clients){if(c.url===target){await c.focus();return}}await self.clients.openWindow(target)})())});";
