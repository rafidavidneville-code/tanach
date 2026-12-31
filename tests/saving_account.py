import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
# settings and lists over devices, windows and losses.   t1.py URL [which]
import sys,time,json; 
from account import *
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; only=sys.argv[2:]; now=int(time.time()*1000); R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:300],flush=True)
def dev(b,fs,w=1024,h=768,seed=None,signed=True,U=U):
    c=b.new_context(viewport={'width':w,'height':h},service_workers='block',has_touch=True); c.route('https://firestore.googleapis.com/**',fs.route); pg=c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200])); pg.on('console',lambda m:pg.errs.append('console '+m.text[:200]) if m.type=='error' and 'net::' not in m.text and 'Failed to load' not in m.text else None)
    pg.goto(U+'favicon.svg'); pg.evaluate('o=>{for(const k in o)localStorage.setItem("tanach:"+k,JSON.stringify(o[k]));localStorage.setItem("tanach:rec-seen2","1")}',seed or {})
    if signed: pg.evaluate(ACCT)
    pg.U=U; pg.c=c; return pg
S=lambda pg,k: pg.evaluate('k=>JSON.parse(localStorage.getItem("tanach:settings")||"{}")[k]',k)
L=lambda pg,k: pg.evaluate('k=>JSON.parse(localStorage.getItem("tanach:"+k)||"null")',k)
def wake(pg,hid=False): pg.evaluate('''(h)=>{Object.defineProperty(document,"visibilityState",{value:h?"hidden":"visible",configurable:true});Object.defineProperty(document,"hidden",{value:h,configurable:true});document.dispatchEvent(new Event("visibilitychange"))}''',hid)
def pick(pg,key,v=None):       # in the Settings box, as he does
    pg.evaluate('document.querySelector("#settingsBtn").click()'); pg.wait_for_timeout(250)
    pg.evaluate('([k,v])=>{if(v!=null)document.querySelector(`#settingsBody .seg[data-key="${k}"] [data-v="${v}"]`).click();else document.querySelector(`#settingsBody input[data-key="${k}"]`).click()}',[key,v]); pg.wait_for_timeout(200); pg.evaluate('document.querySelector("#settingsOverlay [data-close]").click()')
base=[dt('aa1','You','<p>One two three four.</p>',now-20*3600e3),dt('cc3','Another','<p>Nothing changed here</p>',now-90*3600e3)]
OLDSET={'theme':'paper','haftOn2':1,'sephOn':1,'view':'scroll','nikkud':True,'pasukEn':'metsudah'}
def run(b):
    if not only or 'a' in only:
        fs=FS2(); A=dev(b,fs,seed={'settings':OLDSET}); B=dev(b,fs,390,844,seed={'settings':OLDSET})
        for x in (A,B): x.goto(U+'#genesis-1-1'); x.wait_for_timeout(3500)
        pick(A,'theme','dark'); pick(A,'taamim'); A.wait_for_timeout(2500); ok('a1 chosen on the iPad',S(A,'theme')=='dark' and S(A,'taamim') is False,[S(A,'theme'),S(A,'taamim')])
        # the phone: only from Scroll to Pages, before it has heard of anything
        B.evaluate('document.querySelector("#viewBtn, .view-btn, [data-view-toggle]")?.click()'); B.evaluate("location.hash='#genesis-1-5'"); B.wait_for_timeout(600)
        B.keyboard.press('v'); B.evaluate('()=>{const s=document.querySelector("#v-genesis-1-5 .v-mf button, .mf-strip button, [data-pgat]");s&&s.click()}'); B.wait_for_timeout(300); B.evaluate('''()=>{const b=document.querySelector("#moreBtn");}'''); pick(B,'view','pages') if B.evaluate('document.querySelector("#settingsBtn").click()||!!document.querySelector(\'#settingsBody .seg[data-key="view"]\')') else None; B.wait_for_timeout(4500); wake(A,True); wake(A,False); A.wait_for_timeout(3500)
        ok('a2 still so on the iPad after the phone was used',S(A,'theme')=='dark' and S(A,'taamim') is False,[S(A,'theme'),S(A,'taamim'),'phone view',S(B,'view')]); wake(B,True); wake(B,False); B.wait_for_timeout(3000)
        ok('a3 and on the phone too',S(B,'theme')=='dark' and S(B,'taamim') is False,[S(B,'theme'),S(B,'taamim')]); ok('a4 each its own layout',S(A,'view')=='scroll',[S(A,'view'),S(B,'view')])
        # each chooses another thing at the same time
        pick(A,'theme','white'); pick(B,'pasukEn','jps'); A.wait_for_timeout(3500); wake(A,True); wake(A,False); wake(B,True); wake(B,False); A.wait_for_timeout(3000); wake(A,True); wake(A,False); wake(B,True); wake(B,False); B.wait_for_timeout(3000)
        ok('a5 both kept on both',all(S(x,'theme')=='white' and S(x,'pasukEn')=='jps' for x in (A,B)),[[S(x,'theme'),S(x,'pasukEn')] for x in (A,B)])
        # a new device signs in
        C=dev(b,fs,820,1180); C.goto(U); C.wait_for_timeout(4500); wake(A,True); wake(A,False); A.wait_for_timeout(3000)
        ok('a6 a new device takes them, and changes none',S(C,'theme')=='white' and S(C,'pasukEn')=='jps' and S(A,'theme')=='white' and S(A,'taamim') is False,[S(C,'theme'),S(C,'pasukEn'),S(A,'theme'),S(A,'taamim')])
        A.reload(); A.wait_for_timeout(2500); ok('a7 opened again',S(A,'theme')=='white' and A.evaluate('document.documentElement.dataset.theme')=='white',S(A,'theme')); ok('a8 no errors',not(A.errs+B.errs+C.errs),(A.errs+B.errs+C.errs)[:3]); [x.c.close() for x in (A,B,C)]
    if not only or 'b' in only:
        # the page beside
        fs=FS2(); A=dev(b,fs,1180,820,seed={'settings':OLDSET,'divrei':base}); A.goto(U+'#dvar-aa1'); A.wait_for_timeout(3000); A.evaluate('document.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyS",key:"s",altKey:true,bubbles:true}))'); A.wait_for_timeout(3500)
        P=lambda js: A.evaluate('js=>{const w=document.querySelector("iframe").contentWindow;return w.eval(js)}',js)
        P('location.hash="#genesis-1-1"'); A.wait_for_timeout(2500); n0=P('document.querySelector("#v-genesis-1-1 .v-he")?.textContent')
        pick(A,'theme','dark'); A.wait_for_timeout(400); ok('b1 night, beside too',P('document.documentElement.dataset.theme')=='dark',P('document.documentElement.dataset.theme'))
        pick(A,'taamim'); A.wait_for_timeout(1200); n1=P('document.querySelector("#v-genesis-1-1 .v-he")?.textContent'); ok("b2 ta'amim off, beside too",n0 and n1 and len(n1)<len(n0),[n0 and n0[:30],n1 and n1[:30]])
        P('document.querySelector(\'#readerTools [data-tool="rashiOpen"]\').click()'); A.wait_for_timeout(700); ok('b3 chosen beside: kept',S(A,'rashiOpen') is True,S(A,'rashiOpen')); ok('b4 … and in the page',A.evaluate('document.body.classList.contains("rashi-all")'))
        pick(A,'pasukEn','jps'); A.wait_for_timeout(2500); ok('b5 the translation, beside too',P('document.querySelector("#v-genesis-1-1 .v-en").textContent').startswith('When '),P('document.querySelector("#v-genesis-1-1 .v-en").textContent')[:60])
        P('location.hash="#gemara-berakhot-2a"'); A.wait_for_timeout(5000); a=P('document.querySelector(".dt-g").textContent.length'); A.evaluate('document.querySelector("#settingsBtn").click()'); A.wait_for_timeout(1500); A.evaluate("document.querySelector('#settingsBody input[data-gem=nikud]').click()"); A.wait_for_timeout(2500); z=P('document.querySelector(".dt-g").textContent.length'); ok('b6 nikud of the Talmud, beside too',a!=z,[a,z]); A.evaluate('document.querySelector("#settingsOverlay [data-close]").click()')
        A.reload(); A.wait_for_timeout(3500); ok('b7 all kept',S(A,'theme')=='dark' and S(A,'taamim') is False and S(A,'rashiOpen') is True and S(A,'pasukEn')=='jps',[S(A,k) for k in('theme','taamim','rashiOpen','pasukEn')]); ok('b8 no errors',not A.errs,A.errs[:3]); A.c.close()
with sync_playwright() as p:
    b=p.chromium.launch(); run(b); b.close()
print(sum(R),'of',len(R))
