# the editor's pop ups: what is in the dictionary already is said; what is to be linked can be left as it is
import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:330],flush=True)
now=int(time.time()*1000)
HTML='<p>On Shabbos we learn. Shabbos is good, and Shabbos again. Then Zundeleh came, and Kiddush was made by Moshe.</p><p>Rashi says that he went. The Ramban asks why. And רש״י אומר דבר אחר, והפסוק אומר כן.</p>'
SEL='''s=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const t=document.createTreeWalker(e,4);let n,all="",ns=[];while(n=t.nextNode()){ns.push([all.length,n]);all+=n.data}const [a,b]=[all.indexOf(s[0]),all.indexOf(s[1]||s[0])+(s[1]||s[0]).length];const at=i=>{const [o,n]=ns.filter(x=>x[0]<=i).pop();return [n,i-o]};const r=document.createRange();r.setStart(...at(a));r.setEnd(...at(b));const g=getSelection();g.removeAllRanges();g.addRange(r);return g.toString()}'''
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in ((1180,820),(390,844)):
        c=b.new_context(service_workers='block',viewport={'width':w,'height':h},has_touch=w<500,device_scale_factor=2 if w<500 else 1); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        def fresh(tl=None):
            pg.goto(U+'favicon.svg'); pg.evaluate('''([d,t])=>{localStorage.clear();localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1");if(t)localStorage.setItem("tanach:mytl",JSON.stringify(t))}''',[[{'id':'p1','title':'T','html':HTML,'text':'','t':now,'u':now,'src':[],'on':{}}],tl]); pg.goto(U+'#dvar-edit-p1'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(1500)
            pg.evaluate('''()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const g=getSelection();g.removeAllRanges();g.addRange(r)}'''); pg.keyboard.type(' Yes.'); pg.wait_for_timeout(3200)
        click=lambda s: pg.evaluate('s=>{const b=document.querySelector(s);b.dispatchEvent(new MouseEvent("mousedown",{bubbles:true,cancelable:true}));b.click()}',s)
        T=lambda s: pg.evaluate('s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\\s+/g," ").trim():null}',s); K=lambda s: pg.evaluate('s=>{const e=document.querySelector(s);return e?e.checked:null}',s)
        dic=lambda: json.loads(pg.evaluate('localStorage.getItem("tanach:mytl")||"{}"'))
        # Replace: a word the automatic dictionary has
        fresh(); click('.dv-repl'); pg.wait_for_timeout(1300); pg.fill('.dvr-find','Shabbos'); pg.wait_for_timeout(500); t=T('.dvr-dst'); ok(f'{w} in the dictionary: said, nothing to tick','Already in the dictionary' in t and 'שבת' in t and K('.dvr-keep') is None,[t,T('.dvr-ok')]); pg.screenshot(path=f'/tmp/pop_in_{w}.png')
        pg.fill('.dvr-to','שבתות'); pg.wait_for_timeout(300); t=T('.dvr-dst'); ok(f'{w} another Hebrew for it: changing it is asked','The dictionary has' in t and K('.dvr-keep') is True,t)
        # one that isn't there
        pg.fill('.dvr-find','Zundeleh'); pg.fill('.dvr-to','זונדלה'); pg.wait_for_timeout(400); t=T('.dvr-dst'); ok(f'{w} not in it: said, and offered once','Not in the dictionary yet' in t and K('.dvr-keep') is True,t); pg.screenshot(path=f'/tmp/pop_new_{w}.png')
        click('.dvr-ok'); pg.wait_for_timeout(700); ok(f'{w} added',any(x['he']=='זונדלה' for x in dic().values()) and 'added to your dictionary' in T('#toast'),[T('#toast'),list(dic())])
        # again: it is there now, and his; the list of replacements says so
        click('.dv-repl'); pg.wait_for_timeout(1200); pg.fill('.dvr-find','Zundeleh'); pg.fill('.dvr-to','זונדלה'); pg.wait_for_timeout(400); t=T('.dvr-dst'); ok(f'{w} the second time: already there','Already in your dictionary' in t and K('.dvr-keep') is None,t); pg.evaluate('document.querySelector(".dvr-reps").open=true'); ok(f'{w} the list of replacements says it',' mine' in (T('.dvr-list') or ''),T('.dvr-list'))
        # not ticked: not put there; and from the list with a tap
        pg.fill('.dvr-find','Kiddush'); pg.fill('.dvr-to','קידושא'); pg.wait_for_timeout(400); n=len(dic()); 
        if K('.dvr-keep'): click('.dvr-keep'); pg.wait_for_timeout(200)
        click('.dvr-ok'); pg.wait_for_timeout(600); ok(f'{w} not ticked: left as it was',len(dic())==n and 'dictionary' not in T('#toast'),T('#toast')); click('.dv-repl'); pg.wait_for_timeout(1300); pg.evaluate('document.querySelector(".dvr-reps").open=true'); a=T('.dvr-list'); pg.screenshot(path=f'/tmp/pop_reps_{w}.png'); click('.dvr-repadd'); pg.wait_for_timeout(300); ok(f'{w} from the list, with a tap','＋ Dictionary' in a and len(dic())==n+1 and '＋ Dictionary' not in T('.dvr-list'),[a,T('.dvr-list')]); click('.dvr .dvp-x')
        # the transliterations
        click('.dv-tlit'); pg.wait_for_selector('.dvt-row',timeout=8000); t=T('.dvt-dst'); ok(f'{w} the list: all of them are in it','in the dictionary already' in t and K('.dvt-keep') is None,t); pg.screenshot(path=f'/tmp/pop_tl_{w}.png'); pg.fill('.dvt-he >> nth=0','מילה'); pg.wait_for_timeout(200); t=T('.dvt-dst'); ok(f'{w} one changed: only that is offered','Change it in my dictionary too' in t and 'מילה' in t and K('.dvt-keep') is True,t); click('.dvt-ok'); pg.wait_for_timeout(600); ok(f'{w} and changed',any(x['he']=='מילה' for x in dic().values()),list(dic()))
        # back to English
        click('.dv-untl'); pg.wait_for_timeout(700); t=T('.dvu-list'); ok(f'{w} back to English says which are in it','my dictionary' in t,t); click('.dvp-x')
        # what is to be linked
        fresh(); L=lambda: [T('.dv-status'),pg.evaluate('[...document.querySelectorAll(".dv-srow.ment .dv-q")].map(x=>x.innerText)'),pg.evaluate('CSS.highlights.get("dvmention")?CSS.highlights.get("dvmention").size:0')]
        a=L(); pg.evaluate('document.querySelector(".dv-srow.ment").scrollIntoView({block:"center"})'); pg.screenshot(path=f'/tmp/pop_ment_{w}.png'); click('.dv-leave'); pg.wait_for_timeout(250); T('.dv-like') and click('.dv-like button'); pg.wait_for_timeout(4000); z=L(); ok(f'{w} left as it is: off the list, not red, and not found again',len(a[1])>=2 and len(z[1])==len(a[1])-1 and z[2]==a[2]-1,[a,z])
        pg.evaluate('document.querySelector("#toast button")&&document.querySelector("#toast button").click()'); n1=len(z[1]); click('.dv-linkm'); pg.wait_for_timeout(700); t=T('.dvp-leave'); pg.screenshot(path=f'/tmp/pop_leave_{w}.png'); click('.dvp-leave'); pg.wait_for_timeout(3500); y=L(); ok(f'{w} from the box that links it too',t=='Don’t link it' and len(y[1])==n1,[t,y])
        if len(y[1])>1: click('.dv-leaveall'); pg.wait_for_timeout(200); click('.dv-leaveall'); pg.wait_for_timeout(3500)
        z=L(); ok(f'{w} all of them left',not z[1],z); pg.wait_for_timeout(2500); pg.reload(); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(1500); pg.evaluate('''()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const g=getSelection();g.removeAllRanges();g.addRange(r)}'''); pg.keyboard.type(' And.'); pg.wait_for_timeout(3500); q=L(); ok(f'{w} opened again: still left',len(q[1])==len(z[1]),[z,q])
        # a link that begins in the middle of a word, taken off: it doesn't come back
        pg.goto(U+'favicon.svg'); pg.evaluate('t=>{const d=JSON.parse(localStorage.getItem("tanach:divrei"));d[0].html=t;d[0].text="";d[0].src=[];d[0].rej=[];delete d[0].fv;localStorage.setItem("tanach:divrei",JSON.stringify(d))}','<p>וכן איתא במגילה ו: שאם אמר יגעתי, ועוד בשבת לא. שהלכו.</p>'); pg.goto(U+'#dvar-edit-p1'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(1500); END='()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const g=getSelection();g.removeAllRanges();g.addRange(r)}'
        pg.evaluate(END); pg.keyboard.type(' כן'); pg.wait_for_timeout(3500); S=lambda: pg.evaluate('[...document.querySelectorAll(".dv-srow:not(.ment) .dv-q")].map(x=>x.innerText)'); a=S(); click('.dv-rm'); pg.wait_for_timeout(500); pg.evaluate(END); pg.keyboard.type(' ועוד'); pg.wait_for_timeout(3800); z=S(); ok(f'{w} "במגילה ו:" taken off stays off',len(a)==2 and len(z)==1,[a,z])
        ok(f'{w} no errors',not errs,errs[:3]); c.close()
    b.close()
print(sum(R),'of',len(R))
