# the other side of saving_asleep.py and saving_stale.py: when what is written really isn't kept anywhere, it must say so, and soon   saving_bar.py [address] [parts]
import os, sys, time, json; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from saving_asleep_parts import SLEEP
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; only=sys.argv[2:]; now=int(time.time()*1000); R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:330],flush=True)
CUR='()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}'
REFUSE=SLEEP.split(" const no=")[0]+''' const bad=()=>new DOMException("Connection to Indexed Database server lost. Refresh the page to try again","UnknownError");IDBFactory.prototype.open=()=>{const r={error:bad()};setTimeout(()=>r.onerror&&r.onerror({target:r}),5);return r};IDBDatabase.prototype.transaction=()=>{throw bad()};window.fetch=()=>Promise.reject(new TypeError("Load failed"))}'''
# full: nothing more goes in anywhere, and it says so
FULL='''()=>{window.__asleep=true;const q=()=>new DOMException("The quota has been exceeded.","QuotaExceededError");Storage.prototype.setItem=()=>{throw q()};const T=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(s,m){if(m!=="readwrite")return T.apply(this,arguments);throw q()}}'''
NOFILE='window.Worker=function(){throw new Error("no workers")}'
SAYS='()=>{const o=[];for(const q of ["#lifeBar","#toast"]){const t=document.querySelector(q);if(t&&(q!=="#toast"||t.classList.contains("show")))o.push(t.innerText.replace(/\\s+/g," "))}const h=document.querySelector(".dv-h");if(h)o.push("["+h.textContent+"]");return o}'
BAD=lambda s: any(w in s for w in ('being kept right now','no room','No room'))
def seed(n=12): return [{'id':f'x{i}','title':f'T{i}','html':f'<p>Paragraph {i} one two three.</p>','text':f'Paragraph {i} one two three.','t':now-i*1000-9e6,'u':now-i*1000-9e6,'src':[],'fv':99,'on':{'s':'genesis'}} for i in range(n)]
def new(b,init=None,over=False):
    c=b.new_context(service_workers='block',viewport={'width':1024,'height':768}); pg=c.new_page()
    if init: pg.add_init_script(init)
    pg.goto(U+'favicon.svg')
    if over: pg.evaluate('d=>new Promise((ok,no)=>{const r=indexedDB.open("tanach-store",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onerror=no;r.onsuccess=()=>{const t=r.result.transaction("kv","readwrite");t.objectStore("kv").put(JSON.stringify(d),"divrei");t.oncomplete=()=>{r.result.close();ok(1)}}})',seed()); pg.evaluate('localStorage.setItem("tanach:over",JSON.stringify(["divrei"]))')
    else: pg.evaluate('d=>localStorage.setItem("tanach:divrei",JSON.stringify(d))',seed())
    pg.evaluate('localStorage.setItem("tanach:rec-seen2","1")'); return c,pg
def until(pg,sec=16):
    t0=time.time()
    while time.time()-t0<sec:
        s=pg.evaluate(SAYS)
        if any(BAD(x) for x in s): return round(time.time()-t0,1),s
        pg.wait_for_timeout(250)
    return None,pg.evaluate(SAYS)
CASES=[('a','the store silent, no file',SLEEP,NOFILE,False,None),('b','the store refusing, no file',REFUSE,NOFILE,False,None),('c','the same, the longest list in the larger store',REFUSE,NOFILE,True,None),('d','… and silent',SLEEP,NOFILE,True,None),
  ('e','the file there, and it stops',SLEEP,None,False,'window.TanachKept.FILE.w.terminate()'),('f','the same, refusing, the larger store',REFUSE,None,True,'window.TanachKept.FILE.w.terminate()'),('g','full everywhere',FULL,NOFILE,False,None),('h','full everywhere, the larger store',FULL,NOFILE,True,None)]
with sync_playwright() as p:
    b=p.chromium.launch()
    for k,name,cut,init,over,more in CASES:
        if only and k not in only: continue
        c,pg=new(b,init,over); pg.goto(U+'#dvar-edit-x3'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500); pg.evaluate(cut); more and pg.evaluate('()=>{'+more+'}'); pg.evaluate(CUR); pg.keyboard.type(' Is this kept?'); t,s=until(pg); ok(f'{k}1 writing; {name}: it says so',t is not None,[t,s]); c.close()
        c,pg=new(b,init,over); pg.goto(U+'#genesis-1-1'); pg.wait_for_timeout(5000); pg.evaluate(cut); more and pg.evaluate('()=>{'+more+'}'); pg.evaluate('document.querySelector("#v-genesis-1-1 .fav-btn").click()'); t,s=until(pg); ok(f'{k}2 a favourite; {name}: it says so',t is not None,[t,s]); c.close()
    b.close()
print(sum(R),'of',len(R))
