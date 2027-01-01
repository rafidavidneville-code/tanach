import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:260],flush=True)
now=int(time.time()*1000)
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in ((1180,820),(390,844)):
        c=b.new_context(service_workers='block',viewport={'width':w,'height':h},has_touch=w<500,device_scale_factor=2 if w<500 else 1); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200])); pg.goto(U+'favicon.svg')
        l=[{'id':'t1','title':'','html':'<p>Some words.</p>','text':'Some words.','t':now,'u':now,'src':[],'fv':99,'on':{},'rabbis':['Rav Hirsch']},{'id':'t2','title':'x','html':'<p>Other</p>','text':'Other','t':now,'u':now,'src':[],'fv':99,'on':{},'rabbis':['Rabbi Sacks']}]
        pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1");localStorage.setItem("tanach:themes",JSON.stringify([{id:"th1",name:"Bitachon",k:"topic",t:1},{id:"th2",name:"Brisker",k:"method",t:1}]))}',l)
        pg.goto(U+'#dvar-edit-t1'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(2200)
        ROW='''s=>{const b=document.querySelector(s),r=b.getBoundingClientRect();return [b.classList.contains("mt"),[...b.querySelectorAll(".tag")].map(t=>t.innerText.replace(/\\s+/g," ").trim()),Math.round(r.width),Math.round(r.height)]}'''
        D=lambda: next(x for x in json.loads(pg.evaluate('localStorage.getItem("tanach:divrei")')) if x['id']=='t1')
        def tap(sel):
            r=pg.evaluate('s=>{const e=document.querySelector(s);e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const t=document.elementFromPoint(x,y);return [x,y,t&&(t.tagName+"."+t.className),t===e||e.contains(t)]}',sel); (pg.touchscreen.tap if w<500 else pg.mouse.click)(r[0],r[1]); pg.wait_for_timeout(250); return r
        ok(f'{w} the empty ones are small, the one it has is a line',pg.evaluate(ROW,'#dvRabbis')[0]==False and pg.evaluate(ROW,'#dvChag')[0] and pg.evaluate(ROW,'#dvChag')[2]<130,[pg.evaluate(ROW,'#dvRabbis'),pg.evaluate(ROW,'#dvChag')])
        # the lists: is it the list that is under the finger?
        for s in ('#dvParshiot select','#dvSefer','#dvTopics select','#dvThemes select','#dvChag select','#dvMef select'):
            r=pg.evaluate('s=>{const e=document.querySelector(s);e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return [t===e,Math.round(r.width),Math.round(r.height)]}',s); ok(f'{w} {s}: a tap on the ＋ is on the list',r[0] and r[2]>=26,r)
        pg.select_option('#dvParshiot select','vayechi'); pg.select_option('#dvParshiot select','bk:ruth'); pg.select_option('#dvTopics select','th1'); pg.select_option('#dvThemes select','th2'); pg.select_option('#dvMef select','rashi'); pg.select_option('#dvChag select',index=2); pg.wait_for_timeout(200)
        ok(f'{w} chosen',all(not pg.evaluate(ROW,s)[0] for s in ('#dvParshiot','.dv-onrow','#dvTopics','#dvThemes','#dvMef','#dvChag')),[pg.evaluate(ROW,s) for s in ('#dvParshiot','.dv-onrow','#dvTopics','#dvThemes','#dvMef','#dvChag')])
        ok(f'{w} the sefer it is on',pg.evaluate('document.querySelector(".tb-selt").innerText.trim()')=='בראשית',pg.evaluate('document.querySelector(".tb-selt").innerText.trim()'))
        tap('#dvPerek'); pg.keyboard.type('49'); tap('#dvPasuk'); pg.keyboard.type('22'); tap('#dvParshiot .tag-h'); tap('.dv-intro'); pg.wait_for_timeout(3200); d=D(); ok(f'{w} saved',d['on'].get('ps')==['vayechi','vayechi:h'] and d['on'].get('c')==49 and d['on'].get('v')==22 and d['on'].get('intro') and d['on'].get('bk')==['ruth'] and d['on'].get('mef')==['rashi'] and len(d['on'].get('chag'))==1 and d['on'].get('th')==['th1','th2'],d['on'])
        # typed: a Rabbi there is, a sefer
        tap('#dvRabbis .tb-open'); a=pg.evaluate('()=>{const e=document.activeElement,r=e.getBoundingClientRect(),s=getComputedStyle(e);return [e.className,Math.round(r.width),s.opacity,s.fontSize]}'); pg.keyboard.type('Rabbi Sacks'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); ok(f'{w} a Rabbi typed',a[0]=='rb-add' and a[2]=='1' and a[1]>120 and pg.evaluate(ROW,'#dvRabbis')[1]==['Rav Hirsch ×','Rabbi Sacks ×'],[a,pg.evaluate(ROW,'#dvRabbis')])
        tap('#dvSf .tb-open'); pg.wait_for_timeout(300); q=pg.evaluate('()=>{const l=document.querySelector("#dvSfList").getBoundingClientRect();return [Math.round(l.left),Math.round(l.right),innerWidth,!document.querySelector("#dvSfList").hidden]}'); pg.screenshot(path=f'/tmp/tags_sf_{w}.png'); pg.keyboard.type('תניא פרק ב'); pg.wait_for_timeout(300); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); ok(f'{w} a sefer typed; its list is all on the screen',q[3] and q[0]>=0 and q[1]<=q[2] and len(pg.evaluate(ROW,'#dvSf')[1])==1,[q,pg.evaluate(ROW,'#dvSf')])
        tap('#dvAt .dv-atadd'); pg.wait_for_timeout(500); pg.wait_for_timeout(500); ok(f'{w} a pasuk or a dibbur: its box opens',pg.evaluate('!!document.querySelector(".dv-panel:not([hidden]) *")'),pg.evaluate('(document.querySelector(".dv-panel")||{innerText:""}).innerText.slice(0,60)')); pg.keyboard.press('Escape'); pg.evaluate('()=>{const x=document.querySelector(".dv-panel .dvp-x");if(x)x.click()}'); pg.wait_for_timeout(200)
        pg.evaluate('document.querySelector("#app").scrollTop=0'); pg.wait_for_timeout(200); pg.screenshot(path=f'/tmp/tags_all_{w}.png')
        tap('.tm-open'); pg.wait_for_timeout(300); ok(f'{w} ✎ opens Your tags',pg.evaluate('!!document.querySelector(".tm-pop .tm-kinds")')); pg.evaluate('document.querySelector(".tm-pop .dtp-x").click()'); pg.wait_for_timeout(200)
        # taken off
        tap('[data-onx]'); pg.evaluate('()=>{for(const s of ["#dvChag","#dvMef","#dvTopics"])document.querySelector(s+" .tag > button:last-child").click()}'); pg.wait_for_timeout(3000); d=D(); ok(f'{w} taken off: small again, and saved',all(pg.evaluate(ROW,s)[0] for s in ('.dv-onrow','#dvChag','#dvMef','#dvTopics')) and not d['on'].get('chag') and not d['on'].get('c') and not d['on'].get('mef'),[pg.evaluate(ROW,'.dv-onrow'),d['on']])
        ok(f'{w} no errors',not errs,errs[:3]); c.close()
    b.close()
print(sum(R),'of',len(R))
