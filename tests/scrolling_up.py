# scrolled up a long way on an iPad: while it runs on by itself the page can't be put anywhere (window.scrollTo is not heard) — is any perek passed over?
import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1]; R=[]
IP='Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
INIT='''(()=>{window.__mom=false;const st=window.scrollTo.bind(window),sb=window.scrollBy.bind(window);window.__lost=0;window.scrollTo=(...a)=>{if(window.__mom){window.__lost++;return}return st(...a)};window.scrollBy=(...a)=>{if(window.__mom){window.__lost++;return}return sb(...a)};window.__by=(d)=>sb(0,d);
document.addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent="*{overflow-anchor:none!important}";document.head.append(s)});Object.defineProperty(navigator,"maxTouchPoints",{get:()=>5});Object.defineProperty(navigator,"platform",{get:()=>"iPad"})})()'''
AT='''()=>{const rows=[...document.querySelectorAll("#seferBody .verse")];const y=300;const r=rows.find(x=>x.getBoundingClientRect().bottom>y);return r?[+r.dataset.c,+r.dataset.v,Math.round(scrollY),document.querySelector("#seferBody").children.length]:null}'''
with sync_playwright() as p:
    b=p.chromium.launch()
    for W,H in ((1180,820),(390,844)):
        c=b.new_context(viewport={'width':W,'height':H},service_workers='block',has_touch=True,user_agent=IP); c.add_init_script(INIT); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200])); pg.goto(U+'#isaiah-40'); pg.wait_for_timeout(6000)
        VN=pg.evaluate('fetch("data/index.json").then(r=>r.json()).then(j=>j.books.isaiah.verses)'); ab=lambda x: sum(VN[:x[0]-1])+x[1]; seq=[pg.evaluate(AT)]; jumps=[]; tot=0
        for flick in range(9):       # a flick: a finger down, let go, and it runs on
            pg.evaluate('window.dispatchEvent(new Event("touchstart",{bubbles:true}))'); pg.wait_for_timeout(60); pg.evaluate('()=>{window.dispatchEvent(new Event("touchend",{bubbles:true}));window.__mom=true}'); v=230.0
            for i in range(60):
                d=round(v*max(0,1-i/60)**1.6); a=seq[-1]; pg.evaluate('d=>window.__by(-d)',d); pg.wait_for_timeout(12); x=pg.evaluate(AT); seq.append(x); k=ab(a)-ab(x); tot+=d
                if k>4 or k<-1: jumps.append((flick,i,a[:2],x[:2],d))
            pg.evaluate('window.__mom=false'); a=seq[-1]; pg.wait_for_timeout(700 if flick%3==2 else 60); x=pg.evaluate(AT); seq.append(x); k=ab(a)-ab(x)
            if abs(k)>1: jumps.append((flick,'rest',a[:2],x[:2]))
        print('OK ' if not jumps else 'BAD',W,'from',seq[0][:2],'to',seq[-1][:2],'scrolled',tot,'px | calls not heard',pg.evaluate('window.__lost'),'| jumps',len(jumps),jumps[:6],errs[:2]); R.append(not jumps); c.close()
    b.close()
