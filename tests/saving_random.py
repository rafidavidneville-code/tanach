import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
# an iPad (two windows), and a phone; anything at any time — sent or not, put away, the browser's store gone back — and at the end: is everything there, everywhere?
import sys,time,json,random; 
exec(open(H + '/saving_windows.py').read().split("def run(b):")[0].replace("only=sys.argv[2:]","only=[]"))
seed=int(sys.argv[2]) if len(sys.argv)>2 else 1; N=int(sys.argv[3]) if len(sys.argv)>3 else 26; rnd=random.Random(seed)
with sync_playwright() as p:
    b=p.chromium.launch(); fs=FS2(); OLD={'theme':'paper','haftOn2':1,'sephOn':1}
    l=[dt('d%d'%i,'Number %d'%i,'<p>The words of number %d.</p>'%i,now-(20+i)*3600e3) for i in range(6)]; fs.put('divrei',{'data':l,'tomb':{},'t':1})
    A=dev(b,fs,seed={'divrei':l,'settings':OLD}); B=dev(b,fs,390,844,seed={'divrei':l,'settings':OLD}); W=A.c.new_page(); watch(W); W.add_init_script('window.addEventListener("storage",e=>{if(window.__deaf)e.stopImmediatePropagation()},true)')
    P={'iPad':A,'phone':B,'window':W}; off={'iPad':0,'phone':0}; own={'iPad':['d0','d1'],'window':['d2','d3'],'phone':['d4','d5']}; want={}; favs={}; sets={}; snap={}
    fs.fail=lambda rq: False
    # (one that can't send: its context goes offline for the account)
    def line(who,on):
        k='iPad' if who=='window' else who; off[k]=on; c=P[k].c
        c.unroute('https://firestore.googleapis.com/**'); c.route('https://firestore.googleapis.com/**',(lambda r: r.abort()) if on else fs.route)
    for pg in P.values(): pg.goto(U+'#divrei-torah'); pg.wait_for_timeout(2500)
    for i in range(N):
        who=rnd.choice(['iPad','iPad','phone','window']); pg=P[who]; op=rnd.choice(['write','write','write','fav','set','set','new','hide','line','back','reload'])
        try:
            pg.bring_to_front()
            if who!='phone': W.evaluate('v=>{window.__deaf=v}',who!='window')
            if op=='write' or op=='new':
                id=rnd.choice(own[who]) if op=='write' else 'new'; w=f'W{i}{who[0]}'; pg.evaluate('h=>{location.hash=h}',f'#dvar-edit-{id}' if id!='new' else '#dvar-new'); pg.wait_for_timeout(1300); pg.evaluate("()=>{const e=document.querySelector('#dvText');e.focus();const r=document.createRange();r.selectNodeContents(e.lastElementChild||e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}"); pg.keyboard.type(' '+w+' ' ); pg.wait_for_timeout(2700 if rnd.random()<.7 else 300)
                if id=='new': id=None
                want[w]=id; pg.evaluate('location.hash="#divrei-torah"'); pg.wait_for_timeout(500)
            elif op=='fav': v=rnd.randint(1,20); pg.evaluate('h=>{location.hash=h}',f'#genesis-1-{v}'); pg.wait_for_timeout(1800); on=pg.evaluate('v=>{const b=document.querySelector(`#v-genesis-1-${v} .fav-btn`);b.click();return b.classList.contains("on")}',v); favs[v]=on; pg.wait_for_timeout(300)
            elif op=='set':
                k,v=rnd.choice([('theme','dark'),('theme','white'),('theme','paper'),('pasukEn','jps'),('pasukEn','metsudah'),('copyFmt','he'),('copyFmt','both')]); pg.evaluate('document.querySelector("#settingsBtn").click()'); pg.wait_for_timeout(200); pg.evaluate('([k,v])=>document.querySelector(`#settingsBody .seg[data-key="${k}"] [data-v="${v}"]`).click()',[k,v]); sets[k]=v; pg.wait_for_timeout(200); pg.evaluate('document.querySelector("#settingsOverlay [data-close]").click()')
            elif op=='hide': wake(pg,True); pg.wait_for_timeout(400); wake(pg,False); pg.wait_for_timeout(900)
            elif op=='line': line(who,not off['iPad' if who=='window' else who])
            elif op=='reload': pg.reload(); pg.wait_for_timeout(2200)
            elif op=='back' and who!='window':       # closed; its store is as it was a while ago (or gone); opened again
                k=snap.get(who); snap[who]=pg.evaluate('()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage[k]]))'); pg.wait_for_timeout(500); pg.goto(U+'favicon.svg'); 
                if who=='iPad': W.goto(U+'favicon.svg')
                if k: pg.evaluate('o=>{localStorage.clear();for(const k in o)localStorage[k]=o[k]}',k)
                pg.goto(U+'#divrei-torah'); pg.wait_for_timeout(2600)
                if who=='iPad': W.goto(U+'#divrei-torah'); W.wait_for_timeout(1500)
            print(i,who,op,off,flush=True)
        except Exception as e: print(i,who,op,'!!',str(e)[:200],flush=True); raise
    line('iPad',False); line('phone',False); W.evaluate('window.__deaf=false')
    for r in range(3):
        for pg in P.values(): pg.bring_to_front(); wake(pg,True); wake(pg,False); pg.wait_for_timeout(2600)
    bad=[]
    for who,pg in P.items():
        d=L(pg,'divrei') or []; txt={x['id']:x['text'] for x in d}; al=' '.join(txt.values())
        for w,id in want.items():
            if (w not in txt.get(id,'')) if id else (w not in al): bad.append((who,w,id))
        f={x['v'] for x in (L(pg,'favourites') or [])}
        for v,on in favs.items():
            if (v in f)!=on: bad.append((who,'fav',v,on))
        s=L(pg,'settings')
        for k,v in sets.items():
            if s.get(k,{'theme':'paper','pasukEn':'metsudah','copyFmt':'both'}[k])!=v: bad.append((who,k,v,s.get(k)))
        if pg.errs: bad.append((who,pg.errs[:3]))
    print('SEED',seed,'words',len(want),'favs',len(favs),'settings',len(sets),'refused',fs.refused,'→','ALL THERE' if not bad else f'BAD {bad[:12]}',flush=True); b.close()
