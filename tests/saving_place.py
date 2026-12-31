import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
# a long dvar Torah, the place kept when it is opened again by itself, and by a new version
import sys,time,json; A=sys.argv; sys.argv=['x',A[1] if len(A)>1 else 'http://localhost:8765/','none']
exec(open(H + '/saving_asleep.py').read().split("with sync_playwright() as p:")[0])
LONG='<p>'+'</p><p>'.join(f'Paragraph number {i}: '+'some words of a dvar Torah that goes on for a while, and then on again. '*4 for i in range(60))+'</p>'
AT='()=>{const r=getSelection().rangeCount&&getSelection().getRangeAt(0);const b=r&&(r.getClientRects()[0]||r.startContainer.parentElement.getBoundingClientRect());return [r?r.startContainer.textContent.slice(0,22):"",b?Math.round(b.top):null,Math.round(document.querySelector("#app").scrollTop+scrollY)]}'
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in ((1180,820),(390,844)):
        c,pg=new(b,None,w,h); pg.evaluate('h=>{const l=JSON.parse(localStorage["tanach:divrei"]);l[2].html=h;l[2].text=h.replace(/<\\/p><p>/g,"\\n\\n").replace(/<[^>]+>/g,"");localStorage["tanach:divrei"]=JSON.stringify(l)}',LONG); pg.goto(U+'#dvar-edit-x2'); pg.wait_for_selector('#app [contenteditable=true]'); pg.wait_for_timeout(4500)
        pg.evaluate('''()=>{const e=[...document.querySelectorAll("#app [contenteditable=true]")].pop(),k=[...e.children].find(x=>/number 40:/.test(x.textContent));k.scrollIntoView({block:"center"});const r=document.createRange();r.setStart(k.firstChild,24);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);e.focus({preventScroll:true})}'''); pg.keyboard.type('HERE '); pg.wait_for_timeout(600); a=pg.evaluate(AT); pg.evaluate(SLEEP); pg.keyboard.type('AND ASLEEP '); a=pg.evaluate(AT); t0=time.time()
        while time.time()-t0<75 and pg.evaluate('!!window.__asleep'): pg.wait_for_timeout(1000)
        pg.wait_for_timeout(5000); z=pg.evaluate(AT); t=next(x for x in ls(pg,'divrei') if x['id']=='x2'); ok(f'{w} opened again in its place, the words there',a[0]==z[0] and a[1] is not None and z[1] is not None and abs(a[1]-z[1])<30 and 'HERE AND ASLEEP' in t['html'],[a,z,round(time.time()-t0)]); ok(f'{w} no errors',not pg.errs,pg.errs); c.close()
    b.close()
print(sum(R),'of',len(R))
