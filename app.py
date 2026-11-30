import os, json, secrets, hmac, sqlite3
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from contextlib import contextmanager
JST=timezone(timedelta(hours=9))
TOKEN=os.environ.get('MISSION_TOKEN') or secrets.token_urlsafe(32)
DB=os.environ.get('MISSION_DB','/tmp/sayaka.sqlite3')
GIFTS={'cheer':['チアポンポン',300,20000],'crown':['新人王クラウン',20,40000],'throne':['王者の門',8,80000],'tiger':['TORAOブレイク',2,100000],'hammer':['覇王ハンマー',10,50000],'glory':['栄光の道',5,100000],'zeus':['ゼウス',2,200000]}
DAYS={'2026-11-30':['cheer','crown','throne','tiger','hammer'],'2026-12-01':['cheer','crown','throne','tiger','hammer'],'2026-12-02':['cheer','crown','throne','tiger','glory'],'2026-12-03':['cheer','crown','throne','tiger','zeus']}
CH={'hammer':[100,400000],'glory':[50,800000],'zeus':[15,2000000]}
def today(): return datetime.now(JST).date().isoformat()
@contextmanager
def db():
 c=sqlite3.connect(DB,timeout=15)
 try:
  with c: yield c
 finally: c.close()
def init():
 with db() as c:
  c.execute('CREATE TABLE IF NOT EXISTS counts(day TEXT,gift TEXT,n INTEGER,PRIMARY KEY(day,gift))')
  c.execute('CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT)')
  if not c.execute("SELECT 1 FROM meta WHERE key='initialized'").fetchone():
   c.executemany('INSERT INTO counts VALUES(?,?,?)',[('2026-11-30','cheer',600),('2026-11-30','crown',7),('2026-11-30','hammer',7)])
   c.execute("INSERT INTO meta VALUES('initialized','yes')")
def state(d):
 with db() as c:
  rows=c.execute('SELECT day,gift,n FROM counts').fetchall()
 vals={(a,b):n for a,b,n in rows}
 def item(k,t,p,n): return dict(key=k,name=GIFTS[k][0],target=t,pt=p,n=n)
 return dict(day=d,days=list(DAYS),daily=[item(k,*GIFTS[k][1:],vals.get((d,k),0)) for k in DAYS[d]],challenge=[item(k,*v,sum(vals.get((a,k),0) for a in DAYS)) for k,v in CH.items()],catalog={k:v[0] for k,v in GIFTS.items()},counts=[list(r) for r in rows],mode='手動同期')
HTML=r'''<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>さやか 年末新人王</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff8f2;color:#472b24;font:16px system-ui,sans-serif}main{max-width:650px;margin:auto;padding:16px}h1{font-size:26px;margin:5px 0}h2{font-size:18px;margin:18px 0 8px}small{color:#795f56}section{background:white;border:1px solid #ecd7c7;border-radius:16px;padding:12px;margin:8px 0}.line{display:flex;justify-content:space-between;gap:8px;font-weight:700}.bar{height:12px;background:#f3e7df;border-radius:12px;overflow:hidden;margin:8px 0}.bar i{display:block;height:100%;background:#eb8c4e}.done{color:#237a49}button,select,input{font:inherit;padding:10px;border:1px solid #d8b7a4;border-radius:9px;background:white;color:inherit}button{background:#9b4428;color:white;border:0}input{max-width:100%}#admin{display:none}body.manage #admin{display:block}#msg{min-height:24px}#rows input{width:100px}.warn{font-size:13px;color:#885735}.controls{display:flex;gap:7px;flex-wrap:wrap}#bonus{background:#ffe4b3;border-radius:12px;padding:10px;font-weight:700}a{color:#9b4428}</style><main>
<h1>さやか🦊🍻 年末新人王</h1><small id="status">接続中…</small><div class="controls"><select id="day" aria-label="日付"></select></div><p id="bonus" hidden>21:00〜23:00 ランキングポイント2倍</p><h2>デイリーミッション（最大2周）</h2><div id="daily"></div><h2>累計チャレンジ</h2><div id="challenge"></div>
<section id="admin"><h2>管理画面</h2><p class="warn">自動取得未接続。公式画面の当日合計を入力してください。無料サーバー再起動で消える場合があるため、バックアップを保存してください。</p><input id="token" type="password" placeholder="管理トークン" autocomplete="off"><div id="rows"></div><p id="msg"></p><div class="controls"><button id="backup">バックアップ保存</button><label>復元 <input type="file" id="restore" accept=".json"></label></div></section><p class="warn">12/1のデイリー条件・初期値は仮設定。公式の進捗を優先。<br>表示はミッションの推計で、公式ランキングではありません。</p></main><script>
const $=id=>document.getElementById(id), admin=location.pathname==='/admin';if(admin)document.body.classList.add('manage');
let data,loaded=false,busy=false;
function fmt(n){return n.toLocaleString('ja-JP')}
function draw(items,el,lap){$(el).innerHTML=items.map(x=>{const max=x.target*lap, n=Math.min(x.n,max), p=Math.min(100,n/max*100);return '<section><div class="line"><span>'+x.name+'</span><span class="'+(n>=max?'done':'')+'">'+fmt(x.n)+' / '+fmt(max)+'</span></div><div class="bar"><i style="width:'+p+'%"></i></div><small>'+(n>=max?'CLEAR！':('残り '+fmt(max-n)+' 個'))+'　獲得 '+fmt(Math.min(lap,Math.floor(x.n/x.target))*x.pt)+' pt'+(lap===2?'　'+Math.min(2,Math.floor(x.n/x.target))+'/2周':'')+'</small></section>'}).join('')}
function adminRows(){if(!admin)return;$('rows').replaceChildren();for(const [k,name] of Object.entries(data.catalog)){let row=document.createElement('p'),label=document.createElement('span'),inp=document.createElement('input'),btn=document.createElement('button');label.textContent=name+' ';inp.type='number';inp.min=0;inp.max=100000;inp.value=data.counts.find(r=>r[0]===data.day&&r[1]===k)?.[2]||0;btn.textContent='保存';btn.onclick=()=>save('/api/correct',{day:data.day,gift:k,n:Number(inp.value)});row.append(label,inp,btn);$('rows').append(row)}}
async function refresh(force=false){if(busy)return;try{let res=await fetch('/api/state?day='+encodeURIComponent($('day').value),{cache:'no-store'});if(!res.ok)throw Error();data=await res.json();if(!loaded){for(const d of data.days){let o=document.createElement('option');o.value=d;o.textContent=d.slice(5).replace('-','/');$('day').append(o)}$('day').value=data.day;loaded=true;force=true}draw(data.daily,'daily',2);draw(data.challenge,'challenge',1);$('bonus').hidden=!['2026-12-01','2026-12-02'].includes(data.day);$('status').textContent='手動同期モード ・ '+new Date().toLocaleTimeString('ja-JP')+' 更新';if(force)adminRows()}catch(e){$('status').textContent='接続できません。再接続中…'}}
async function save(path,body){busy=true;try{let r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+$('token').value},body:JSON.stringify(body)});if(!r.ok)throw Error((await r.json()).error||'保存失敗');$('msg').textContent='保存しました'}catch(e){$('msg').textContent=e.message}finally{busy=false;await refresh(true)}}
$('day').onchange=()=>refresh(true);$('backup').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({counts:data.counts})],{type:'application/json'}));a.download='sayaka-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};$('restore').onchange=async e=>{try{let p=JSON.parse(await e.target.files[0].text());if(confirm('現在の進捗をバックアップで置き換えますか？'))await save('/api/restore',p)}catch(e){$('msg').textContent='ファイル形式が不正です'}};refresh(true);setInterval(refresh,3000);
</script></html>'''
class Handler(BaseHTTPRequestHandler):
 def send(self,status,body,ctype='application/json; charset=utf-8'):
  b=body.encode() if isinstance(body,str) else json.dumps(body,ensure_ascii=False).encode()
  self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
 def do_GET(self):
  u=urlparse(self.path)
  if u.path in ['/','/display','/admin']:return self.send(200,HTML,'text/html; charset=utf-8')
  if u.path=='/health':return self.send(200,{'ok':True})
  if u.path=='/api/state':
   d=parse_qs(u.query).get('day',[today()])[0];d=d if d in DAYS else min(max(today(),min(DAYS)),max(DAYS))
   return self.send(200,state(d))
  return self.send(404,{'error':'not found'})
 def do_POST(self):
  if not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+TOKEN):return self.send(401,{'error':'管理トークンが違います'})
  try:
   size=int(self.headers.get('Content-Length','0'))
   if not 0<size<=50000:raise ValueError('invalid size')
   p=json.loads(self.rfile.read(size));path=urlparse(self.path).path
   def valid(d,k,n):return d in DAYS and k in GIFTS and type(n) is int and 0<=n<=100000
   with db() as c:
    if path=='/api/correct':
     d,k,n=p['day'],p['gift'],p['n']
     if not valid(d,k,n):raise ValueError('入力値が不正です')
     c.execute('INSERT INTO counts VALUES(?,?,?) ON CONFLICT(day,gift) DO UPDATE SET n=excluded.n',(d,k,n))
    elif path=='/api/restore':
     rows=p['counts']
     if not isinstance(rows,list) or len(rows)>28 or any(not valid(*r) for r in rows) or len({(r[0],r[1]) for r in rows})!=len(rows):raise ValueError('バックアップが不正です')
     c.execute('DELETE FROM counts');c.executemany('INSERT INTO counts VALUES(?,?,?)',rows)
    else:return self.send(404,{'error':'not found'})
   return self.send(200,{'ok':True})
  except Exception:return self.send(400,{'error':'入力値またはバックアップ形式が不正です'})
if __name__=='__main__':
 init()
 if not os.environ.get('MISSION_TOKEN'):print('Local admin token: '+TOKEN,flush=True)
 ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','8765'))),Handler).serve_forever()
