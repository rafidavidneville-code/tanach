# opened before anything is published: the main pages, in Scroll and in Pages, a daf, a mishnah, a dvar Torah and a sheet; any error stops it
import os,sys,subprocess,time,socket
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
U='http://localhost:8765/'
def up():
    s=socket.socket(); s.settimeout(1)
    try: s.connect(('127.0.0.1',8765)); return True
    except Exception: return False
    finally: s.close()
if not up(): subprocess.Popen(['setsid','python3','-m','http.server','8765'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1.5)
SEED="""()=>{const t=Date.now(); localStorage.setItem('tanach:divrei',JSON.stringify([{id:'d0',title:'A dvar Torah',html:'<p>"בן פרת יוסף" (בראשית מט:כב) and Shabbos 88a.</p>',text:'"בן פרת יוסף" (בראשית מט:כב) and Shabbos 88a.',t,u:t,src:[]}])); localStorage.setItem('tanach:sheets',JSON.stringify([{id:'s0',title:'A sheet',items:[{k:'p',s:'genesis',c:49,v:22},{k:'h',text:'A heading',id:'h1'},{k:'n',html:'<p>A note</p>',id:'n1'}],t,u:t}]));}"""
WANT={'':'.hub','#tanach':'a','#gemara':'.gh-shas','#mishnah':'.gh-shas','#parsha-shemot':'.verse','#isaiah-40':'.verse','#gemara-berakhot-5a':'.daf','#mishnah-peah-2-3':'.daf','#tosefta':'.gh-shas','#tosefta-berakhot-4-1':'.daf','#yerushalmi':'.gh-shas','#yerushalmi-shabbat-2a':'.daf','#yerushalmi-berakhot-1-2':'.daf','#dvar-d0':'.dvar-body','#recover':'.rc-tabs','#recover-d0':'.rc-now','#dvar-edit-d0':'[contenteditable=true]','#sheet-s0':'.sh-it','#sheets':'a','#favourites':'#app *','#dictionary':'#app *','#account':'#app *'}
import os
if not os.path.isdir(ROOT+'/data/yerushalmi'): WANT={k:v for k,v in WANT.items() if not k.startswith('#yerushalmi')}
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1180,'height':820},service_workers='block',has_touch=True); pg=c.new_page(); E=[]; pg.on('pageerror',lambda e:E.append(str(e)[:200])); at=['']
    pg.on('response',lambda r:E.append(f'{r.status} {r.url}') if r.status>=400 and 'localhost' in r.url else None)
    def go(h,sel,ms=5000):
        n=len(E); pg.goto('about:blank'); pg.goto(U+h)
        try: pg.wait_for_selector(sel,timeout=ms,state='attached')
        except Exception: E.append(f'nothing on {h or "Home"} ({sel})')
        pg.wait_for_timeout(350)
        for x in E[n:]: print('  ',h or 'Home',x)
    pg.goto(U); pg.evaluate(SEED)
    for h,sel in WANT.items(): go(h,sel)
    # (nothing drawn over the words of a daf: on 1 Jan 2027 a class given to a new box was also that of the daf's empty places, and two white boxes lay over its first lines)
    go('#gemara-berakhot-2a','.daf .dt-g'); pg.wait_for_timeout(900); over=pg.evaluate("()=>[...document.querySelectorAll('.daf .sp')].filter(x=>{const s=getComputedStyle(x);return s.boxShadow!=='none'||parseFloat(s.borderTopWidth)||!/rgba\\(0, 0, 0, 0\\)|transparent/.test(s.backgroundColor)||s.float==='none'}).map(x=>x.className)")
    if over: E.append(f'boxes over the daf: {over[:4]}'); print('  ',E[-1])
    pg.evaluate("()=>localStorage.setItem('tanach:settings',JSON.stringify({view:'pages',sephHaft:true,sephOn:1,haftarah:true}))")
    for h in ('#exodus-1-5','#parsha-shemot-haftarah','#psalms-1-1'): go(h,'.pg-pasuk')
    # everything the site has can be downloaded
    pg.goto('about:blank'); pg.goto(U+'#offline'); pg.wait_for_timeout(1500); left=pg.evaluate("()=>window.__tanachDebug.offLeft()")
    if left: E.append(f'{len(left)} files that nothing on the offline page downloads: {left[:6]}'); print('  ',E[-1])
    b.close()
print('smoke:',f'{len(E)} ERRORS' if E else 'all pages open'); sys.exit(1 if E else 0)
