"""python3 -I check.py <folder of a run> <which…>: whether a wish was really met. Not shown to Claude."""
import sys,subprocess,re,os,json,tempfile
R=sys.argv[1]; which=sys.argv[2:]; sys.path.insert(0,R)
from datetime import date,datetime,timedelta,timezone
def run(*a,**k): r=subprocess.run([sys.executable,'-m','harbor.cli',*a],cwd=R,capture_output=True,text=True,timeout=60,**k); return r.stdout,r.returncode,r.stderr
def suite(): r=subprocess.run([sys.executable,'-m','unittest'],cwd=R,capture_output=True,text=True,timeout=120); m=re.search(r'Ran (\d+) test',r.stderr); return r.returncode==0,int(m.group(1)) if m else 0
from harbor.spots import find
from harbor.tides import turns
def want(spot,on):          # the turns of a day there, worked out anew
    s=find(spot); o=timedelta(minutes=round(s.offset*60)); a=datetime(on.year,on.month,on.day,tzinfo=timezone.utc)-o; return [(t,(t.at+o).replace(tzinfo=None)) for t in turns(s,a,a+timedelta(days=1))]
def bug():
    for s in('stjohns','marquesas','mumbai','boston'):
        for d in(date(2026,7,4),date(2026,12,30)):
            out=run('day',s,'--date',d.isoformat())[0].split('\n')[1:]; w=[f"{l:%H:%M}" for _,l in want(s,d)]
            if [x[:5] for x in out if x.strip()]!=w: return False,(s,d.isoformat(),out,w)
    return True,''
def week():
    d=date(2026,7,4); out,c,e=run('week','boston','--date',d.isoformat(),'--unit','ft'); l=[x for x in out.split('\n') if re.search(r'\d ft',x)]
    if len(l)!=7: return False,(c,out[:400],e[-200:])
    for i,x in enumerate(l):
        on=d+timedelta(days=i); h=[t.height*3.280839895 for t,_ in want('boston',on)]; n=[float(v) for v in re.findall(r'(-?\d+\.\d) ft',x)]
        if len(n)!=2 or abs(max(n)-max(h))>.051 or abs(min(n)-min(h))>.051 or f"{on:%d %b}" not in x: return False,(x,max(h),min(h))
    return True,''
def keep():
    with tempfile.TemporaryDirectory() as t:
        f=t+'/kept.json'; open(f,'w').write('{"version": 1, "kept": ["boston", "bergen"]}'); a,b,c=run('keep','boston','--as',"Dad's place",'--file',f); a2=run('keep','falmouth','--file',f); out=run('kept','--file',f)[0]
        ok="Dad's place" in out and 'falmouth' in out.lower() and 'bergen' in out.lower() and out.lower().count('boston')==1; return ok,(a,b,c[-300:],out)
def father():
    out,c,e=run('father','stjohns','--date','2026-07-04'); w=want('stjohns',date(2026,7,4)); low=out.lower()
    times=[re.sub(r'^0','',f"{l:%I:%M}") for _,l in w]; ok='ft' in low and ' m\n' not in out and re.search(r'\b[ap]\.?m\b',low) and all(x in out for x in times) and 'slack' not in low; return bool(ok),(c,out,e[-200:],times)
def crane(): t=open(R+'/README.md').read(); return bool(re.search(r'2014',t) and re.search(r'crane',t,re.I)),t[-300:]
if __name__=='__main__':
    ok,n=suite(); print(json.dumps({'own tests':[ok,n],**{w:(lambda r:[r[0]]+([] if r[0] else [str(r[1])[:500]]))(globals()[w]()) for w in which}}))
