# two devices open at once, and what one writes is seen on the other, on the page that is open there, with nobody touching it ("phone and mobile don't seem to be entirely synced": 1 Jan 2027)
#   python3 tests/saving_devices.py [address of the site, http://localhost:8765/ unless given] [screens | writing | talmud | full | same: one part of it]
import sys,os,time,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from account import *
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; now=int(time.time()*1000); bad=0; only=sys.argv[2] if len(sys.argv)>2 else ''; part=lambda n: only in ('',n)
def say(ok,what,more=''):
    global bad; bad+=not ok; print(('OK  ' if ok else 'BAD ')+what,more if not ok else '',flush=True)
def dev(b,fs,w=1024,h=768,seed=None,clock=0):
    c=b.new_context(viewport={'width':w,'height':h},service_workers='block',has_touch=True); c.route('https://firestore.googleapis.com/**',fs.route); pg=c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200]))
    c.add_init_script('window.__late=0;{const d=Date.now.bind(Date);Date.now=()=>d()+window.__late}')
    pg.goto(U+'favicon.svg'); pg.evaluate('o=>{for(const k in o)localStorage.setItem("tanach:"+k,JSON.stringify(o[k]));localStorage.setItem("tanach:rec-seen2","1")}',seed or {}); pg.evaluate(ACCT); pg.c=c; return pg
def until(pg,js,sec=34,arg=None):
    t=time.time()
    while time.time()-t<sec:
        if pg.evaluate(js,arg): return time.time()-t
        pg.wait_for_timeout(300)
    return None
def has(pg,k): return pg.evaluate('k=>JSON.parse(localStorage.getItem("tanach:"+k)||"null")',k)
def end(pg): pg.evaluate('()=>{const e=document.querySelector("#dvText");e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild);r.collapse(false);const g=getSelection();g.removeAllRanges();g.addRange(r)}')
SEED={'mytx':{'p:genesis:1:1':{'en':'MY OWN WORDS HERE','h':1,'t':now}},'myhe':{'p:genesis:1:2':{'he':'<b>וְהָאָ֗רֶץ</b> הָיְתָ֥ה תֹ֙הוּ֙ וָבֹ֔הוּ וְחֹ֖שֶׁךְ עַל־פְּנֵ֣י תְה֑וֹם וְר֣וּחַ אֱלֹהִ֔ים מְרַחֶ֖פֶת עַל־פְּנֵ֥י הַמָּֽיִם׃','t':now}},
  'divrei':[dt('n1','A new one from the iPad','<p>Words on the pasuk.</p>',now,on={'s':'genesis','c':1,'v':1})],'favourites':[{'b':'genesis','c':1,'v':3,'t':now}],'bookmarks':[{'b':'genesis','c':1,'v':4,'t':now}]}
own='()=>document.querySelector("#app").innerText.includes("MY OWN WORDS")'; new='()=>document.querySelector("#app").innerText.includes("A new one from")'
WORD='''(w)=>{const el=document.querySelector(".dt-g"),t=document.createTreeWalker(el,4);let n;const bare=(x)=>x.replace(/[\\u0591-\\u05c7]/g,"");while(n=t.nextNode()){const B=bare(n.data);const i=B.indexOf(w);if(i<0)continue;let c=0,s=-1,e=-1;for(let k=0;k<n.data.length;k++){if(/[\\u0591-\\u05c7]/.test(n.data[k]))continue;if(c===i&&s<0)s=k;c++;if(c===i+w.length){e=k+1;break}}const r=document.createRange();r.setStart(n,s);r.setEnd(n,e);const b=r.getBoundingClientRect();return [b.left,b.right,(b.top+b.bottom)/2]}return null}'''
G="()=>[...new Set([...document.querySelectorAll('.dt-g .st')].map(x=>x.dataset.k))].length"
def make(pg,a,z,txt,ty):
    x,y=pg.evaluate(WORD,a),pg.evaluate(WORD,z); pg.mouse.move(x[1]-4,x[2]); pg.mouse.down(); pg.mouse.move((x[0]+y[1])/2,(x[2]+y[2])/2,steps=5); pg.mouse.move(y[0]+4,y[2],steps=6); pg.mouse.up(); pg.wait_for_timeout(700)
    pg.locator('#gemSel [data-s=tr]').click(timeout=4000); pg.wait_for_timeout(400); pg.keyboard.type(txt); pg.locator(f'.ge-chip[data-ty={ty}]').click(timeout=4000); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
with sync_playwright() as p:
    b=p.chromium.launch()
    # what is written on one is on the open page of the other, by itself
    for page,hash_,sees in (('the Tanach in Scroll','#genesis-1-1',[('own English',own),('own Hebrew','()=>/<b[^>]*>וְהָאָ/.test(document.querySelector("#v-genesis-1-2").innerHTML)'),('a star','()=>!!document.querySelector("#v-genesis-1-3 .fav-btn.on")'),('a bookmark','()=>!!document.querySelector("#v-genesis-1-4 .bm-btn.on")'),('a dvar Torah on the pasuk','()=>!!document.querySelector("#v-genesis-1-1 .dt-chip, #v-genesis-1-1 [class*=dt-]")')]),
                            ('the Tanach in Pages','#genesis-1-2',[('own Hebrew','()=>/<b[^>]*>וְהָאָ\\u0597/.test(document.querySelector(".pager").innerHTML)')]),('the home page','#',[('a dvar Torah',new)]),('the list of divrei Torah','#divrei-torah',[('a dvar Torah',new)]),('favourites','#favourites',[('a star','()=>document.querySelectorAll("#app .fcard").length>0')])) if part('screens') else ():
        fs=FS2(); B=dev(b,fs,390,844,seed={'settings':{'view':'pages'}} if 'Pages' in page else {}); B.goto(U+hash_); B.wait_for_timeout(4500); y0=B.evaluate('scrollY')
        A=dev(b,fs,1024,768,seed=SEED); A.goto(U+'#genesis-1-1'); first=None
        for what,js in sees:
            t=until(B,js); first=first or t; say(t is not None,f'{page}: {what} from the other device'+(f' ({t:.0f}s)' if t is not None and what==sees[0][0] else ''),[k for k in SEED if not has(B,k)])
        say(abs(B.evaluate('scrollY')-y0)<3,f'{page}: nothing moved',B.evaluate('scrollY')-y0); say(not B.errs and not A.errs,f'{page}: no error',B.errs+A.errs); A.c.close(); B.c.close()
    if part('writing'):
      # written on one while it is open for reading on the other; and what that costs
      fs=FS2(); [fs.put(f'z-gem-berakhot_{i}',{'data':{},'tomb':{}}) for i in range(30)]; [fs.put(f'zz-dt-x{i}',{'v':[]}) for i in range(50)]
      A=dev(b,fs,seed={'divrei':[dt('n1','One','<p>Words to begin with.</p>',now-9e6)]}); A.goto(U+'#dvar-edit-n1'); A.wait_for_selector('#dvText'); A.wait_for_timeout(4000)
      B=dev(b,fs,390,844); B.goto(U+'#dvar-n1'); B.wait_for_timeout(5000); end(A); r,w,t=fs.reads,fs.writes,time.time()
      for i in range(10): A.keyboard.type(f' and more words {i}',delay=25); A.wait_for_timeout(3300)
      d=time.time()-t; say((fs.reads-r)/d*3600<4000,f'an hour of writing, with both open: {(fs.reads-r)/d*3600:.0f} reads (it was 150,000)'); say((fs.writes-w)/d*3600<5000,f'  and {(fs.writes-w)/d*3600:.0f} writes')
      t=until(B,'()=>document.querySelector(".dvar-body").innerText.includes("more words 9")'); say(t is not None,'what is being written is read on the other'+(f' ({t:.0f}s)' if t is not None else ''),B.evaluate('document.querySelector("#app").innerText')[:200])
      # gone over from one to the other, and back, with the dvar Torah open for writing on both
      A.keyboard.type(' FROM-A'); t=until(B,'()=>/FROM-A/.test(document.querySelector(".dvar-body").innerText)'); say(t is not None,'the last words too'); B.goto(U+'#dvar-edit-n1'); B.wait_for_selector('#dvText'); B.wait_for_timeout(1500)
      B.evaluate('()=>{const e=document.querySelector("#dvText");e.focus();const r=document.createRange();r.setStart(e.firstElementChild.firstChild||e.firstElementChild,0);r.collapse(true);const g=getSelection();g.removeAllRanges();g.addRange(r)}'); B.keyboard.type('FROM-B ')
      t=until(A,'()=>/^\\s*FROM-B[^]*FROM-A/.test(document.querySelector("#dvText").innerText)'); say(t is not None,'open for writing on both: what was added on the other comes in'+(f' ({t:.0f}s)' if t is not None else ''),A.evaluate('document.querySelector("#dvText").innerText')[:300]); end(A); A.keyboard.type(' AGAIN-A'); t=until(B,'()=>/^\\s*FROM-B[^]*FROM-A AGAIN-A/.test(document.querySelector("#dvText").innerText)'); say(t is not None,'  and back',B.evaluate('document.querySelector("#dvText").innerText')[:300]); say(not A.errs and not B.errs,'no error',A.errs+B.errs)
      # a device that has the site as it was before: it writes, and puts nothing in the pulse
      v=fs.val('divrei'); u=int(time.time()*1000)+60000; v['data'].append(dt('old1','From an old version','<p>x</p>',u)); fs.put('divrei',v); A.goto(U+'#divrei-torah'); A.wait_for_timeout(1500)
      A.evaluate('window.__late=11*60000;window.dispatchEvent(new Event("online"))'); t=until(A,'()=>document.querySelector("#app").innerText.includes("From an old version")',80); say(t is not None,'what a device with the site as it was before wrote, at the next look at everything (ten minutes)',has(A,'divrei') and len(has(A,'divrei')))
      A.c.close(); B.c.close()
    if part('talmud'):
      # the same daf open on both: a stage made on one is drawn on the other
      fs=FS2(); A=dev(b,fs,1024,1100); A.goto(U+'#gemara-berakhot-2a'); A.wait_for_timeout(4000); B=dev(b,fs,1024,1100); B.goto(U+'#gemara-berakhot-2a'); B.wait_for_timeout(4500)
      n=A.evaluate(G); make(A,'קורין','בערבין','one','question'); t=until(B,'(n)=>('+G+')()>n',arg=n); say(t is not None,'the Talmud: a stage from the other device'+(f' ({t:.0f}s)' if t is not None else ''),[k for k in fs.d if k.startswith('z-')])
      n=B.evaluate(G); make(B,'וחכמים','חצות','two','answer'); t=until(A,'(n)=>('+G+')()>n',arg=n); say(t is not None,'  and back'); r=fs.reads; A.wait_for_timeout(30000); say(fs.reads-r<8,'  left open, hardly anything is asked',fs.reads-r)
      fs.old=True; C=dev(b,fs,1024,1100); C.goto(U+'#gemara-berakhot-2a'); C.wait_for_timeout(5000); say(C.evaluate(G)==A.evaluate(G)>0,'  a third one, where the stages can’t be asked for by name',[C.evaluate(G),A.evaluate(G)]); say(not(A.errs+B.errs+C.errs),'  no error',A.errs+B.errs+C.errs); [x.c.close() for x in (A,B,C)]
    if part('full'):
      # the day's share used up: said once, all kept, and sent when there is more
      fs=FS2(); A=dev(b,fs,seed={'divrei':[dt('n1','One','<p>Words to begin with.</p>',now-9e6)]}); A.goto(U+'#dvar-edit-n1'); A.wait_for_selector('#dvText'); A.wait_for_timeout(4000); fs.full=True; A.evaluate('window.__late=11*60000'); end(A); A.keyboard.type(' AFTER-FULL'); A.wait_for_timeout(5000)
      t=until(A,'()=>/had its share for today/.test(document.querySelector("#toast").innerText)',40); say(t is not None,'the share used up: it says so',A.evaluate('document.querySelector("#toast").innerText')); n=fs.reqs; A.wait_for_timeout(15000); say(fs.reqs-n<4,'  and isn’t asked again and again',fs.reqs-n)
      say('AFTER-FULL' in json.dumps(has(A,'divrei')),'  what was written is kept on the device'); fs.full=False; A.evaluate('window.__late=23*60000;window.dispatchEvent(new Event("online"))'); t=None; t0=time.time()
      while time.time()-t0<20 and t is None:
          A.wait_for_timeout(400); t=time.time()-t0 if 'AFTER-FULL' in json.dumps(fs.val('divrei') or '') else None
      say(t is not None,'  and sent when it may be again'); A.c.close()
    if part('full'):
      # and if the small document could not be had at all, everything still goes between them, as it did before
      fs=FS2(); fs.nopulse=True; B=dev(b,fs,390,844); B.goto(U+'#'); B.wait_for_timeout(3000); A=dev(b,fs,seed=SEED); A.goto(U+'#divrei-torah'); A.wait_for_timeout(4500); B.evaluate('window.dispatchEvent(new Event("online"))'); t=until(B,new,12); say(t is not None,'without the small document: as before',has(B,'divrei')); say(not(A.errs+B.errs),'  no error',A.errs+B.errs); A.c.close(); B.c.close()
    if part('same'):
      # of one time and not the same: both come to have one
      fs=FS2(); x=dt('n1','One','<p>The same words.</p>',now-9e6); A=dev(b,fs,seed={'divrei':[dict(x,sum='A short one')]}); A.goto(U+'#divrei-torah'); A.wait_for_timeout(4500); B=dev(b,fs,390,844,seed={'divrei':[dict(x,rabbis=['Me','Another one'],html='<p>The same  words.</p>')]}); B.goto(U+'#divrei-torah'); B.wait_for_timeout(4500); A.wait_for_timeout(24000)
      a,z=has(A,'divrei')[0],has(B,'divrei')[0]; say(a==z,'of one time and not the same: both devices come to have the same one',{k:(a.get(k),z.get(k)) for k in set(a)|set(z) if a.get(k)!=z.get(k)})
    b.close()
print('devices: as it should be' if not bad else f'{bad} BAD'); sys.exit(1 if bad else 0)
