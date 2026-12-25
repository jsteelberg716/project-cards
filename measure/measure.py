"""python3 -I measure.py [numbers…]: what each practice run used, turn by turn, from the tokens Claude reports in its own logs."""
import json,glob,os,sys,datetime
H=os.path.expanduser('~'); base=H+'/Library/Application Support/Claude/claude-code-sessions'
PRICE={'opus-5-6':(4,.05),'opus-5-5':(4,.05),'haiku-5':(.1,.1),'sonnet-5-6':(2,.05),'sonnet-5-5':(2,.05),'fable':(8,.025)}
def price(m): return next((v for k,v in PRICE.items() if k in m),(5,.1))
def runs(want):
    o={}
    for f in glob.glob(base+'/*/*/local_*.json'):
        d=json.load(open(f)); t=d.get('title') or ''
        if t.startswith('Practice run ') and t.split()[-1].isdigit(): n=int(t.split()[-1]); o[n]=(d.get('cliSessionId'),d)
    return {k:v for k,v in sorted(o.items()) if not want or k in want}
def read(cli):
    g=glob.glob(f'{H}/.claude/projects/*/{cli}.jsonl')+glob.glob(f'{H}/.claude/projects/*/{cli}/subagents/*.jsonl'); turns=[]; seen={}; first=''
    for f in g:
        for l in open(f,errors='ignore'):
            try: j=json.loads(l)
            except Exception: continue
            t=j.get('type'); 
            if t=='user' and (not j.get('isMeta') or 'cross-session-message' in l[:6000]) and not j.get('isSidechain'):
                c=j['message']['content']; s=c if isinstance(c,str) else ' '.join(b.get('text','') for b in c if b.get('type')=='text'); tool=not isinstance(c,str) and any(b.get('type')=='tool_result' for b in c)
                if s.strip() and not tool and not s.startswith('<local-command') and not s.startswith('<command-name'):
                    if (j.get('origin') or {}).get('kind')=='plugin': turns.append({'who':'light','at':j['timestamp'],'n':0,'read':0,'new':0,'out':0,'cost':0,'big':0,'cr':0,'cw':0,'co':0}); continue
                    first=first or s; turns.append({'who':s.split('>',1)[-1].strip()[:40].replace('\n',' '),'at':j['timestamp'],'n':0,'read':0,'new':0,'out':0,'cost':0,'big':0,'cr':0,'cw':0,'co':0})
            if t=='assistant' and turns:
                m=j['message']; u=m.get('usage') or {}; i=m.get('id'); p,again=price(m.get('model',''))
                w=u.get('cache_creation') or {}; s5=w.get('ephemeral_5m_input_tokens',u.get('cache_creation_input_tokens',0) if not w else 0); s1=w.get('ephemeral_1h_input_tokens',0); a=u.get('input_tokens',0); r=u.get('cache_read_input_tokens',0); o=u.get('output_tokens',0)
                v=dict(n=1,read=r,new=a+s5+s1,out=o,cr=p*again*r/1e6,cw=p*(a+1.25*s5+2*s1)/1e6,co=p*5*o/1e6); T=turns[-1]; old=seen.get(i)
                if old: 
                    for k in v: old[0][k]+=v[k]-old[1][k]
                    seen[i]=(old[0],v)
                else:
                    for k in v: T[k]+=v[k]
                    seen[i]=(T,v)
                T['big']=max(T['big'],r+a+s5+s1)
    for T in turns: T['cost']=T['cr']+T['cw']+T['co']
    return first,turns
if __name__=='__main__':
    for n,(cli,d) in runs([int(x) for x in sys.argv[1:]]).items():
        first,turns=read(cli); arm='with   ' if '(with Projects)' in first else 'without' if '(without Projects)' in first else '?'
        print(f'run {n} {arm} {d.get("effort")} {d.get("model")} total ${sum(t["cost"] for t in turns):.3f}')
        for t in turns: print(f"    {t['at'][11:19]} {t['n']:3d} answers, reads {t['read']/1000:8.1f}k new {t['new']/1000:6.1f}k out {t['out']/1000:5.1f}k longest {t['big']/1000:6.1f}k  ${t['cost']:.3f} = {t['cr']:.3f}+{t['cw']:.3f}+{t['co']:.3f}  {t['who']}")
