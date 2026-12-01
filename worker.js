const gifts={cheer:['チアポンポン',300,20000],crown:['新人王クラウン',20,40000],throne:['王者の門',8,80000],tiger:['TORAOブレイク',2,100000],hammer:['覇王ハンマー',10,50000],glory:['栄光の道',5,100000],zeus:['ゼウス',2,200000]};
const common=['cheer','crown','throne','tiger'];
const days={'2026-11-30':[...common,'hammer'],'2026-12-01':[...common,'hammer'],'2026-12-02':[...common,'glory'],'2026-12-03':[...common,'zeus']};
const challenge={hammer:[100,400000],glory:[50,800000],zeus:[15,2000000]};
const jstDate=t=>new Date(t+32400000).toISOString().slice(0,10);
const date=()=>jstDate(Date.now());
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const giftKeys=Object.fromEntries(Object.entries(gifts).map(([k,v])=>[norm(v[0]),k]));
const eventId=v=>typeof v==='string'&&v.length>0&&v!=='0'&&v.length<=100?v:typeof v==='number'&&Number.isSafeInteger(v)&&v>0?String(v):null;
function parseGift(m,start,now){
 if(m?.type!=='WebcastGiftMessage'||!m.data)return null;
 const d=m.data,g=d.gift||d.giftDetails||{},c=d.common||{};
 const name=String(g.name||d.giftName||'').slice(0,100);
 const giftId=eventId(d.giftId||g.id);
 const type=Number(g.type??d.giftType);
 const end=d.repeatEnd===true||d.repeatEnd===1||d.repeatEnd==='1'||d.repeatEnd==='true';
 if(type===1&&!end)return null;
 if(!Number.isInteger(type)&&!end)return null;
 const n=Number(d.repeatCount??1);
 const id=eventId(c.msgId??d.msgId??m.msgId);
 let at=Number(c.createTime??d.createTime);
 if(at>0&&at<1e12)at*=1000;
 if(!id||!Number.isInteger(n)||n<1||n>10000||!Number.isFinite(at)||at<start||at>now+60000)return null;
 const day=jstDate(at);
 if(!Object.hasOwn(days,day))return null;
 return {id,day,n,key:giftKeys[norm(name)]||null,name,giftId};
}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const html=String.raw`<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>さやか 年末新人王</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff7ef;color:#4c3027;font:16px system-ui,sans-serif}main{max-width:600px;margin:auto;padding:14px}h1{font-size:25px;margin:0}h2{font-size:18px;margin:16px 0 6px}section{padding:10px 13px;margin:7px 0;border-radius:13px;background:white;border:1px solid #ead8ca}.line{display:flex;justify-content:space-between;font-weight:700;gap:10px}.bar{height:9px;margin:6px 0;background:#f3e4db;border-radius:10px;overflow:hidden}.bar i{display:block;background:#ed9857;height:100%}small{color:#795b50}.done{color:#237e51}button,input,select{font:inherit;padding:9px;border-radius:8px;border:1px solid #d9bba7;background:white;color:inherit}button{background:#a1492b;color:white;border:0}#admin{display:none}body.admin #admin{display:block}#bonus{padding:10px;background:#ffe2b2;border-radius:10px;font-weight:bold}#rows input{width:95px}#rows label{display:block;margin:5px 0}.muted{font-size:12px;color:#795b50}
</style><main><h1>さやか🦊🍻 年末新人王</h1><small id="status">接続中…</small><p><select id="day" aria-label="日付"></select></p><div id="bonus" hidden>21:00〜23:00 ランキングポイント2倍</div><h2>デイリーミッション（2周）</h2><div id="daily"></div><h2>累計チャレンジ</h2><div id="challenge"></div><section id="admin"><h2>LIVE自動集計（試験版）</h2><p>対象：@23sayaka。配信者の了承を得てから開始してください。</p><p id="liveDetail"></p><label for="token">管理トークン（Cloudflareで設定したパスワード）</label><input id="token" type="password" placeholder="管理トークン" autocomplete="off" style="display:block;width:100%;margin:6px 0 10px"><button id="liveStart">自動集計を開始（最大8時間）</button> <button id="liveStop">停止</button><p id="liveMessage" role="status" style="font-weight:bold;overflow-wrap:anywhere"></p><p class="muted">開始前のギフトは公式画面から補正。手動修正は停止してから行うと安全です。</p><h2>進捗の更新</h2><p>公式画面の当日合計を入力。</p><div id="rows"></div><p id="message"></p><button id="backup">バックアップ</button> <label>復元<input id="restore" type="file" accept=".json"></label></section><p class="muted">11/30の初期値は以前のスクリーンショットに基づく。12/1の条件は仮設定。公式進捗を優先。</p></main><script>
const $=s=>document.getElementById(s);const admin=location.pathname==='/admin';if(admin)document.body.classList.add('admin');let state,loaded=false,busy=false;
const fmt=n=>n.toLocaleString('ja-JP');
function render(id,items,laps){$(id).innerHTML=items.map(x=>{let max=x.target*laps,p=Math.min(100,x.n/max*100),lap=Math.min(laps,Math.floor(x.n/x.target));return '<section><div class="line"><span>'+x.name+'</span><span class="'+(x.n>=max?'done':'')+'">'+fmt(x.n)+' / '+fmt(max)+'</span></div><div class="bar"><i style="width:'+p+'%"></i></div><small>'+(x.n>=max?'CLEAR！':'残り '+fmt(max-x.n)+' 個')+'　'+fmt(lap*x.pt)+' pt　'+(laps===2?lap+'/2周':'')+'</small></section>'}).join('')}
function inputs(){if(!admin)return;$('rows').replaceChildren();for(const [key,name] of Object.entries(state.catalog)){let row=document.createElement('p'),label=document.createElement('label'),inp=document.createElement('input'),b=document.createElement('button');label.textContent=name;inp.type='number';inp.min=0;inp.max=100000;inp.value=state.counts[state.day]?.[key]||0;b.textContent='保存';b.onclick=()=>save('/api/correct',{day:state.day,gift:key,n:Number(inp.value)});row.append(label,inp,b);$('rows').append(row)}}
async function refresh(force=false){if(busy)return;try{let r=await fetch('/api/state?day='+encodeURIComponent($('day').value),{cache:'no-store'});if(!r.ok)throw Error();state=await r.json();if(!loaded){for(let d of state.days){let o=document.createElement('option');o.value=d;o.textContent=d.slice(5).replace('-','/');$('day').append(o)}$('day').value=state.day;loaded=true;force=true}render('daily',state.daily,2);render('challenge',state.challenge,1);$('bonus').hidden=!['2026-12-01','2026-12-02'].includes(state.day);$('status').textContent=(state.live?.enabled?'LIVE自動集計（試験版）・ '+state.live.status:'手動同期')+' ・ '+new Date().toLocaleTimeString('ja-JP')+' 更新';$('liveDetail').textContent=(state.live?.status||'停止中')+(state.live?.unknown?' / 未照合ギフト：'+state.live.unknown:'');if(force)inputs()}catch(e){$('status').textContent='接続エラー・再試行中'}}
async function save(path,body){if(busy)return;const live=path.includes('/live/'),msg=$(live?'liveMessage':'message');const token=$('token').value;if(!token){msg.textContent='管理トークンを入力してください';$('token').focus();return;}busy=true;msg.textContent='処理中…';$('liveStart').disabled=true;$('liveStop').disabled=true;try{let r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(body)});let result;try{result=await r.json()}catch{throw Error('サーバーエラー HTTP '+r.status)}if(!r.ok)throw Error(result.error||'HTTP '+r.status);msg.textContent=live?(path.endsWith('/start')?'開始を受け付けました。接続状況を確認してください。':'停止しました'):'保存しました'}catch(e){msg.textContent=e.message||'保存に失敗'}finally{busy=false;$('liveStart').disabled=false;$('liveStop').disabled=false;await refresh(true)}}
$('liveStart').onclick=()=>save('/api/live/start',{});$('liveStop').onclick=()=>save('/api/live/stop',{});$('day').onchange=()=>refresh(true);$('backup').onclick=()=>{if(!state)return;let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state.counts)],{type:'application/json'}));a.download='sayaka-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};$('restore').onchange=async e=>{try{let data=JSON.parse(await e.target.files[0].text());if(confirm('現在の進捗を置き換えますか？'))await save('/api/restore',data)}catch(e){$('message').textContent='不正なファイル'}};refresh(true);setInterval(refresh,10000);
</script></html>`;
export class MissionStore{
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS counts(day TEXT,gift TEXT,n INTEGER,PRIMARY KEY(day,gift))');this.sql.exec('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY)');
 this.sql.exec('CREATE TABLE IF NOT EXISTS live_cfg(k TEXT PRIMARY KEY,v INTEGER)');
 this.sql.exec('CREATE TABLE IF NOT EXISTS live_seen(id TEXT PRIMARY KEY)');
 this.sql.exec('CREATE TABLE IF NOT EXISTS live_diag(k TEXT PRIMARY KEY,v TEXT)');
 this.socket=null;this.connecting=false;this.liveStatus='停止中';this.unknown='';
 ctx.storage.transactionSync(()=>{if(!this.sql.exec("SELECT k FROM meta WHERE k='seed'").toArray().length){for(const [k,n] of Object.entries({cheer:600,crown:7,hammer:7}))this.sql.exec('INSERT INTO counts VALUES(?,?,?)','2026-11-30',k,n);this.sql.exec("INSERT INTO meta VALUES('seed')")}})}
 liveConfig(){return Object.fromEntries(this.sql.exec('SELECT k,v FROM live_cfg').toArray().map(r=>[r.k,r.v]));}
 setDiag(v){this.sql.exec("INSERT INTO live_diag VALUES('status',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",v);}
 liveInfo(){const cfg=this.liveConfig();const enabled=(cfg.until||0)>Date.now();const last=this.sql.exec("SELECT v FROM live_diag WHERE k='status'").toArray()[0]?.v||'';return {enabled,status:enabled?(this.liveStatus==='停止中'?'接続待機中':this.liveStatus):(last.startsWith('停止：')?last:'停止中'),unknown:this.unknown};}
 setConfig(k,v){this.sql.exec('INSERT INTO live_cfg VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',k,v);}
 closeLive(){const ws=this.socket;this.socket=null;if(ws)try{ws.close(1000,'stop')}catch{}}
 async stopLive(){this.setConfig('until',0);this.closeLive();this.liveStatus='停止中';this.setDiag('');await this.ctx.storage.deleteAlarm();}
 async alarm(){
  const cfg=this.liveConfig();
  if(!(cfg.until>Date.now())){this.closeLive();this.liveStatus='停止中';await this.ctx.storage.deleteAlarm();return;}
  await this.ctx.storage.setAlarm(Math.min(cfg.until,Date.now()+60000));
  if(!this.socket&&!this.connecting)await this.connectLive(cfg);
 }
 async connectLive(cfg){
  if(this.connecting||this.socket)return;
 if(!this.env.EULER_API_KEY){this.liveStatus='EULER_API_KEY 未設定';this.setDiag('停止：EULER_API_KEY 未設定');this.setConfig('until',0);await this.ctx.storage.deleteAlarm();return;}
  this.connecting=true;this.liveStatus='接続中';
  try{
   const url=new URL('https://ws.eulerstream.com/');
   url.searchParams.set('uniqueId','23sayaka');
   url.searchParams.set('apiKey',this.env.EULER_API_KEY);
   url.searchParams.set('features.schemaVersion','v2');
   url.searchParams.set('features.rawMessages','false');
   url.searchParams.set('features.bundleEvents','true');
   const res=await fetch(url.toString(),{headers:{Upgrade:'websocket'},redirect:'manual',signal:AbortSignal.timeout(15000)});
   const ws=res.webSocket;
   if(!ws){this.liveStatus='接続失敗 HTTP '+res.status;if([400,401,403].includes(res.status)){this.setDiag('停止：'+this.liveStatus);this.setConfig('until',0);await this.ctx.storage.deleteAlarm();}return;}
   ws.accept();
   if(this.liveConfig().until!==cfg.until||cfg.until<=Date.now()){ws.close(1000,'stop');return;}
   this.socket=ws;this.liveStatus='LIVE接続待機中';
   ws.addEventListener('message',evt=>{
    if(this.socket!==ws||cfg.until<=Date.now())return;
    try{
     if(typeof evt.data!=='string')return;
     const frame=JSON.parse(evt.data);
     for(const m of Array.isArray(frame.messages)?frame.messages:[frame]){
      if(m.type==='room.status'){
       const statuses={connected:'LIVE接続中',connecting:'接続中',reconnecting:'再接続中',offline:'配信待ち',ended:'配信終了',error:'接続エラー'};
       this.liveStatus=statuses[m.data?.state]||this.liveStatus;
      }
      if(m.type==='roomInfo'||m.type==='tiktok.connect')this.liveStatus='LIVE接続中';
      const g=parseGift(m,cfg.start,Date.now());
      if(!g)continue;
      this.liveStatus='LIVE接続中';
      if(!g.key){this.unknown=(g.name||'名称不明')+(g.giftId?' (ID '+g.giftId+')':'');continue;}
      this.ctx.storage.transactionSync(()=>{
       if(this.sql.exec('SELECT id FROM live_seen WHERE id=?',g.id).toArray().length)return;
       this.sql.exec('INSERT INTO live_seen VALUES(?)',g.id);
       this.sql.exec('INSERT INTO counts VALUES(?,?,?) ON CONFLICT(day,gift) DO UPDATE SET n=MIN(100000,counts.n+excluded.n)',g.day,g.key,g.n);
      });
     }
    }catch{this.liveStatus='受信データ処理エラー';}
   });
   ws.addEventListener('close',evt=>{
    if(this.socket!==ws)return;this.socket=null;
    this.liveStatus=evt.code===4404?'配信待ち':'接続終了（'+evt.code+'）';
    if([4400,4401,4403].includes(evt.code)){const reasons={4400:'接続オプション不正',4401:'Euler APIキー認証失敗',4403:'Euler接続権限なし'};this.setDiag('停止：'+reasons[evt.code]+' ('+evt.code+')');this.setConfig('until',0);this.ctx.waitUntil(this.ctx.storage.deleteAlarm());}
   });
   ws.addEventListener('error',()=>{if(this.socket===ws){this.closeLive();this.liveStatus='接続エラー・再試行待ち';}});
  }catch{this.liveStatus='接続エラー・再試行待ち';}finally{this.connecting=false;}
 }
 async fetch(req){let u=new URL(req.url);let d=u.searchParams.get('day');let keys=Object.keys(days);if(!Object.hasOwn(days,d))d=date()<keys[0]?keys[0]:date()>keys[3]?keys[3]:date();
 if(req.method==='GET'&&u.pathname==='/api/state'){let counts=Object.fromEntries(keys.map(k=>[k,{}]));for(let r of this.sql.exec('SELECT * FROM counts'))counts[r.day][r.gift]=r.n;let item=(k,t,p,n)=>({key:k,name:gifts[k][0],target:t,pt:p,n});return json({day:d,days:keys,counts,live:this.liveInfo(),catalog:Object.fromEntries(Object.entries(gifts).map(([k,v])=>[k,v[0]])),daily:days[d].map(k=>item(k,...gifts[k].slice(1),counts[d][k]||0)),challenge:Object.entries(challenge).map(([k,v])=>item(k,...v,keys.reduce((n,d)=>n+(counts[d][k]||0),0)))})}
 if(req.method!=='POST')return json({error:'not found'},404);
 if(!this.env.MISSION_TOKEN)return json({error:'管理トークン未設定'},503);
 if(req.headers.get('Authorization')!=='Bearer '+this.env.MISSION_TOKEN)return json({error:'管理トークンが違います'},401);
 if(u.pathname==='/api/live/start'){
 if(!this.env.EULER_API_KEY)return json({error:'EULER_API_KEY 未設定：CloudflareのProductionを確認'},503);
 if(!Object.hasOwn(days,date()))return json({error:'イベント期間外'},400);
 if(this.liveConfig().until>Date.now())return json({ok:true});
 this.closeLive();const now=Date.now();
 this.ctx.storage.transactionSync(()=>{this.setConfig('start',now);this.setConfig('until',Math.min(now+8*3600000,Date.parse('2026-12-04T00:00:00+09:00')));});
 this.unknown='';this.liveStatus='接続待機中';this.setDiag('');await this.ctx.storage.setAlarm(now+1000);return json({ok:true});
 }
 if(u.pathname==='/api/live/stop'){await this.stopLive();return json({ok:true});}
 try{let raw=await req.text();if(raw.length>10000)throw Error();let p=JSON.parse(raw);let valid=(d,k,n)=>Object.hasOwn(days,d)&&Object.hasOwn(gifts,k)&&Number.isInteger(n)&&n>=0&&n<=100000;
 if(u.pathname==='/api/correct'){if(!valid(p.day,p.gift,p.n))throw Error();this.sql.exec('INSERT INTO counts VALUES(?,?,?) ON CONFLICT(day,gift) DO UPDATE SET n=excluded.n',p.day,p.gift,p.n)}
 else if(u.pathname==='/api/restore'){let rows=[];for(let [d,obj] of Object.entries(p))for(let [k,n] of Object.entries(obj)){if(!valid(d,k,n))throw Error();rows.push([d,k,n])}if(rows.length>28)throw Error();this.ctx.storage.transactionSync(()=>{this.sql.exec('DELETE FROM counts');for(let row of rows)this.sql.exec('INSERT INTO counts VALUES(?,?,?)',...row)})}
 else return json({error:'not found'},404);return json({ok:true})}catch(e){return json({error:'入力値が不正です'},400)}}
}
export default {async fetch(req,env){let p=new URL(req.url).pathname;if(req.method==='GET'&&['/','/display','/admin'].includes(p))return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});if(p==='/health')return json({ok:true});if(p.startsWith('/api/'))return env.MISSIONS.get(env.MISSIONS.idFromName('sayaka-2026')).fetch(req);return json({error:'not found'},404)}};
