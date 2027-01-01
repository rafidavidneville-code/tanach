import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
# windows, losses, clashes
import sys,time,json; 
from account import *
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; only=sys.argv[2:]; now=int(time.time()*1000); R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:300],flush=True)
def watch(pg): pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200])); pg.on('console',lambda m:pg.errs.append('console '+m.text[:200]) if m.type=='error' and 'net::' not in m.text and 'UNAVAILABLE' not in m.text and 'Failed to load' not in m.text else None)
def dev(b,fs,w=1024,h=768,seed=None,signed=True,U=U):
    c=b.new_context(viewport={'width':w,'height':h},service_workers='block',has_touch=True); c.route('https://firestore.googleapis.com/**',fs.route); pg=c.new_page(); watch(pg)
    pg.goto(U+'favicon.svg'); pg.evaluate('o=>{for(const k in o)localStorage.setItem("tanach:"+k,JSON.stringify(o[k]));localStorage.setItem("tanach:rec-seen2","1")}',seed or {})
    if signed: pg.evaluate(ACCT)
    pg.U=U; pg.c=c; return pg
L=lambda pg,k: pg.evaluate('k=>JSON.parse(localStorage.getItem("tanach:"+k)||"null")',k)
def wake(pg,hid=False): pg.evaluate('''(h)=>{Object.defineProperty(document,"visibilityState",{value:h?"hidden":"visible",configurable:true});Object.defineProperty(document,"hidden",{value:h,configurable:true});document.dispatchEvent(new Event("visibilitychange"))}''',hid)
CUR='()=>{const e=document.querySelector("#app [contenteditable=true]");e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}'
def T(pg,id): x=next((x for x in (L(pg,'divrei') or []) if x['id']==id),None); return x and x['text']
def acctT(fs,id): 
    v=fs.val('divrei'); x=next((x for x in (v or {'data':[]})['data'] if x['id']==id),None); return x and x['text']
base=[dt('aa1','You','<p>One two three four.</p>',now-20*3600e3),dt('cc3','Another','<p>Nothing changed here</p>',now-90*3600e3)]
def run(b):
    if not only or 'w' in only:      # two windows of one iPad: the other doesn't hear (it was put away)
        fs=FS2(); A=dev(b,fs,seed={'divrei':base,'favourites':[]}); 
        W=A.c.new_page(); watch(W); W.add_init_script('window.addEventListener("storage",e=>{if(window.__deaf)e.stopImmediatePropagation()},true)'); W.goto(U+'#dvar-cc3'); W.wait_for_timeout(2500)
        A.goto(U+'#dvar-edit-aa1'); A.wait_for_timeout(2500); W.evaluate('window.__deaf=true'); A.bring_to_front(); A.evaluate(CUR); A.keyboard.type(' A LONG SESSION'); A.wait_for_timeout(3200); A.evaluate('location.hash="#dvar-edit-new"') ; A.wait_for_timeout(1500)
        A.evaluate('location.hash="#divrei-torah"'); A.wait_for_timeout(600); A.evaluate('(document.querySelector(\'a[href="#dvar-new"], [data-newdt], .dv-new, a[href*="dvar-edit"], a[href*="new"]\')||{click(){}}).click()'); A.wait_for_timeout(1500)
        E=A.evaluate('location.hash+" "+!!document.querySelector("#app [contenteditable=true]")'); 
        if A.evaluate('!!document.querySelector("#dvText")'): A.evaluate("()=>{const e=document.querySelector('#dvText');e.focus()}"); A.keyboard.type('A new one begun now'); A.wait_for_timeout(3200)
        n=len(L(A,'divrei')); W.bring_to_front(); W.wait_for_timeout(300)
        # the other window, with its old list, writes it: a favourite put on its dvar Torah, a tag …
        W.evaluate('()=>{const D=window.__tanachDebug;}'); W.evaluate('location.hash="#dvar-edit-cc3"'); W.wait_for_timeout(2500); W.evaluate(CUR); W.keyboard.type(' and this in the other window'); W.wait_for_timeout(3500)
        d=L(A,'divrei'); ok('w1 the long session is still there','A LONG SESSION' in (T(A,'aa1') or ''),T(A,'aa1')); ok('w2 the new one too',n==3 and len(d)==3,[n,len(d),E]); ok('w3 and what the other wrote','other window' in T(A,'cc3'),T(A,'cc3')); W.evaluate('window.__deaf=false')
        A.wait_for_timeout(3000); ok('w4 all in the account','A LONG SESSION' in (acctT(fs,'aa1') or '') and 'other window' in (acctT(fs,'cc3') or '') and len(fs.val('divrei')['data'])==3,[acctT(fs,'aa1'),acctT(fs,'cc3'),len(fs.val('divrei')['data'])]); ok('w5 no errors',not(A.errs+W.errs),(A.errs+W.errs)[:3]); A.c.close()
    if not only or 'l' in only:      # the browser's store goes back to what it was at the start of the day
        for signed in (False,True):
            fs=FS2(); A=dev(b,fs,seed={'divrei':base,'favourites':[],'settings':{'theme':'paper','haftOn2':1,'sephOn':1}},signed=signed); A.goto(U+'#dvar-edit-aa1'); A.wait_for_timeout(5500)
            old=A.evaluate('()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage[k]]))')
            if signed: fs.fail=lambda rq: True      # (and nothing reaches the account)
            A.evaluate(CUR); A.keyboard.type(' ALL MORNING'); A.wait_for_timeout(3200); A.evaluate('location.hash="#genesis-1-1"'); A.wait_for_timeout(2500); A.evaluate('document.querySelector("#v-genesis-1-1 .fav-btn").click()'); A.evaluate('document.querySelector("#settingsBtn").click()'); A.wait_for_timeout(300)
            A.evaluate('document.querySelector(\'#settingsBody .seg[data-key="theme"] [data-v="dark"]\').click()'); A.wait_for_timeout(300); A.evaluate('document.querySelector("#settingsOverlay [data-close]").click()'); A.wait_for_timeout(900)
            A.goto(U+'favicon.svg'); A.evaluate('o=>{localStorage.clear();for(const k in o)localStorage[k]=o[k]}',old if signed else {k:v for k,v in old.items()}); A.goto(U+'#dvar-aa1'); A.wait_for_timeout(3000); s='(signed in, offline)' if signed else '(not signed in)'
            ok(f'l1 the session is back {s}','ALL MORNING' in (T(A,'aa1') or '') and 'ALL MORNING' in A.evaluate('document.querySelector("#app").innerText'),T(A,'aa1')); ok('l2 the favourite',len(L(A,'favourites'))==1,L(A,'favourites')); ok('l3 the setting',L(A,'settings')['theme']=='dark' and A.evaluate('document.documentElement.dataset.theme')=='dark',L(A,'settings')['theme'])
            # all of it gone
            A.goto(U+'favicon.svg'); A.evaluate('localStorage.clear()'); A.goto(U+'#dvar-aa1'); A.wait_for_timeout(3500); ok('l4 everything gone from the browser’s store: all is back','ALL MORNING' in (T(A,'aa1') or '') and len(L(A,'favourites'))==1 and L(A,'settings')['theme']=='dark' and (not signed or L(A,'acct')),[T(A,'aa1'),L(A,'settings').get('theme'),bool(L(A,'acct'))]); print('   ',A.evaluate('window.TanachKept.facts().split("\\n").find(x=>/^what happened/.test(x))')); ok('l5 no errors',not A.errs,A.errs[:3])
            A.evaluate('location.hash="#dvar-aa1"'); A.wait_for_timeout(800); A.evaluate('document.querySelector(".dvar-del").click()'); A.wait_for_timeout(200); A.evaluate('document.querySelector(".dvar-del").click()'); A.wait_for_timeout(1800); A.reload(); A.wait_for_timeout(2500); ok('l6 deleted stays deleted',T(A,'aa1') is None,T(A,'aa1')); A.c.close()
    if not only or 'c' in only:      # another device writes to the account in the middle of a sending
        fs=FS2(); fs.put('divrei',{'data':base,'tomb':{},'t':1}); A=dev(b,fs,seed={'divrei':base}); A.goto(U+'#dvar-edit-aa1'); A.wait_for_timeout(4500); done=[]
        def before(nm):
            if nm=='divrei' and not done:
                done.append(1); l=json.loads(json.dumps(base)); l[1].update(text='FROM THE PHONE JUST NOW',html='<p>FROM THE PHONE JUST NOW</p>',u=int(time.time()*1000)); l.append(dt('dd4','New','<p>Begun on the phone</p>',int(time.time()*1000))); fs.put('divrei',{'data':l,'tomb':{},'t':int(time.time()*1000)}); time.sleep(.01)
        fs.before=before; A.evaluate(CUR); A.keyboard.type(' WRITTEN HERE'); A.wait_for_timeout(7000); d=fs.val('divrei')['data']
        ok('c1 both in the account',done and 'WRITTEN HERE' in acctT(fs,'aa1') and 'PHONE' in acctT(fs,'cc3') and any(x['id']=='dd4' for x in d),[len(d),acctT(fs,'aa1'),acctT(fs,'cc3'),'refused',fs.refused]); ok('c2 and here','PHONE' in T(A,'cc3') and T(A,'dd4'),[T(A,'cc3'),T(A,'dd4')]); ok('c3 no errors',not A.errs,A.errs[:3]); A.c.close()
    if not only or 'u' in only:      # the phone gives the old words a later time (a tag, a link found by itself)
        fs=FS2(); fs.put('divrei',{'data':base,'tomb':{},'t':1}); A=dev(b,fs,seed={'divrei':base}); B=dev(b,fs,390,844,seed={'divrei':base})
        for x in (A,B): x.goto(U+'#divrei-torah'); x.wait_for_timeout(4000)
        fs.fail=lambda rq: True; B.evaluate('()=>{const l=JSON.parse(localStorage["tanach:divrei"]);l[0].u=Date.now()+60000;l[0].on={ps:["vayechi"],intro:true};localStorage["tanach:divrei"]=JSON.stringify(l)}'); B.goto(U+'favicon.svg'); fs.fail=None
        A.evaluate('location.hash="#dvar-edit-aa1"'); A.wait_for_timeout(1500); A.evaluate(CUR); A.keyboard.type(' AN HOUR OF WRITING'); A.wait_for_timeout(5000); ok('u1 in the account','HOUR' in acctT(fs,'aa1'),acctT(fs,'aa1'))
        B.goto(U+'#dvar-aa1'); B.wait_for_timeout(5000); ok('u2 the phone has it','HOUR' in T(B,'aa1'),T(B,'aa1')); wake(A,True); wake(A,False); A.wait_for_timeout(3500); ok('u3 and it stays on the iPad','HOUR' in T(A,'aa1') and 'HOUR' in acctT(fs,'aa1'),[T(A,'aa1'),acctT(fs,'aa1')]); ok('u4 no errors',not(A.errs+B.errs),(A.errs+B.errs)[:3]); A.c.close(); B.c.close()
with sync_playwright() as p:
    b=p.chromium.launch(); run(b); b.close()
print(sum(R),'of',len(R))
