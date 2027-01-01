# the Talmud and the Mishnah as tags of their own: typed or chosen from the dropdowns, changed, taken off, saved; the filters; on the daf itself
import sys,time,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; R=[]
def ok(n,v,x=''): R.append(bool(v)); print('OK ' if v else 'BAD',n,'|',str(x)[:330],flush=True)
now=int(time.time()*1000)
dt=lambda i,t,sf,**k: dict({'id':i,'title':t,'html':'<p>Some words of it.</p>','text':'Some words of it.','t':now,'u':now,'src':[],'fv':99,'on':{'sf':sf} if sf else {},'rabbis':['Rav Hirsch']},**k)
# every usual spelling of a masechet
BAV="Brachos,Berachos=ברכות|Shabbos,Shabbat=שבת|Eruvin,Eiruvin=עירובין|Pesachim=פסחים|Yoma=יומא|Sukkah,Succah,Sukka=סוכה|Beitza=ביצה|Rosh Hashana,RH=ראש השנה|Taanis,Taanit=תענית|Megillah,Megilla=מגילה|Moed Katan,MK=מועד קטן|Chagigah=חגיגה|Yevamos=יבמות|Kesubos,Kesuvos=כתובות|Nedarim=נדרים|Nazir=נזיר|Sotah=סוטה|Gittin,Gitin=גיטין|Kiddushin,Kidushin=קידושין|Bava Kama,Baba Kamma,BK=בבא קמא|Bava Metzia,BM=בבא מציעא|Bava Basra,Baba Batra,BB=בבא בתרא|Sanhedrin=סנהדרין|Makkos,Makos=מכות|Shevuos,Shavuos=שבועות|Avodah Zarah,Avoda Zara,AZ=עבודה זרה|Horayos=הוריות|Zevachim=זבחים|Menachos=מנחות|Chullin,Chulin=חולין|Bechoros=בכורות|Arachin,Erchin=ערכין|Temurah=תמורה|Kerisos=כריתות|Meilah=מעילה|Niddah,Nidah=נדה"
HEB="ערובין=עירובין|ר״ה=ראש השנה|מו״ק=מועד קטן|קדושין=קידושין|ב״ק=בבא קמא|ב\"מ=בבא מציעא|ב״ב=בבא בתרא|ע״ז=עבודה זרה|נידה=נדה|גטין=גיטין|מסכת ברכות=ברכות|גמרא שבת=שבת|ירושלמי פאה=ירושלמי פאה"
MIS="Avos,Pirkei Avos,אבות,פרקי אבות=אבות|Eduyos,עדויות=עדיות|Middos,מדות=מידות|Keilim=כלים|Ohalos,אוהלות=אהלות|Taharos=טהרות|Mikvaos,מקואות=מקוואות|Machshirin=מכשירין|Yadayim,ידיים=ידים|Peah=פאה|Demai=דמאי|Sheviis=שביעית|Terumos=תרומות|Maaser Sheni=מעשר שני|Bikkurim,בכורים=ביכורים|Shekalim=שקלים|Brachos,משנה ברכות=ברכות|ב״ק=בבא קמא"
# a place however it is written
PL_B={'ברכות ה:':'ה:','ברכות ה.':'ה.','ברכות ה':'ה.','Berachos 5b':'ה:','Berachos 5':'ה.','berachos daf 5b':'ה:','ברכות דף ה ע״ב':'ה:','ברכות ה, ב':'ה:','ברכות סד.':'סד.','ברכות סד:':'','ברכות צ.':'','ברכות פרק ג':'פרק ג׳','Berachos perek 3':'פרק ג׳','ברכות טו:':'טו:','בבא בתרא קע״ו.':'קעו.','ב"מ כ״ד':'כד.','ברכות':''}
PL_M={'אבות ד:א':'ד:א','Avos 4:1':'ד:א','avos 4.1':'ד:א','אבות ד, א':'ד:א','אבות ד א':'ד:א','אבות פ״ד מ״א':'ד:א','אבות פרק ד משנה א':'ד:א','אבות ד':'פרק ד׳','Avos perek 4':'פרק ד׳','אבות ט:א':'','כלים ל:ד':'ל:ד','אבות':''}
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in ((1180,820),(390,844)):
        c=b.new_context(service_workers='block',viewport={'width':w,'height':h},has_touch=w<500,device_scale_factor=2 if w<500 else 1); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200])); pg.goto(U+'favicon.svg')
        L=[dt('t1','',None),dt('t2','Old',[{'id':'b-berakhot','at':'5b'},{'id':'m-avot','at':'פרק ד משנה א'},{'id':'tanya','at':'פרק ב'},{'id':'b-shabbat'}]),dt('t3','',[{'id':'b-berakhot','at':'ה:'}],rabbis=[])]
        pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1")}',L)
        D=lambda i: next(x for x in json.loads(pg.evaluate('localStorage.getItem("tanach:divrei")')) if x['id']==i)
        ROW=lambda k: pg.evaluate('k=>{const b=document.querySelector(`[data-sfk=${k}]`);return [b.classList.contains("mt"),[...b.querySelectorAll(".tag")].map(t=>t.innerText.replace(/\\s+/g," ").replace(/ ?×$/,"").trim())]}',k)
        V=lambda: pg.evaluate('()=>{const g=x=>document.querySelector(`.tpop [data-x=${x}]`);return document.querySelector(".tpop")?[g("m").selectedOptions[0]?.text,g("at").value,document.querySelector(".tp-ok").textContent]:null}')
        def tap(sel):
            r=pg.evaluate('s=>{const e=document.querySelector(s);e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return [x,y,t===e||e.contains(t)]}',sel); (pg.touchscreen.tap if w<500 else pg.mouse.click)(r[0],r[1]); pg.wait_for_timeout(250); return r[2]
        pg.goto(U+'#dvar-edit-t1'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(1500)
        # the box: beneath the pill, nothing moves, it is all on the screen
        Y='()=>["#dvText",".tg .tm-open","#dvSf"].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().top+document.querySelector("#app").scrollTop+scrollY))'
        a=pg.evaluate(Y); hit=tap('[data-sfk=b] .tb-open'); pg.wait_for_timeout(600); z=pg.evaluate(Y); r=pg.evaluate('()=>{const r=document.querySelector(".tpop").getBoundingClientRect();return [r.left,r.right,innerWidth,r.top,r.bottom,innerHeight].map(Math.round)}'); ok(f'{w} the box opens beneath it, nothing moves, all of it on the screen',hit and a==z and r[0]>=0 and r[1]<=r[2] and r[4]<=r[5],[a,z,r])
        ok(f'{w} on the phone the keyboard waits; else the search is ready',pg.evaluate('document.activeElement.className==="tp-q"')==(w>=700),pg.evaluate('document.activeElement.className'))
        g=pg.evaluate('()=>{const s=document.querySelector(".tpop [data-x=m]");return [[...s.querySelectorAll("optgroup")].map(o=>o.label),s.options.length]}'); ok(f'{w} the masechtot, by seder',g[0][:3]==['זרעים','מועד','נשים'] and g[1]>=77,g)
        bad=[]
        for t in (BAV+'|'+HEB).split('|'):
            l,he=t.split('=')
            for n in l.split(','):
                pg.fill('.tp-q',n+(' ג:' if n[0]>='א' else ' 3b')); v=V()
                if v[0]!=he or v[1]!='ג:': bad.append([n,v])
        ok(f'{w} every spelling of the masechtot',not bad,bad[:6]); bad=[]
        for t,e in PL_B.items():
            pg.fill('.tp-q',t); v=V()
            if v[1]!=e or v[0]=='מסכת': bad.append([t,v])
        ok(f'{w} a daf however it is written; only one that there is',not bad,bad[:6])
        pg.fill('.tp-q','ברכ'); a=V(); pg.fill('.tp-q','xyz'); z=V(); n=pg.evaluate('document.querySelector(".tp-h").innerText'); ok(f'{w} begun to be typed; and one that isn’t there',a[0]=='ברכות' and z[0]=='מסכת' and n=='לא נמצא' and pg.evaluate('document.querySelector(".tp-ok").disabled'),[a,z,n])
        # from the dropdowns
        pg.select_option('.tpop [data-x=m]','shabbat'); g=pg.evaluate('()=>{const s=document.querySelector(".tpop [data-x=at]");return [[...s.querySelectorAll("optgroup")].map(o=>o.label).slice(0,2),s.options.length,document.querySelector(".tp-q").value]}'); pg.select_option('.tpop [data-x=at]','לא.'); v=V(); tap('.tp-ok'); ok(f'{w} from the dropdowns',g[0][0].startswith('פרק א׳ · יציאות השבת') and g[1]>300 and g[2]=='' and v[2]=='הוספה: שבת לא.' and ROW('b')==[False,['שבת לא.']] and pg.evaluate('!document.querySelector(".tpop")'),[g,v,ROW('b')])
        # typed, and Enter; the same one twice is one
        for _ in (1,2): tap('[data-sfk=b] .tb-open'); pg.wait_for_timeout(300); pg.fill('.tp-q','Berachos 5b'); pg.focus('.tp-q'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
        ok(f'{w} typed, with Enter; twice is once',ROW('b')[1]==['שבת לא.','ברכות ה:'],ROW('b'))
        # the mishnah
        tap('[data-sfk=m] .tb-open'); pg.wait_for_timeout(500); bad=[]
        for t in MIS.split('|'):
            l,he=t.split('=')
            for n in l.split(','):
                pg.fill('.tp-q',n+(' ב:א' if n[0]>='א' else ' 2:1')); v=V()
                if v[0]!=he or v[1]!='ב:א': bad.append([n,v])
        for t,e in PL_M.items():
            pg.fill('.tp-q',t); v=V()
            if v[1]!=e or v[0]=='מסכת': bad.append([t,v])
        ok(f'{w} the Mishnah: every spelling, a mishnah however it is written',not bad,bad[:6]); pg.fill('.tp-q','אבות ד:א'); tap('.tp-ok'); ok(f'{w} a mishnah',ROW('m')==[False,['אבות ד:א']],ROW('m'))
        # another place, from the one that is there; closing without a change: a tap outside, Escape, the same tap again
        tap('[data-tpe="0"]'); pg.wait_for_timeout(400); v=V(); pg.select_option('.tpop [data-x=at]','פרק א׳'); u=V(); tap('.tp-ok'); ok(f'{w} changed',v[0]=='שבת' and v[1]=='לא.' and v[2].startswith('שינוי') and u[2]=='שינוי: שבת פרק א׳' and ROW('b')[1]==['שבת פרק א׳','ברכות ה:'],[v,u,ROW('b')])
        n=[]
        tap('[data-tpe="1"]'); n.append(bool(V())); tap('[data-tpe="1"]'); n.append(bool(V())); tap('[data-tpe="1"]'); pg.keyboard.press('Escape'); pg.wait_for_timeout(150); n.append(bool(V())); tap('[data-sfk=m] .tb-open'); n.append(bool(V())); tap('.dv-docend .dv-endmark'); n.append(bool(V())); ok(f'{w} closed by the same tap, Escape, or a tap elsewhere; still in the editor',n==[True,False,False,True,False] and '#dvar-edit-t1' in pg.url and ROW('b')[1]==['שבת פרק א׳','ברכות ה:'],n)
        pg.wait_for_timeout(3200); d=D('t1'); ok(f'{w} saved',d['on'].get('sf')==[{'id':'b-shabbat','at':'פרק א׳'},{'id':'b-berakhot','at':'ה:'},{'id':'m-avot','at':'ד:א'}],d['on'])
        # the sefarim's own box: without them, but a masechet typed there goes to its line
        tap('#dvSf .tb-open'); pg.wait_for_timeout(300); l=pg.evaluate('document.querySelector("#dvSfList").innerText'); ok(f'{w} the sefarim’s list is without them','תלמוד ברכות' not in l and 'משנה ברכות' not in l and 'רמב״ם' in l and 'עין יעקב' in l,l[:120].replace('\n',' ')); pg.keyboard.type('מכות י.'); pg.wait_for_timeout(300); pg.keyboard.press('Enter'); pg.wait_for_timeout(250); pg.keyboard.type('תניא פרק ב'); pg.wait_for_timeout(300); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); ok(f'{w} a daf typed there goes to the Talmud',ROW('b')[1][-1]=='מכות י.' and ROW('s')[1]==['תניא פרק ב'],[ROW('b'),ROW('s')])
        pg.keyboard.press('Escape'); pg.evaluate('document.querySelector("[data-sfk=m] [data-sfr]").click()'); pg.wait_for_timeout(3200); d=D('t1'); ok(f'{w} taken off',ROW('m')==[True,[]] and [x['id'] for x in d['on']['sf']]==['b-shabbat','b-berakhot','b-makkot','tanya'],d['on'])
        pg.screenshot(path=f'/tmp/pl_ed_{w}.png')
        # those that were there before
        pg.goto(U+'#dvar-edit-t2'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(1500); ok(f'{w} the tags there were: each on its line',[ROW(k)[1] for k in 'bms']==[['ברכות ה:','שבת'],['אבות ד:א'],['תניא פרק ב']],[ROW(k) for k in 'bms'])
        # reading; the page of them, and its filters
        pg.goto(U+'#dvar-t2'); pg.wait_for_selector('.dvar-view'); pg.wait_for_timeout(500); t=pg.evaluate('[...document.querySelectorAll(".dvar-view .dc-sf")].map(x=>x.innerText.replace(/\\s+/g," "))'); ok(f'{w} reading: in both languages','Talmud Berakhot 5b' in t[0] and 'תלמוד ברכות ה:' in t[0] and 'Pirkei Avot 4:1' in t[1],t)
        pg.goto(U+'#divrei-torah'); pg.wait_for_selector('.sp-filters'); pg.wait_for_timeout(900); T=lambda: pg.evaluate('[...document.querySelectorAll("#app .dcard .dc-title")].map(x=>x.innerText)')
        s=pg.evaluate('()=>Object.fromEntries(["gem","mish","sf"].map(k=>{const e=document.querySelector(`select[data-f=${k}]`);return [k,e&&[...e.options].map(o=>o.text)]}))'); ok(f'{w} the filters: the Talmud, the Mishnah and the rest',s['gem']==['כל התלמוד','ברכות (3)','שבת (2)','מכות (1)'] and s['mish']==['כל המשנה','אבות (1)'] and s['sf'][1:]==['תניא (2)'],s); ok(f'{w} one with no title goes by its place','Talmud Berakhot 5b' in T(),T())
        n=[]
        for k in ('gem','mish','sf'): pg.evaluate('k=>document.querySelector(`.sp-chips [data-v=${k}]`).click()',k); pg.wait_for_timeout(300); n.append(len(T()))
        pg.evaluate('document.querySelector(".sp-chips [data-v=\'\']").click()'); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/pl_page_{w}.png'); ok(f'{w} by kind',n==[3,1,2],n); l=pg.evaluate('[...document.querySelectorAll(".fpill .fp-l")].map(x=>x.textContent)'); ok(f'{w} their names in Hebrew',l[2:5]==['תלמוד','משנה','ספרים נוספים'],l)
        pg.evaluate('()=>{const s=document.querySelector("select[data-f=gem]");s.value="b-shabbat";s.dispatchEvent(new Event("change",{bubbles:true}))}'); pg.wait_for_timeout(300); ok(f'{w} by masechet',len(T())==2,T())
        pg.evaluate('document.querySelector(".sp-clear").click()'); pg.wait_for_timeout(300); ok(f'{w} Clear',len(T())==3,T())
        # on the daf itself
        pg.goto(U+'#gemara-berakhot-5b'); pg.wait_for_selector('.gn-dt',timeout=9000); ok(f'{w} on the amud: a scroll',pg.evaluate('document.querySelector(".gn-dt").dataset.dts.split(",").sort().join()')=='t1,t2,t3',pg.evaluate('document.querySelector(".gn-dt").dataset.dts'))
        ok(f'{w} no errors',not errs,errs[:3]); c.close()
    b.close()
print(sum(R),'of',len(R))
