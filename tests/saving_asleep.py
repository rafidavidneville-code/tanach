# the part of the browser that keeps things goes to sleep in the middle: nothing may be lost, and no pop-up
import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; only=sys.argv[2:]; R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:330],flush=True)
CUR='()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}'
SLEEP='''()=>{window.__asleep=true;const SM=new Map();for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);SM.set(k,localStorage.getItem(k))}
 Storage.prototype.setItem=function(k,v){SM.set(String(k),String(v))};Storage.prototype.getItem=function(k){return SM.has(String(k))?SM.get(String(k)):null};Storage.prototype.removeItem=function(k){SM.delete(String(k))};
 const no=()=>({set onsuccess(f){},set onerror(f){},set oncomplete(f){},set onabort(f){}});IDBFactory.prototype.open=no;IDBDatabase.prototype.transaction=()=>Object.assign(no(),{objectStore:()=>({put:no,get:no,delete:no,getAllKeys:no,getAll:no,count:no,openCursor:no})});
 window.fetch=()=>new Promise(()=>{})}'''
SLOW='''ms=>{const P=IDBObjectStore.prototype;for(const m of ["put","get","getAllKeys","delete"]){const F=P[m];}
 const T=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...a){const t=T.apply(this,a);let f=null;Object.defineProperty(t,"oncomplete",{set(g){t.addEventListener("complete",()=>setTimeout(()=>g&&g.call(t),ms))}});return t}}'''
WATCH='''()=>{window.__bars=[];const f=()=>{const b=document.querySelector("#lifeBar");const t=b?b.className+" · "+b.innerText.replace(/\\s+/g," ").slice(0,90):"";if(t&&window.__bars[window.__bars.length-1]!==t)window.__bars.push(t)};new MutationObserver(f).observe(document.documentElement,{childList:true,subtree:true,attributes:true,characterData:true})}'''
now=int(time.time()*1000)
def seed(n=30): return [{'id':f'x{i}','title':f'T{i}','html':f'<p>Paragraph {i} one two three.</p><p>Another here, number {i}.</p>','text':f'Paragraph {i} one two three.\n\nAnother here, number {i}.','t':now-i*1000-9e6,'u':now-i*1000-9e6,'src':[],'fv':99,'on':{'s':'genesis'}} for i in range(n)]
def new(b,init=None,w=1024,h=768):
    c=b.new_context(service_workers='block',viewport={'width':w,'height':h}); pg=c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200]))
    if init: pg.add_init_script(init)
    pg.goto(U+'favicon.svg'); pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1")}',seed()); return c,pg
def ls(pg,k): return pg.evaluate('k=>JSON.parse(localStorage.getItem("tanach:"+k)||"null")',k)
def kill(pg):
    import os,signal
    for x in pg.context.browser.new_browser_cdp_session().send('SystemInfo.getProcessInfo')['processInfo']:
        if x['type']=='renderer':
            try: os.kill(x['id'],signal.SIGKILL)
            except Exception: pass
    time.sleep(.8)
def again(c,h):
    pg=c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200])); pg.goto(U+'favicon.svg'); old=ls(pg,'divrei'); pg.goto(U+h); pg.wait_for_timeout(4500); return pg,old
F='()=>{const f=window.TanachKept&&window.TanachKept.FILE;return f?[f.on,f.name,f.n]:null}'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=CrashReporting'])
    if not only or 'a' in only:
        c,pg=new(b); pg.goto(U+'#dvar-edit-x3'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); f0=pg.evaluate(F); pg.evaluate(WATCH); pg.evaluate(CUR); pg.keyboard.type(' FIRST WORDS.'); pg.wait_for_timeout(4000); f1=pg.evaluate(F); ok('a0 the file is there, and not written while the store answers',f1 and f1[0] is True and f1[2]==0,[f0,f1])
        pg.evaluate(SLEEP); pg.evaluate(CUR); pg.keyboard.type(' WRITTEN WHILE IT SLEPT.',delay=30); pg.wait_for_timeout(5500); lab=pg.evaluate('document.querySelector(".dv-h").textContent'); ok('a1 no pop-up, and it says saved',pg.evaluate('window.__bars')==[] and lab.startswith('Saved'),[pg.evaluate('window.__bars'),lab,pg.evaluate(F)])
        pg.keyboard.type(' AND MORE.'); pg.wait_for_timeout(9000); ok('a2 still none, and it is not opened again in the middle of writing',pg.evaluate('window.__bars')==[] and pg.evaluate('window.__asleep'),[pg.evaluate('window.__bars'),pg.evaluate(F),pg.errs])
        kill(pg); q,old=again(c,'#dvar-edit-x3'); o=next(x for x in old if x['id']=='x3'); t=next(x for x in ls(q,'divrei') if x['id']=='x3'); ok('a3 closed, opened: the browser had lost it, and all of it is back','SLEPT' not in o['html'] and 'SLEPT.' in t['html'] and 'AND MORE.' in t['html'] and 'AND MORE' in q.evaluate('document.querySelector("#app [contenteditable=true]").innerText'),[o['html'][-60:],t['html'][-80:],q.evaluate('[...document.querySelectorAll(".toast")].map(x=>x.innerText)')]); ok('a4 no errors',not q.errs,q.errs); ok('a5 thirty there',len(ls(q,'divrei'))==30,len(ls(q,'divrei'))); c.close()
    if not only or 'b' in only:
        c,pg=new(b); pg.goto(U+'#genesis-1-1'); pg.wait_for_timeout(5000); pg.evaluate(WATCH); pg.evaluate(SLEEP); pg.evaluate('document.querySelector("#v-genesis-1-1 .fav-btn").click()'); pg.evaluate('document.querySelector("#settingsBtn").click()'); pg.wait_for_timeout(300); pg.evaluate('document.querySelector(\'#settingsBody .seg[data-key="theme"] [data-v="dark"]\').click()'); pg.wait_for_timeout(2500); ok('b1 no pop-up',pg.evaluate('window.__bars')==[],[pg.evaluate('window.__bars'),pg.evaluate(F)])
        kill(pg); q,old=again(c,'#genesis-1-1'); ok('b2 the favourite and the setting are back',len(ls(q,'favourites') or [])==1 and ls(q,'settings')['theme']=='dark' and q.evaluate('document.documentElement.dataset.theme')=='dark',[ls(q,'favourites'),(ls(q,'settings') or {}).get('theme'),q.evaluate('document.documentElement.dataset.theme')]); c.close()
    if not only or 'c' in only:
        c,pg=new(b); pg.goto(U+'#dvar-new'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); pg.evaluate(WATCH); pg.evaluate(SLEEP); pg.evaluate(CUR); pg.keyboard.type('A new one with no title yet, and the store is asleep.'); pg.wait_for_timeout(4500); ok('c1 no pop-up',pg.evaluate('window.__bars')==[],[pg.evaluate('window.__bars'),pg.evaluate('document.querySelector(".dv-h").textContent')])
        kill(pg); q,old=again(c,'#divrei-torah'); d=ls(q,'divrei'); ok('c2 it is back, in the list',len(old)==30 and len(d)==31 and any('store is asleep' in x['html'] for x in d),[len(old),len(d)]); c.close()
    if not only or 'd' in only:
        c,pg=new(b); pg.goto(U+'#dvar-edit-x4'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); pg.evaluate(SLEEP); pg.evaluate(CUR); pg.keyboard.type(' BEFORE THE REST.'); t0=time.time()
        while time.time()-t0<75 and pg.evaluate('!!window.__asleep'): pg.wait_for_timeout(1000)
        dt=time.time()-t0; pg.wait_for_timeout(4500); t=next(x for x in ls(pg,'divrei') if x['id']=='x4'); ok('d1 left alone, it opens again by itself after some 45 s, with everything',40<dt<70 and 'BEFORE THE REST' in t['html'] and 'BEFORE THE REST' in pg.evaluate('document.querySelector("#app [contenteditable=true]").innerText'),[round(dt),t['html'][-50:],pg.evaluate('location.hash')]); ok('d2 noted',any('opened again' in x[1] for x in (pg.evaluate('JSON.parse(localStorage.getItem("tanach:keptlog")||"[]")'))),pg.evaluate('JSON.parse(localStorage.getItem("tanach:keptlog")||"[]")')); c.close()
    if not only or 'e' in only:
        c,pg=new(b); pg.goto(U+'#dvar-edit-x5'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); pg.evaluate(CUR); pg.keyboard.type(' JUST BEFORE I WENT.')
        H='''h=>{Object.defineProperty(document,"visibilityState",{value:h?"hidden":"visible",configurable:true});Object.defineProperty(document,"hidden",{value:h,configurable:true});document.dispatchEvent(new Event("visibilitychange"))}'''
        pg.evaluate(SLEEP); pg.evaluate(H,True); pg.wait_for_timeout(3000); pg.evaluate(H,False); t0=time.time()
        while time.time()-t0<30 and pg.evaluate('!!window.__asleep'): pg.wait_for_timeout(250)
        dt=time.time()-t0; pg.wait_for_timeout(4500); t=next(x for x in ls(pg,'divrei') if x['id']=='x5'); ok('e1 come back to, untouched: opened again within seconds, with everything',dt<12 and 'JUST BEFORE I WENT' in t['html'],[round(dt,1),t['html'][-50:]]); c.close()
    if not only or 'f' in only:
        c,pg=new(b,'window.Worker=function(){throw new Error("no workers")}'); pg.goto(U+'#dvar-edit-x6'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); pg.evaluate(WATCH); pg.evaluate(CUR); pg.keyboard.type(' Normal.'); pg.wait_for_timeout(3500); l1=pg.evaluate('document.querySelector(".dv-h").textContent'); pg.evaluate(SLEEP); pg.evaluate(CUR); pg.keyboard.type(' AT RISK.'); pg.wait_for_timeout(11000); ok('f1 with no file: saved as before, and the bar when it isn’t',l1.startswith('Saved') and any('Nothing you write' in x for x in pg.evaluate('window.__bars')),[l1,pg.evaluate('window.__bars'),pg.evaluate(F)]); c.close()
    if not only or 'h' in only:
        c,pg=new(b); pg.goto(U+'#dvar-edit-x7'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); pg.evaluate(WATCH); pg.evaluate('window.__here=1'); pg.evaluate(SLOW,6000); pg.evaluate(CUR); pg.keyboard.type(' SLOWLY KEPT.'); pg.wait_for_timeout(16000); ok('h1 only slow: no pop-up, not opened again',pg.evaluate('window.__bars')==[] and pg.evaluate('window.__here')==1 and pg.evaluate('document.querySelector(".dv-h").textContent').startswith('Saved'),[pg.evaluate('window.__bars'),pg.evaluate('document.querySelector(".dv-h").textContent'),pg.evaluate(F)]); c.close()
    if not only or 'w' in only:      # two windows, each with its own file
        c,pg=new(b); pg.goto(U+'#dvar-edit-x8'); pg.wait_for_timeout(4500); q=c.new_page(); q.goto(U+'#dvar-edit-x9'); q.wait_for_timeout(5500); f=[pg.evaluate(F),q.evaluate(F)]
        for z,w in ((pg,' ONE WINDOW.'),(q,' THE OTHER.')): z.bring_to_front(); z.evaluate(SLEEP); z.evaluate(CUR); z.keyboard.type(w); z.wait_for_timeout(4000)
        kill(pg); kill(q); z,old=again(c,'#divrei-torah'); d=ls(z,'divrei'); ok('w1 two windows, both back',f[0][1]!=f[1][1] and 'ONE WINDOW' in next(x for x in d if x['id']=='x8')['html'] and 'THE OTHER' in next(x for x in d if x['id']=='x9')['html'],[f,[x['html'][-40:] for x in d if x['id'] in ('x8','x9')]]); c.close()
    b.close()
print(sum(R),'of',len(R))
