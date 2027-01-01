# the same pages from two versions of the site: which of them look different (on 1 Jan 2027 a new box's class was also one of the daf's own, and covered its first lines; no other test saw it)
#   python3 tests/looks.py <address of the one before> <address of this one> [names of pages, as in H]      — pictures in /tmp/looks_<page>_<width>_<0 or 1>.png
#   the one before: git archive <commit> | tar x -C /tmp/old && (cd /tmp/old && python3 -m http.server 8791)
import sys,time,json,re
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
A,B=sys.argv[1],sys.argv[2]; now=1798700000000
H=[('home','#'),('tanach','#tanach'),('chapter','#genesis-49'),('scroll','#genesis-1-1'),('isaiah','#isaiah-40'),('gemara','#gemara'),('daf','#gemara-berakhot-2a'),('daf2','#gemara-shabbat-88a'),('mishnah','#mishnah'),('mish','#mishnah-avot-4-1'),('tosefta','#tosefta-berakhot-4-1'),('yer','#yerushalmi-berakhot-1-1'),('divrei','#divrei-torah'),('dvar','#dvar-n1'),('edit','#dvar-edit-n1'),('sheets','#sheets'),('sheet','#sheet-s1'),('fav','#favourites'),('dict','#dictionary'),('account','#account'),('offline','#offline'),('recover','#recover'),('pages','#exodus-1-5')]
HTML='<h2>A heading</h2><p>"בן פרת יוסף" (בראשית מט:כב) and Shabbos 88a.</p><ol><li>First</li><li>Second</li></ol><table><tbody><tr><td>1</td><td>שבת</td></tr></tbody></table><p>A last paragraph of some words, which goes on for more than a line on a phone.</p>'
SEED={'rec-seen2':1,'divrei':[{'id':'n1','title':'A dvar Torah','html':HTML,'text':re.sub('<[^>]+>',' ',HTML),'t':now,'u':now,'src':[],'fv':99,'on':{'ps':['vayechi'],'th':['a1','a2']}}],'themes':[{'id':'a1','name':'Brachos','k':'topic','u':now},{'id':'a2','name':'Kal vachomer','k':'method','u':now}],'sheets':[{'id':'s1','title':'A sheet','t':now,'u':now,'items':[{'id':'i1','kind':'p','s':'genesis','c':49,'v':22},{'id':'i2','kind':'n','html':'<p>A note</p>'}]}],'favourites':[{'b':'genesis','c':49,'v':22,'t':now}],'bookmarks':[{'b':'genesis','c':49,'v':4,'t':now}]}
with sync_playwright() as p:
    b=p.chromium.launch(); only=sys.argv[3:] 
    for w,h in ((1180,820),(390,844)):
        for n,u in H:
            if only and n not in only: continue
            im=[]
            for k,U in enumerate((A,B)):
                c=b.new_context(service_workers='block',viewport={'width':w,'height':h},has_touch=True,is_mobile=w<500); pg=c.new_page(); pg.goto(U+'favicon.svg'); s=dict(SEED); s.update({'settings':{'view':'pages'}} if n=='pages' else {}); pg.evaluate('o=>{for(const k in o)localStorage.setItem("tanach:"+k,JSON.stringify(o[k]))}',s)
                pg.goto(U+u); pg.wait_for_timeout(2600); f=f'/tmp/looks_{n}_{w}_{k}.png'; pg.screenshot(path=f); im.append(Image.open(f).convert('RGB')); c.close()
            d=ImageChops.difference(*im).convert('L').point(lambda x:255 if x>40 else 0); bb=d.getbbox(); cnt=d.histogram()[255]; print(w,n,'same' if cnt<40 else f'DIFFERENT {cnt} {bb}',flush=True)
    b.close()
