# copying from a daf: where it's from comes before the first Hebrew word; pasted into a dvar Torah it is still linked
import sys,json
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('OK ' if c else 'BAD',n,x)
D=[{'id':'t1','title':'A dvar Torah','html':'<p>A first line.</p><p><br></p>','tags':['x'],'created':1,'updated':2,'t':2}]
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1180,'height':820},service_workers='block',permissions=['clipboard-read','clipboard-write']); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto(U+'favicon.svg'); pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d))}',D)
    clip=lambda: pg.evaluate('''async()=>{const l=await navigator.clipboard.read();const g=async t=>{for(const x of l)if(x.types.includes(t))return await (await x.getType(t)).text();return ""};return [await g("text/plain"),await g("text/html")]}''')
    for h,he in (('#gemara-berakhot-5b','ברכות ה:'),('#mishnah-peah-2-3','פאה'),('#tosefta-peah-2-3','פאה')):
        pg.goto(U+h); pg.wait_for_timeout(2500); n=pg.evaluate('document.querySelectorAll(".dt-g .st, .dt-g .gap").length')
        r=pg.evaluate('()=>{const l=[...document.querySelectorAll(".dt-g .st, .dt-g .gap")].filter(x=>x.textContent.trim().length>8);const e=l[2]||l[0];const b=e.getClientRects()[0];return [b.left+b.width/2,b.top+b.height/2,e.textContent.trim().slice(0,30)]}'); pg.mouse.click(r[0],r[1]); pg.wait_for_timeout(900)
        bt=pg.query_selector('#gemStrip [data-do="copy"]')
        if not bt: ok(h+' the strip',False,n); continue
        bt.click(); pg.wait_for_timeout(700); t,ht=clip(); first=t.strip().lstrip('\u200f'); ok(h+' a stage',first.startswith('(') and he in first[:40] and not first.split('\n')[0].rstrip().endswith(')'),first[:90].replace('\n',' ⏎ ')); keep=ht if h=='#gemara-berakhot-5b' else keep; kt=t if h=='#gemara-berakhot-5b' else kt
        # words highlighted with the pointer, and the device's own Copy
        pg.keyboard.press('Escape'); w=pg.evaluate('()=>{const e=[...document.querySelectorAll(".dt-g .st, .dt-g .gap")].filter(x=>x.textContent.trim().length>40)[3];const b=e.getClientRects()[0];return [b.left,b.right,b.top+b.height/2]}'); pg.mouse.move(w[1]-20,w[2]); pg.mouse.down(); pg.mouse.move(w[1]-60,w[2],steps=4); pg.mouse.move(max(w[0]+10,w[1]-190),w[2],steps=8); pg.mouse.up(); pg.wait_for_timeout(500); pg.keyboard.press('Control+c'); pg.wait_for_timeout(500); t,ht=clip(); f=t.strip().lstrip('\u200f'); ok(h+' words highlighted',f.startswith('(') and he in f[:40],f[:80])
    # Rashi's words
    pg.goto(U+'#gemara-berakhot-5b'); pg.wait_for_timeout(2300); w=pg.evaluate('()=>{const e=document.querySelector(".dt-r .gc");const b=[...e.getClientRects()].find(x=>x.width>80);return [b.left,b.right,b.top+b.height/2]}'); pg.mouse.move(w[1]-8,w[2]); pg.mouse.down(); pg.mouse.move(w[0]+30,w[2],steps=10); pg.mouse.up(); pg.wait_for_timeout(400); pg.keyboard.press('Control+c'); pg.wait_for_timeout(400); t,_=clip(); ok('Rashi',t.strip().lstrip('\u200f').startswith('(רש'),t[:90])
    # pasted into a dvar Torah
    pg.goto(U+'#dvar-edit-t1'); pg.wait_for_timeout(1800); pg.click('#dvText'); pg.keyboard.press('Control+End')
    pg.evaluate('''x=>{const d=new DataTransfer();d.setData("text/html",x[1]);d.setData("text/plain",x[0]);document.querySelector("#dvText").dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}))}''',[kt,keep]); pg.wait_for_timeout(6000)
    s=pg.evaluate('()=>{const d=JSON.parse(localStorage.getItem("tanach:divrei"))[0];return {src:(d.src||[]).map(x=>JSON.stringify(x).slice(0,150)),t:document.querySelector("#dvText").innerText.slice(0,160)}}'); ok('pasted: linked',any("berakhot" in x.lower() or "ברכות" in x for x in s["src"]),s); print(errs[:3]); b.close()
print('bad',bad)
