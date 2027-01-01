# a newer version of the site: opened by itself when the site is come back to, or opened, and nothing is disturbed by it; in the same place; else it is offered (1 Jan 2027)
#   python3 tests/new_version.py        (it serves the site's folder itself, in versions of its own)
import sys,os,re,json,time,hashlib,threading,http.server; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
VER=['aaaaaaaaaaaa']; bad=0; now=int(time.time()*1000)
def say(ok,what,more=''):
    global bad; bad+=not ok; print(('OK  ' if ok else 'BAD ')+what,more if not ok else '',flush=True)
def body(f):
    b=open(f'{R}/{f}','rb').read(); v=VER[0].encode()
    if f=='app.js': b=re.sub(rb'const SITE_V = "[^"]*";',b'const SITE_V = "'+v+b'";window.__v="'+v+b'";',b)
    if f=='index.html': b=re.sub(rb'\?v=[0-9a-f]*"',b'?v='+v+b'"',b)
    return b
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=R,**k)
    def log_message(s,*a): pass
    def do_GET(s):
        f=s.path.split('?')[0].lstrip('/') or 'index.html'
        if f=='version.json': b=json.dumps({'v':VER[0],'f':{x:hashlib.sha1(body(x)).hexdigest()[:12] for x in json.load(open(f'{R}/version.json'))['f']}}).encode()
        elif f in ('app.js','index.html'): b=body(f)
        else: return super().do_GET()
        s.send_response(200); s.send_header('Content-Type',{'js':'text/javascript','html':'text/html; charset=utf-8','json':'application/json'}[f.split('.')[-1]]); s.send_header('Content-Length',str(len(b))); s.send_header('Cache-Control','no-cache'); s.end_headers(); s.wfile.write(b)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); U=f'http://localhost:{srv.server_address[1]}/'
VIS='''(h)=>{Object.defineProperty(document,"visibilityState",{value:h?"hidden":"visible",configurable:true});Object.defineProperty(document,"hidden",{value:h,configurable:true});document.dispatchEvent(new Event("visibilitychange"))}'''
def away(pg,sec): pg.evaluate(VIS,True); pg.evaluate('s=>{window.__late+=s*1000}',sec); pg.wait_for_timeout(300); pg.evaluate(VIS,False)
def v(pg):
    for _ in range(40):
        try: return pg.evaluate('window.__v')
        except Exception: pg.wait_for_timeout(100)
def becomes(pg,want,sec=14):
    t=time.time()
    while time.time()-t<sec:
        if v(pg)==want: return True
        pg.wait_for_timeout(200)
    return False
TOP='()=>{const r=[...document.querySelectorAll(".reader .verse[data-s]")].find(x=>x.getBoundingClientRect().bottom>140);return r?[r.id,Math.round(r.getBoundingClientRect().top)]:null}'
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); c.add_init_script('window.__late=0;{const d=Date.now.bind(Date);Date.now=()=>d()+window.__late}'); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto(U+'favicon.svg'); pg.evaluate('d=>{localStorage.setItem("tanach:rec-seen2","1");localStorage.setItem("tanach:divrei",JSON.stringify(d))}',[{'id':'n1','title':'One','html':'<p>Words.</p>','text':'Words.','t':now,'u':now,'src':[],'fv':99,'on':{}}])
    pg.goto(U+'#genesis-1-1'); pg.wait_for_selector('#v-genesis-1-20'); pg.wait_for_function('()=>navigator.serviceWorker.controller',timeout=40000); pg.wait_for_timeout(2500)
    pg.evaluate('()=>{document.querySelector("#v-genesis-1-20").scrollIntoView();scrollBy(0,-170)}'); pg.touchscreen.tap(200,8); pg.wait_for_timeout(1200); a=pg.evaluate(TOP)
    VER[0]='bbbbbbbbbbbb'; away(pg,10); say(not becomes(pg,'bbbbbbbbbbbb',5),'come back to after ten seconds: nothing happens')
    away(pg,100); ok=becomes(pg,'bbbbbbbbbbbb'); say(ok,'come back to after a minute and more: the new version is opened by itself',v(pg)); pg.wait_for_timeout(2500); z=pg.evaluate(TOP); say(bool(a and z and a[0]==z[0] and abs(a[1]-z[1])<4),'  in the same place',[a,z])
    n=pg.evaluate('performance.timeOrigin'); pg.wait_for_timeout(1000); away(pg,100); pg.wait_for_timeout(4000); say(pg.evaluate('performance.timeOrigin')==n,'  and only once')
    VER[0]='cccccccccccc'; pg.evaluate(VIS,True); pg.evaluate('()=>{window.__late+=90000}'); pg.evaluate(VIS,False); pg.wait_for_timeout(30); pg.touchscreen.tap(200,8); say(not becomes(pg,'cccccccccccc',6),'touched at once as it is come back to: it isn’t opened again under your finger',v(pg)); say('new version' in pg.evaluate('document.querySelector("#toast").innerText'),'  and is offered',pg.evaluate('document.querySelector("#toast").innerText'))
    pg.keyboard.press('Escape'); pg.evaluate('()=>document.querySelectorAll(".overlay:not([hidden])").forEach(x=>x.hidden=true)'); pg.goto(U+'#dvar-edit-n1'); pg.wait_for_selector('#dvText'); pg.wait_for_timeout(3000); VER[0]='dddddddddddd'; was=v(pg); pg.click('#dvText'); away(pg,200); say(not becomes(pg,'dddddddddddd',7),'a dvar Torah open for writing: it isn’t opened by itself',[was,v(pg)])
    pg.goto('about:blank'); pg.goto(U+'#genesis-1-1'); ok=becomes(pg,'dddddddddddd'); say(ok,'the site opened, and nothing touched: it becomes the new one',v(pg)); say(not errs,'no error',errs[:3]); b.close()
print('new version: as it should be' if not bad else f'{bad} BAD'); sys.exit(1 if bad else 0)
