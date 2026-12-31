# is the bar a false alarm when the page is stopped (put away, or busy) in the middle of a save?
import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
CUR='()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}'
WATCH='''()=>{window.__bars=[];new MutationObserver(()=>{const b=document.querySelector("#lifeBar");const t=b?b.className+" · "+b.innerText.replace(/\\s+/g," ").slice(0,90):"";if(t&&window.__bars[window.__bars.length-1]!==t)window.__bars.push(t)}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,characterData:true})}'''
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(service_workers='block',viewport={'width':1024,'height':768}); pg=c.new_page(); pg.on('pageerror',lambda e:print('ERR',str(e)[:200]))
    pg.goto(U+'favicon.svg'); now=int(time.time()*1000)
    big='<p>'+('word one two three four five six seven eight nine ten '*40)+'</p>'
    d=[{'id':f'x{i}','title':f'T{i}','html':big*6,'text':big[3:-4]*6,'t':now-i*1000,'u':now-i*1000,'src':[],'fv':99,'on':{}} for i in range(60)]
    pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1")}',d); pg.goto(U+'#dvar-edit-x0'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(5000); pg.evaluate(WATCH)
    for name,how in (('stopped 6 s just after the save began','2000'),('frozen as when put away','frz')):
        pg.evaluate('()=>{window.__bars=[]}'); pg.evaluate(CUR); pg.keyboard.type(' and more words here')
        if how=='2000':
            # (as soon as a save begins: the page is stopped for 6 s)
            pg.evaluate('''()=>{const P=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){const r=P.apply(this,a);if(!window.__st){window.__st=1;setTimeout(()=>{const t=performance.now();while(performance.now()-t<6000);window.__st=2},0)}return r}}''')
            pg.wait_for_timeout(16000)
        else:
            cdp=c.new_cdp_session(pg); pg.wait_for_timeout(2100)
            cdp.send('Page.setWebLifecycleState',{'state':'frozen'}); time.sleep(8); cdp.send('Page.setWebLifecycleState',{'state':'active'}); pg.wait_for_timeout(6000)
        print(name,'→',pg.evaluate('window.__bars'),pg.evaluate('window.__st||0'))
    b.close()
