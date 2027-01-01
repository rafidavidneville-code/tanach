# lists in a dvar Torah on a phone: the number of each line within the page, at the side the line begins at, and the words beside it ("Numbers seem to muck up formatting on phone": 1 Jan 2027)
#   python3 tests/lists.py [address of the site, http://localhost:8765/ unless given]
import sys,time,re
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'; now=int(time.time()*1000); bad=[]
HTML='<ol><li>First</li><li>טעם ראשון</li><li class="al-l">טעם לשמאל</li><li class="al-c">באמצע</li></ol><ul><li>נקודה<ul><li>בפנים</li><li>Inside</li></ul></li><li>Dot</li></ul><ol dir="rtl"><li dir="rtl">ימין</li><li>English in it</li></ol><ol>'+''.join(f'<li>{"שורה" if i%2 else "Line"} {i}</li>' for i in range(1,13))+'</ol>'
JS='''(q)=>{const B=document.querySelector(q),b=B.getBoundingClientRect();return [...B.querySelectorAll("li")].map(l=>{const t=[...l.childNodes].find(n=>n.nodeType===3&&/\\S/.test(n.data))||l.querySelector("span")||l,r=document.createRange();r.selectNodeContents(t);const x=r.getBoundingClientRect(),e=l.getBoundingClientRect();return{t:l.textContent.slice(0,16),d:getComputedStyle(l).direction,al:/al-/.test(l.className),x:[x.left-b.left,x.right-b.left],e:[e.left-b.left,e.right-b.left],w:b.width}})}'''
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(service_workers='block',viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200])); pg.goto(U+'favicon.svg')
    pg.evaluate('d=>{localStorage.setItem("tanach:divrei",JSON.stringify(d));localStorage.setItem("tanach:rec-seen2","1")}',[{'id':'n1','title':'L','html':HTML,'text':re.sub('<[^>]+>',' ',HTML),'t':now,'u':now,'src':[],'fv':99,'on':{}}])
    for h,q in (('#dvar-n1','.dvar-body'),('#dvar-edit-n1','#dvText')):
        pg.goto(U+h); pg.wait_for_selector(q); pg.wait_for_timeout(1200); L=pg.evaluate(JS,q)
        if len(L)!=22: bad.append(f'{q}: {len(L)} lines')
        for l in L:
            he=not re.search('[A-Za-z]',l['t'].replace('Inside','') if l['t'].startswith('נקודה') else l['t'])
            if (l['d']=='rtl')!=he: bad.append(f'{q} «{l["t"]}» reads {l["d"]}')
            room=l['w']-l['e'][1] if l['d']=='rtl' else l['e'][0]          # (what there is for the number)
            if room<25: bad.append(f'{q} «{l["t"]}»: {room:.0f} of room for its number')
            far=abs(l['e'][1]-l['x'][1]) if l['d']=='rtl' else abs(l['x'][0]-l['e'][0])
            if not l['al'] and far>3: bad.append(f'{q} «{l["t"]}»: its words {far:.0f} away from its number')
            if l['e'][0]<-1 or l['e'][1]>l['w']+1: bad.append(f'{q} «{l["t"]}» goes out of the page')
        if pg.evaluate('document.documentElement.scrollWidth')>390: bad.append(q+': the page goes sideways')
    if 'telephone=no' not in (pg.evaluate('(document.querySelector("meta[name=format-detection]")||{}).content') or ''): bad.append('numbers are made into phone links on an iPhone')
    if errs: bad.append(str(errs[:2]))
    b.close()
print('lists: as it should be' if not bad else 'WRONG\n'+'\n'.join(bad)); sys.exit(1 if bad else 0)
