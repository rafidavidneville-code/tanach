# the iPad's store cut off from the page in the middle (SLEEP), and the page ended as the iPad ends it (kill)
import time
SLEEP='''()=>{window.__asleep=true;const SM=new Map();for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);SM.set(k,localStorage.getItem(k))}
 Storage.prototype.setItem=function(k,v){SM.set(String(k),String(v))};Storage.prototype.getItem=function(k){return SM.has(String(k))?SM.get(String(k)):null};Storage.prototype.removeItem=function(k){SM.delete(String(k))};
 const no=()=>({set onsuccess(f){},set onerror(f){},set oncomplete(f){},set onabort(f){}});IDBFactory.prototype.open=no;IDBDatabase.prototype.transaction=()=>Object.assign(no(),{objectStore:()=>({put:no,get:no,delete:no,getAllKeys:no,getAll:no,count:no,openCursor:no})});
 window.fetch=()=>new Promise(()=>{})}'''
def kill(pg):
    import os,signal
    for x in pg.context.browser.new_browser_cdp_session().send('SystemInfo.getProcessInfo')['processInfo']:
        if x['type']=='renderer':
            try: os.kill(x['id'],signal.SIGKILL)
            except Exception: pass
    time.sleep(.8)
