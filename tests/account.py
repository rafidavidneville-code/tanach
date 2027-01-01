# a stand-in for the account (Firestore), as the real one answers: FS keeps documents; FS2 also refuses a write made from an older state
# a pretend account: one Firestore for several devices, with its limit of 1 MiB a document and an hour of history
import json,time,re,urllib.parse,calendar
class FS:
    # (reads, writes: as they are counted — every document told of is a read; full: the day's share used up; old: a server that doesn't answer a query by name)
    def __init__(s,limit=1048487): s.d={}; s.p={}; s.pt=0; s.limit=limit; s.log=[]; s.fail=None; s.lag=0; s.reads=0; s.writes=0; s.full=False; s.old=False; s.nopulse=False
    def now(s): return time.time()
    def put(s,k,payload,at=None): s.d.setdefault(k,[]).append((at or s.now(),json.dumps(payload,ensure_ascii=False)))
    def val(s,k): return json.loads(s.d[k][-1][1]) if k in s.d else None
    def iso(s,t): return time.strftime('%Y-%m-%dT%H:%M:%S',time.gmtime(t))+'.%06dZ'%int((t%1)*1e6)
    def route(s,route):
        rq=route.request; u=urllib.parse.urlparse(rq.url); q=urllib.parse.parse_qs(u.query); nm=urllib.parse.unquote(u.path.split('/')[-1])
        try:
            if s.fail and s.fail(rq): return route.fulfill(status=503,json={'error':{'message':'UNAVAILABLE'}})
            if s.full and rq.method!='PATCH': return route.fulfill(status=429,json={'error':{'code':429,'message':'Quota exceeded.','status':'RESOURCE_EXHAUSTED'}})
            if rq.method=='POST' and nm.endswith(':runQuery'):
                if s.old: return route.fulfill(status=400,json={'error':{'code':400,'message':'no','status':'INVALID_ARGUMENT'}})
                f=[x['fieldFilter'] for x in json.loads(rq.post_data)['structuredQuery']['where']['compositeFilter']['filters']]; lo,hi=[x['value']['referenceValue'].split('/')[-1] for x in f]
                L=[k for k in sorted(s.d) if lo<=k<hi]; s.reads+=max(1,len(L)); return route.fulfill(status=200,json=[{'document':{'name':'x/'+k,'updateTime':s.iso(s.d[k][-1][0])},'readTime':s.iso(s.now())} for k in L] or [{'readTime':s.iso(s.now())}])
            if nm=='pulse' and s.nopulse: return route.fulfill(status=403,json={'error':{'code':403,'message':'Missing or insufficient permissions.','status':'PERMISSION_DENIED'}})
            if nm=='pulse':                                                  # (a document of many fields: each written by itself)
                if rq.method=='PATCH':
                    s.writes+=1; s.pt=s.now(); f=json.loads(rq.post_data)['fields']; only=q.get('updateMask.fieldPaths',[]); assert sorted(only)==sorted(f) and all(re.match(r'^[A-Za-z_][A-Za-z0-9_]*$',x) for x in only),only
                    s.p.update({k:v['stringValue'] for k,v in f.items()}); return route.fulfill(status=200,json={'name':'x/pulse','updateTime':s.iso(s.pt)})
                s.reads+=1; return route.fulfill(status=200,json={'name':'x/pulse','updateTime':s.iso(s.pt),'fields':{k:{'stringValue':v} for k,v in s.p.items()}}) if s.p else route.fulfill(status=404,json={'error':{'message':'none'}})
            if rq.method=='PATCH':
                s.writes+=1; j=json.loads(rq.post_data)['fields']['json']['stringValue']; n=len(j.encode()); s.log.append((nm,n))
                if n>s.limit: return route.fulfill(status=400,json={'error':{'code':400,'message':'The value of property "json" is longer than 1048487 bytes.','status':'INVALID_ARGUMENT'}})
                t=s.now(); s.d.setdefault(nm,[]).append((t,j)); return route.fulfill(status=200,json={'name':nm,'updateTime':s.iso(t)})
            if nm=='tanach':
                docs=[{'name':'x/'+k,'updateTime':s.iso(v[-1][0]),'fields':{'json':{'stringValue':v[-1][1]}}} for k,v in sorted(s.d.items())]+([{'name':'x/pulse','updateTime':s.iso(s.pt),'fields':{k:{'stringValue':v} for k,v in s.p.items()}}] if s.p else []); docs.sort(key=lambda d:d['name']); n=int(q.get('pageSize',['20'])[0]); a=int(q.get('pageToken',['0'])[0]); out={'documents':docs[a:a+n]}; s.reads+=max(1,len(docs[a:a+n]))
                if a+n<len(docs): out['nextPageToken']=str(a+n)
                return route.fulfill(status=200,json=out)
            s.reads+=1
            if nm not in s.d: return route.fulfill(status=404,json={'error':{'message':'none'}})
            v=s.d[nm]; rt=q.get('readTime',[None])[0]
            if rt:
                m=re.match(r'(.*?)(?:\.(\d+))?Z$',rt); t=calendar.timegm(time.strptime(m[1],'%Y-%m-%dT%H:%M:%S'))+int(((m[2] or '')+'000000')[:6])/1e6
                if t<s.now()-3600: return route.fulfill(status=400,json={'error':{'message':'read_time too old','status':'FAILED_PRECONDITION'}})
                v=[x for x in v if x[0]<=t+1e-7]
                if not v: return route.fulfill(status=404,json={'error':{'message':'none'}})
            d={'name':'x/'+nm,'updateTime':s.iso(v[-1][0])}
            if 'mask.fieldPaths' not in q: d['fields']={'json':{'stringValue':v[-1][1]}}
            route.fulfill(status=200,json=d)
        except Exception as e:
            try: route.abort()
            except Exception: pass
def dt(id,title,html,u,**k):
    return dict(dict(id=id,title=title,html=html,text=re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',html)).strip(),t=u-9e6,u=u,on={'ps':['vayechi']},src=[],fv=18,hq=1,rabbis=['Me']),**k)
ACCT="localStorage.setItem('tanach:acct',JSON.stringify({email:'x@y.z',uid:'U1',idToken:'t',refreshToken:'r',exp:Date.now()+3e7}))"


import urllib.parse, json, threading
class FS2(FS):
    # as Firestore does it: a write that says what it was put together from is refused when the document has changed since
    def __init__(s,*a,**k): super().__init__(*a,**k); s.refused=0; s.before=None; s.reqs=0
    def route(s,route):
        rq=route.request; s.reqs+=1
        if rq.method=='PATCH':
            u=urllib.parse.urlparse(rq.url); q=urllib.parse.parse_qs(u.query); nm=urllib.parse.unquote(u.path.split('/')[-1])
            if s.before: s.before(nm)
            cur=s.d.get(nm); ut=q.get('currentDocument.updateTime',[None])[0]; ex=q.get('currentDocument.exists',[None])[0]
            if nm=='pulse': cur=[(s.pt,'')] if s.p else None
            if ut is not None and (not cur or s.iso(cur[-1][0])!=ut): s.refused+=1; return route.fulfill(status=400,json={'error':{'code':400,'message':'the stored version does not match the required base version','status':'FAILED_PRECONDITION'}})
            if ex=='false' and cur: s.refused+=1; return route.fulfill(status=409,json={'error':{'code':409,'message':'Document already exists','status':'ALREADY_EXISTS'}})
        return super().route(route)
