# an older copy never takes the place of a newer one; the versions of one device are put back on another; and nothing is said to be lost that isn't
#   saving_stale.py [address] [parts: a b c d e f g h]
import os, sys, time, json; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
from account import *
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; only=sys.argv[2:]; now=int(time.time()*1000); R=[]; DAY=864e5
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:330],flush=True)
IPAD='Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'; PHONE=IPAD.replace('iPad; CPU OS','iPhone; CPU iPhone OS')
def dev(b,fs,seed=None,phone=False,meta=None):
    c=b.new_context(viewport={'width':390,'height':844} if phone else {'width':1024,'height':768},service_workers='block',has_touch=True,user_agent=PHONE if phone else IPAD); c.route('https://firestore.googleapis.com/**',lambda r:fs.route(r)); pg=c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200]))
    pg.goto(U+'favicon.svg'); pg.evaluate('o=>{for(const k in o)localStorage.setItem("tanach:"+k,JSON.stringify(o[k]));localStorage.setItem("tanach:rec-seen2","1")}',dict(seed or {},**({'syncmeta':meta} if meta else {}))); pg.evaluate(ACCT); pg.c=c; return pg
D=lambda pg,i='aa1': next((x for x in (pg.evaluate('()=>JSON.parse(localStorage.getItem("tanach:divrei")||"[]")')) if x['id']==i),None)
A=lambda fs,i='aa1': next((x for x in ((fs.val('divrei') or {}).get('data') or []) if x['id']==i),None)
CUR='()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}'
ED=lambda pg: pg.evaluate('()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();return e?e.innerText:null}')
TOASTS='()=>{window.__said=[];new MutationObserver(()=>{for(const q of ["#toast","#lifeBar"]){const t=document.querySelector(q);const x=t&&(q!=="#toast"||t.classList.contains("show"))?t.innerText.replace(/\\s+/g," ").slice(0,150):"";if(x&&!window.__said.includes(x))window.__said.push(x)}}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,characterData:true})}'
SAID=lambda pg: pg.evaluate('window.__said||[]')
def wake(pg): pg.evaluate('''()=>{for(const h of [true,false]){Object.defineProperty(document,"visibilityState",{value:h?"hidden":"visible",configurable:true});Object.defineProperty(document,"hidden",{value:h,configurable:true});document.dispatchEvent(new Event("visibilitychange"))}}''')
def rounds(pgs,n=2):
    for _ in range(n):
        for x in pgs: wake(x); x.wait_for_timeout(2200)
P1='<p>The first thing to know is that the pattern runs through all of Sefer Bereishit, from Avraham to Yosef.</p>'
MORE=''.join(f'<p>Paragraph number {i} that was written later on the iPad, with a thought of its own about the brothers and their father.</p>' for i in range(1,9))
OLD=P1+'<p>And then the brothers came.</p>'; NEW=P1+'<p>And then the brothers came down to Egypt.</p>'+MORE
def run(b):
    w=lambda p: not only or p in only
    if w('a'):   # as it happened: the phone has the words of two days ago, last opened with the site as it was before, and their time is later than the iPad's
        fs=FS2(); new=dt('aa1','The Pattern',NEW,now-5*3600e3); old=dt('aa1','The Pattern',OLD,now-60e3); oth=dt('bb2','Another','<p>Nothing here</p>',now-DAY)
        I=dev(b,fs,{'divrei':[new,oth]}); I.goto(U+'#divrei-torah'); I.wait_for_timeout(4500); ok('a1 the iPad’s is in the account','Paragraph number 8' in A(fs)['html'],len(A(fs)['html']))
        F=dev(b,fs,{'divrei':[old,oth]},True); F.goto(U+'#dvar-aa1'); F.evaluate(TOASTS); F.wait_for_timeout(5000); ok('a2 the phone has the newer now, and shows it','Paragraph number 8' in D(F)['html'] and 'Paragraph number 8' in F.evaluate('document.querySelector("#app").innerText'),len(D(F)['html']))
        rounds([I,F]); ok('a3 the iPad still has it, and so has the account','Paragraph number 8' in D(I)['html'] and 'Paragraph number 8' in A(fs)['html'],[len(D(I)['html']),len(A(fs)['html'])])
        F.goto(U+'#recover-aa1'); F.wait_for_timeout(2500); t=F.evaluate('document.querySelector(".rcv").innerText'); ok('a4 the older copy is kept with the versions','missing' in t and len(F.query_selector_all('.rc-v'))>=1,t.replace('\n',' ')[:220]); ok('a5 no errors',not(I.errs+F.errs),(I.errs+F.errs)[:3]); [x.c.close() for x in (I,F)]
    if w('b'):   # the phone, without internet, opens the old words in the editor (its own links come to them, with a new time), while they are written on with the iPad
        fs=FS2(); base=[dt('aa1','The pattern of things',OLD.replace('the brothers came','(Bereishit 37:2) the brothers came'),now-2*DAY,fv=1)]
        I=dev(b,fs,{'divrei':base}); F=dev(b,fs,{'divrei':base},True)
        for x in (I,F): x.goto(U+'#dvar-aa1'); x.wait_for_timeout(4000)
        F.c.set_offline(True) if False else None; fs.fail=None; off=[True]; F.c.unroute('https://firestore.googleapis.com/**'); F.c.route('https://firestore.googleapis.com/**',lambda r: r.abort() if off[0] else fs.route(r))
        I.goto(U+'#dvar-edit-aa1'); I.wait_for_timeout(2500); I.evaluate(CUR); I.keyboard.type(' A few words more, by hand, on the iPad.'); I.wait_for_timeout(5000); ok('b1 the iPad’s words are in the account, and counted','by hand, on the iPad' in A(fs)['html'] and A(fs).get('rv'),A(fs).get('rv'))
        F.evaluate('location.hash="#dvar-edit-aa1"'); F.wait_for_timeout(6000); F.evaluate('()=>{const e=document.querySelector("#dvTitle");e.value=e.value+"";e.focus();e.blur()}'); F.wait_for_timeout(5000); F.evaluate('location.hash="#dvar-aa1"'); F.wait_for_timeout(1500); d=D(F); ok('b2 (the phone’s old words have the later time)',d['u']>A(fs)['u'] or d['u']>now-2*DAY,[d['u'],A(fs)['u'],d.get('rv'),d['title']])
        off[0]=False; rounds([F,I],3); ok('b3 the iPad’s words are on the phone, and stay on the iPad',all('by hand, on the iPad' in q['html'] for q in (D(F),D(I),A(fs))),[q['html'][-60:] for q in (D(F),D(I),A(fs))]); ok('b4 no errors',not(I.errs+F.errs),(I.errs+F.errs)[:3]); [x.c.close() for x in (I,F)]
    if w('c'):   # … and a word is written there, in the old words, before the phone has heard of the new ones
        fs=FS2(); base=[dt('aa1','The Pattern',OLD,now-2*DAY)]; I=dev(b,fs,{'divrei':base}); off=[False]; F=dev(b,fs,{'divrei':base},True); F.c.unroute('https://firestore.googleapis.com/**'); F.c.route('https://firestore.googleapis.com/**',lambda r: r.abort() if off[0] else fs.route(r))
        for x in (I,F): x.goto(U+'#dvar-aa1'); x.wait_for_timeout(4000)
        off[0]=True; I.goto(U+'#dvar-edit-aa1'); I.wait_for_timeout(2500); I.evaluate(CUR)
        for i in range(1,7): I.keyboard.press('Enter'); I.keyboard.type(f'Paragraph number {i} that was written on the iPad while the phone was in a drawer.')
        I.wait_for_timeout(5000); F.evaluate('location.hash="#dvar-edit-aa1"'); F.wait_for_timeout(3000); F.evaluate(CUR); F.keyboard.type(' Phone note.'); F.wait_for_timeout(4000); ok('c1 written on both','Phone note' in D(F)['html'] and 'number 6' in A(fs)['html'],[D(F).get('rv'),A(fs).get('rv')])
        F.evaluate(TOASTS); off[0]=False; rounds([F,I],3); ok('c2 the one with much more stays, on both',all('number 6' in q['html'] for q in (D(F),D(I),A(fs))),[q['html'][-50:] for q in (D(F),D(I),A(fs))]); ok('c3 he is told',any('two of your devices' in t or 'other device' in t for t in SAID(F)+SAID(I)),SAID(F)+SAID(I))
        F.evaluate('location.hash="#recover-aa1"'); F.wait_for_timeout(3500); ok('c4 the phone’s is kept','Phone note' in json.dumps(F.evaluate('async()=>(await window.TanachKept.versions("aa1")).map(v=>v.x.html)')),F.evaluate('document.querySelector(".rcv").innerText').replace('\n',' ')[:200])
        n0=len(fs.log); rounds([F,I],3); ok('c5 and then it is quiet',len(fs.log)-n0<=2 and D(F)['html']==D(I)['html'],[x for x in fs.log[n0:]]); ok('c6 no errors',not(I.errs+F.errs),(I.errs+F.errs)[:3]); [x.c.close() for x in (I,F)]
    if w('d'):   # much taken out on purpose: it isn't put back
        fs=FS2(); base=[dt('aa1','The Pattern',NEW,now-2*DAY)]; I=dev(b,fs,{'divrei':base}); F=dev(b,fs,{'divrei':base},True)
        for x in (I,F): x.goto(U+'#dvar-aa1'); x.wait_for_timeout(4000)
        I.goto(U+'#dvar-edit-aa1'); I.wait_for_timeout(2500); I.evaluate('()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.setStartBefore(e.children[2]);r.setEndAfter(e.lastElementChild);const s=getSelection();s.removeAllRanges();s.addRange(r)}'); I.keyboard.press('Backspace'); I.wait_for_timeout(5000); ok('d1 taken out on the iPad','Paragraph number 5' not in A(fs)['html'],[len(A(fs)['html']),A(fs).get('rv')])
        rounds([F,I],3); ok('d2 and it stays so, on both',all('Paragraph number 5' not in q['html'] for q in (D(F),D(I),A(fs))),[len(q['html']) for q in (D(F),D(I),A(fs))]); ok('d3 no errors',not(I.errs+F.errs),(I.errs+F.errs)[:3]); [x.c.close() for x in (I,F)]
    if w('e') or w('f'):   # the iPad's versions, on the phone
        fs=FS2(); base=[dt('aa1','The Pattern',OLD,now-2*DAY)]; I=dev(b,fs,{'divrei':base}); I.goto(U+'#dvar-edit-aa1'); I.wait_for_timeout(4000); I.evaluate(CUR); I.keyboard.type(' The best way I ever put it, on the iPad.'); I.wait_for_timeout(3500); wake(I); I.wait_for_timeout(2500); I.evaluate('()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild);const s=getSelection();s.removeAllRanges();s.addRange(r)}'); I.keyboard.type('Something worse in its place.'); I.wait_for_timeout(3500); I.evaluate('location.hash="#dvar-aa1"'); I.wait_for_timeout(1000); wake(I); I.wait_for_timeout(3500)
        v=(fs.val('zz-dt-aa1') or {}).get('v') or []; ok('e1 the iPad’s versions are in the account, by its name',any('best way' in x['x']['html'] for x in v) and all(x.get('d')=='iPad' for x in v),[(x.get('d'),x['x']['html'][-30:]) for x in v])
        F=dev(b,fs,{},True); F.goto(U+'#dvar-aa1'); F.wait_for_timeout(5000); ok('e2 the phone has it as it is now','Something worse' in D(F)['html'],D(F)['html'][-50:])
        fs2=[False]; F.c.unroute('https://firestore.googleapis.com/**'); F.c.route('https://firestore.googleapis.com/**',lambda r: r.fulfill(status=503,json={'error':{'message':'UNAVAILABLE'}}) if fs2[0] else fs.route(r)); fs2[0]=True; F.evaluate('location.hash="#recover-aa1"'); F.wait_for_timeout(4000); t=F.evaluate('document.querySelector(".rcv").innerText'); ok('f1 they can’t be had: it says so','couldn’t be fetched' in t and F.evaluate('!document.querySelector("[data-again]").hidden'),t.replace('\n',' ')[-200:])
        F.screenshot(path='/tmp/sc/stale_f1.png'); fs2[0]=False; F.tap('[data-again]'); F.wait_for_timeout(2500); t=F.evaluate('document.querySelector(".rcv").innerText'); ok('e3 tried again: each with its device','on your iPad' in t and F.evaluate('document.querySelector("[data-again]").hidden'),t.replace('\n',' ')[:260]); F.screenshot(path='/tmp/sc/stale_e3.png')
        k=F.evaluate('()=>[...document.querySelectorAll(".rc-v")].findIndex(c=>{c.querySelector("[data-read]").click();return c.querySelector(".rc-r").innerText.includes("best way")})'); ok('e4 the one he wants is there, to read',k>=0,k); F.locator('.rc-v').nth(k).locator('[data-put]').tap(); F.wait_for_timeout(3500); ok('e5 put back on the phone','best way' in D(F)['html'] and 'best way' in A(fs)['html'],[D(F)['html'][-50:],A(fs).get('rv')])
        rounds([I,F],3); ok('e6 and on the iPad',all('best way' in q['html'] and 'Something worse' not in q['html'] for q in (D(I),D(F),A(fs))),D(I)['html'][-50:]); ok('e7 no errors',not(I.errs+F.errs),(I.errs+F.errs)[:3]); [x.c.close() for x in (I,F)]
    from saving_asleep_parts import SLEEP
    # (the other way it does it: not silent, but refusing everything)
    REFUSE=SLEEP.split(" const no=")[0]+""" const bad=()=>new DOMException("Connection to Indexed Database server lost. Refresh the page to try again","UnknownError");IDBFactory.prototype.open=()=>{const r={error:bad()};setTimeout(()=>r.onerror&&r.onerror({target:r}),5);return r};IDBDatabase.prototype.transaction=()=>{throw bad()};
 window.fetch=()=>Promise.reject(new TypeError("Load failed"))}"""
    if w('g'):   # the longest list in the larger store (his small one was full), and the iPad cuts the page off from it
      for how,cut in (('silent',SLEEP),('refusing',REFUSE)):
        fs=FS2(); base=[dt('aa1','The Pattern',NEW,now-2*DAY)]; I=dev(b,fs,{'over':['divrei']}); I.evaluate('d=>new Promise((ok,no)=>{const r=indexedDB.open("tanach-store",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onerror=no;r.onsuccess=()=>{const t=r.result.transaction("kv","readwrite");t.objectStore("kv").put(JSON.stringify(d),"divrei");t.oncomplete=()=>{r.result.close();ok(1)}}})',base)
        I.goto(U+'#dvar-edit-aa1'); I.wait_for_timeout(5000); ok('g0 opened from the larger store','Paragraph number 8' in (ED(I) or ''),len(ED(I) or '')); I.evaluate(TOASTS); I.evaluate(CUR); I.keyboard.type(' Before.'); I.wait_for_timeout(3500); I.evaluate(cut)
        for i in range(8): I.evaluate(CUR) if i==0 else None; I.keyboard.type(f' Written while cut off, {i}.',delay=60); I.wait_for_timeout(1400)
        I.wait_for_timeout(9000); ok(f'g1 {how}: nothing is said to be lost',not [t for t in SAID(I) if 'room' in t or 'being kept' in t or 'only in this' in t],SAID(I)); ok('g2 it says saved',I.evaluate('document.querySelector(".dv-h").textContent').startswith('Saved'),I.evaluate('document.querySelector(".dv-h").textContent'))
        from saving_asleep_parts import kill; kill(I); pg=I.c.new_page(); pg.goto(U+'#dvar-edit-aa1'); pg.wait_for_timeout(6000); ok('g3 and it isn’t: closed and opened, all of it is there','cut off, 7.' in (ED(pg) or '') and 'Paragraph number 8' in (ED(pg) or ''),(ED(pg) or '')[-80:]); I.c.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=CrashReporting']); run(b); b.close()
print(sum(R),'of',len(R))
