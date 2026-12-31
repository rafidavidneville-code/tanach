import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
# the window of perakim: exact to the pixel, up and down, in motion (when the page can't be put anywhere) and at rest
import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1]; bad=0
IP='Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
exec(open(H + '/scrolling_up.py').read().split("AT='''")[0].split("INIT=")[1].join(["INIT=",""]))
MARK='''()=>{const y=300;const r=[...document.querySelectorAll("#seferBody .verse")].find(x=>x.getBoundingClientRect().bottom>y);window.__m=r;window.__t=r?r.getBoundingClientRect().top:null;return r?[+r.dataset.c,+r.dataset.v,Math.round(window.__t)]:null}'''
STEP='''d=>{const r=window.__m,t=window.__t;window.__by(d);window.dispatchEvent(new Event("scroll"));const y=r&&r.isConnected?r.getBoundingClientRect().top:null;const off=y==null?null:Math.round((y-(t-d))*10)/10;return off}'''
def ok(n,c,x=''):
    global bad; bad+=not c; print('OK ' if c else 'BAD',n,x)
with sync_playwright() as p:
    b=p.chromium.launch()
    for W,H in ((1180,820),(390,844)):
        c=b.new_context(viewport={'width':W,'height':H},service_workers='block',has_touch=True,user_agent=IP); c.add_init_script(INIT); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        pg.goto(U+'#isaiah-40'); pg.wait_for_selector('#perek-isaiah-40',timeout=15000); pg.wait_for_timeout(300)
        h=pg.evaluate('Math.round(document.querySelector("#perek-isaiah-40").getBoundingClientRect().top)'); pg.wait_for_timeout(3500); h2=pg.evaluate('Math.round(document.querySelector("#perek-isaiah-40").getBoundingClientRect().top)'); ok(f'{W} opened at the perek',0<=h<140 and abs(h2-h)<=1,(h,h2,'room',pg.evaluate('(document.querySelector("#seferPad")||{offsetHeight:-1}).offsetHeight')))
        def run(d,n,wait=10,mom=True):
            offs=[]; pg.evaluate('m=>{window.__mom=m}',mom)
            for i in range(n):
                pg.evaluate(MARK); o=pg.evaluate(STEP,d); offs.append(o); pg.wait_for_timeout(wait)
            pg.evaluate('window.__mom=false'); return offs
        o=run(-60,250); w=[x for x in o if x is None or abs(x)>1]; at=pg.evaluate(MARK); ok(f'{W} up 15000 without stopping',not w,(at,w[:5]))
        # to a stop: nothing moves
        a=pg.evaluate(MARK); pg.wait_for_timeout(1500); z=pg.evaluate('()=>[window.__m.isConnected,Math.round(window.__m.getBoundingClientRect().top)]'); ok(f'{W} at rest nothing moves',z[0] and abs(z[1]-a[2])<=1,(a,z))
        o=run(70,420); w=[x for x in o if x is None or abs(x)>1]; at=pg.evaluate(MARK); ok(f'{W} down 29400 without stopping',not w,(at,w[:5])); pg.wait_for_timeout(1500)
        # all the way up
        n=0; w=[]
        while n<90:
            o=run(-150,60,6); w+=[x for x in o if x is None or abs(x)>1]; n+=1
            if pg.evaluate('scrollY')<=0: break
        ps=pg.evaluate('()=>[...document.querySelectorAll("#seferBody>.perek")].map(x=>+x.dataset.c)'); ok(f'{W} up to the very top without stopping',ps[0]==1 and not [x for x in w if x is None or abs(x)>151],('perakim',ps[:4],'left over',pg.evaluate('document.querySelector("#seferPad")?.offsetHeight'),w[:4])); pg.wait_for_timeout(1500)
        g=pg.evaluate('()=>({pad:document.querySelector("#seferPad")?.offsetHeight,y:scrollY,h:Math.round(document.querySelector(".reader-head").getBoundingClientRect().top),p1:Math.round(document.querySelector("#perek-isaiah-1").getBoundingClientRect().top)})'); ok(f'{W} at the top: its name, and perek 1 under it',g['pad']==0 and g['y']==0 and g['p1']<500,g)
        # jumped to a perek far off, and the scroll bar dragged up half way
        pg.evaluate('location.hash="#isaiah-60"'); pg.wait_for_timeout(1500); pad=pg.evaluate('document.querySelector("#seferPad").offsetHeight'); y=pg.evaluate('scrollY')
        pg.evaluate('y=>{window.scrollTo(0,y)}',y*.5); pg.wait_for_timeout(700); s=pg.evaluate('''()=>{const r=document.elementFromPoint(innerWidth/2,400);const v=r&&r.closest&&r.closest(".perek");return [v&&+v.dataset.c,Math.round(document.querySelector("#seferBody").getBoundingClientRect().top)]}'''); ok(f'{W} the scroll bar dragged half way up',s[0] and 22<=s[0]<=38 and s[1]<100,(pad,y,s))
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(1200); g=pg.evaluate('()=>({pad:document.querySelector("#seferPad")?.offsetHeight,y:scrollY,p1:(document.querySelector("#perek-isaiah-1")||document.body).getBoundingClientRect().top})'); ok(f'{W} the top of the screen tapped: perek 1',g['pad']==0 and g['y']==0 and 0<g['p1']<500,g)
        # how good the guess is
        pg.evaluate('location.hash="#isaiah-50"'); pg.wait_for_timeout(1500); print('   room for 1–',pg.evaluate('+document.querySelector("#seferBody>.perek").dataset.c-1'),pg.evaluate('document.querySelector("#seferPad").offsetHeight'),errs[:3]); c.close()
    b.close()
print('bad',bad)
