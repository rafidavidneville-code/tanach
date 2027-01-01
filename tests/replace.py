import sys,json,time,re
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:260],flush=True)
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in ((1180,820),(390,844)):
        c=b.new_context(service_workers='block',viewport={'width':w,'height':h},has_touch=w<500); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        pg.goto(U+'favicon.svg'); en='Adonoy said to Avram, Go from your land, from your birthplace, and from your father’s house, [and go] to the land that I will show you.'
        now=int(time.time()*1000); html=f'<p>Avram went on Shabbos to his place.</p><p>(Genesis 12:1) {en}</p><p>He said "Shabbos is the source of all blessing" to them, and Moshe heard.</p>'
        k=[0]
        def fresh():                    # (another dvar Torah each time: the site puts back the last text of one it knows)
            k[0]+=1; pg.goto(U+'favicon.svg'); d=[{'id':f'rp{k[0]}','title':'T','html':html,'text':re.sub('<[^>]+>','',html.replace('</p><p>','\n\n')),'t':now,'u':now,'src':[],'on':{}}]
            pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1")}',d); pg.goto(U+f'#dvar-edit-rp{k[0]}'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(1500); pg.evaluate('''()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const g=getSelection();g.removeAllRanges();g.addRange(r)}'''); pg.keyboard.type(' Yes.'); pg.wait_for_timeout(3000)
        TX='()=>document.querySelector("#app .dv-ed, #app [contenteditable=true]").innerText.replace(/[\\u2066-\\u2069\\u200b]/g,"")'
        SEL='''s=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop();e.focus();const t=document.createTreeWalker(e,4);let n,all="",ns=[];while(n=t.nextNode()){ns.push([all.length,n]);all+=n.data}const [a,b]=[all.indexOf(s[0]),all.indexOf(s[1]||s[0])+(s[1]||s[0]).length];const at=i=>{const [o,n]=ns.filter(x=>x[0]<=i).pop();return [n,i-o]};const r=document.createRange();r.setStart(...at(a));r.setEnd(...at(b));const g=getSelection();g.removeAllRanges();g.addRange(r);return g.toString()}'''
        if not en: print('no English found'); 
        click=lambda s: pg.evaluate('s=>{const b=document.querySelector(s);b.dispatchEvent(new MouseEvent("mousedown",{bubbles:true,cancelable:true}));b.click()}',s)
        N=lambda: pg.evaluate('()=>{const e=document.querySelector(".dvr-n");return e&&e.innerText}'); B=lambda: pg.evaluate('()=>{const b=document.querySelector(".dvr-ok");return b&&[b.innerText,b.disabled]}')
        # 1. a word only in the pasuk's English
        fresh(); word='birthplace'; click('.dv-repl'); pg.wait_for_timeout(1200); pg.fill('.dvr-find',word); pg.fill('.dvr-to','מילה'); pg.wait_for_timeout(700); n,bt=N(),B(); ok(f'{w} 1 found there only',bt and bt==['Replace',False] and 'in the English of a pasuk' in n,[word,n,bt])
        pg.evaluate('()=>{const k=document.querySelector(".dvr-keep");if(k&&k.checked)k.click()}'); click('.dvr-ok'); pg.wait_for_timeout(900); t=pg.evaluate(TX); ok(f'{w} 1 replaced',word not in t and 'מילה' in t,t[:200])
        # 2. in both
        fresh(); both='Avram'; click('.dv-repl'); pg.wait_for_timeout(1200); pg.fill('.dvr-find',both); pg.fill('.dvr-to','אברם'); pg.wait_for_timeout(700); n,bt=N(),B(); ok(f'{w} 2 the one in his own words, and a tick box',bt==['Replace',False] and 'Also the one in the English of a pasuk' in n,[n,bt])
        pg.locator('.dvr-also').click(); pg.wait_for_timeout(300); n,bt=N(),B(); ok(f'{w} 2 ticked: both',bt==['Replace all 2',False],[n,bt,pg.evaluate('document.activeElement.className')]); pg.evaluate('()=>{const k=document.querySelector(".dvr-keep");if(k&&k.checked)k.click()}'); click('.dvr-ok'); pg.wait_for_timeout(900); t=pg.evaluate(TX); ok(f'{w} 2 replaced both','Avram' not in t and t.count('אברם')==2,t[:140])
        # 3. a word selected in it
        fresh(); s=pg.evaluate(SEL,[word]); pg.wait_for_timeout(300); click('.dv-repl'); pg.wait_for_timeout(1300); f=pg.evaluate('document.querySelector(".dvr-find").value'); pg.fill('.dvr-to','שלום'); pg.wait_for_timeout(500); n,bt=N(),B(); ok(f'{w} 3 what he selected is found',f==word and bt==['Replace',False],[s,f,n,bt]); pg.evaluate('()=>{const k=document.querySelector(".dvr-keep");if(k&&k.checked)k.click()}'); click('.dvr-ok'); pg.wait_for_timeout(900); t=pg.evaluate(TX); ok(f'{w} 3 replaced',word not in t and 'שלום' in t,t[60:260])
        # 4. a word in a quote, in both: a tick for the quote
        fresh(); click('.dv-repl'); pg.wait_for_timeout(1200); pg.fill('.dvr-find','Shabbos'); pg.wait_for_timeout(700); n,bt=N(),B(); ok(f'{w} 4 Shabbos: a tick for the quote',bt==['Replace',False] and 'Also the one in a quote' in n,[n,bt]); pg.screenshot(path=f'/tmp/rp_{w}.png')
        # 5. the transliterations, of words selected: in a quote only
        fresh(); pg.evaluate(SEL,['Shabbos is the source','blessing']); pg.wait_for_timeout(300); click('.dv-tlit'); pg.wait_for_selector('.dvt-row',timeout=8000); L=lambda: pg.evaluate('()=>[...document.querySelectorAll(".dvt-row")].map(r=>[r.innerText.trim(),r.querySelector("input[type=checkbox]").checked]).concat([document.querySelector(".dvt-ok").innerText])'); l=L(); ok(f'{w} 5 the list has it, ticked',len(l)==2 and l[0][1] and 'Shabbos' in l[0][0],l); click('.dvt-ok'); pg.wait_for_timeout(900); t=pg.evaluate(TX); ok(f'{w} 5 changed there alone',t.count('Shabbos')==1 and 'שבת is the source' in t,t[-160:])
        # 6. selected across the quote and his own words
        fresh(); pg.evaluate(SEL,['He said','Moshe heard']); pg.wait_for_timeout(300); click('.dv-tlit'); pg.wait_for_selector('.dvt-row',timeout=8000); l=L(); ok(f'{w} 6 the quote’s is there, not ticked',any('Moshe' in x[0] and x[1] for x in l[:-1]) and any('Shabbos' in x[0] and not x[1] and 'quote' in x[0] for x in l[:-1]) and l[-1]=='Change 1',l); pg.screenshot(path=f'/tmp/rp6_{w}.png')
        pg.evaluate('()=>{const r=[...document.querySelectorAll(".dvt-row")].find(r=>/Shabbos/.test(r.innerText));r.querySelector("input[type=checkbox]").click()}'); pg.wait_for_timeout(200); l=L(); click('.dvt-ok'); pg.wait_for_timeout(900); t=pg.evaluate(TX); ok(f'{w} 6 ticked: both',l[-1]=='Change 2' and 'שבת is the source' in t and 'משה' in t and t.count('Shabbos')==1,[l[-1],t[-160:]])
        ok(f'{w} no errors',not errs,errs[:3]); c.close()
    b.close()
print(sum(R),'of',len(R))
