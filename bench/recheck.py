"""Optional local replay of supplied JS fixtures. Does not issue API requests."""
from coding_eval import verify,cases
from repair_cases import repairs
import json,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'docs'
def read(file):return json.loads((root/(file+'.json')).read_text())
answers=read('candidates')
records=read('selection')
sets=[cases(seed) for seed in [995347,3060149,9631041]]
def key(pair):return json.dumps(pair[0],sort_keys=True)
for phase in ('coding','repairs'):
    logs=read(phase)
    for task,dev,end in zip(*sets):
        name=task['id']
        r=next(r for r in records if r['id']==name and r['phase']==phase)
        public=task['public']+([repairs[name][1]] if phase=='repairs' else [])
        prior=set(map(key,task['hidden']+public))
        extra={key(p):p for p in dev['hidden'] if key(p) not in prior}
        final={key(p):p for p in end['hidden'] if key(p) not in prior and key(p) not in extra}
        for arm in ('base','omni'):
            src=answers[phase][name+'-'+arm]
            log=next(x for x in logs if x['id']==name and x['arm']==arm)
            if src is None:
                assert (phase,name,arm)==('repairs','limiter','omni')
                assert set(r[arm])=={'0'} and r['final'][arm]==r['finalChecks']
                continue
            assert hashlib.sha256(src.encode()).hexdigest()==log['attempts'][0]['sha256']
            assert len(verify(src,task['hidden']))==log['failed']
            assert len(verify(src,public))==log['publicFailed']
            tests=public+list(extra.values())
            failed=dict(verify(src,tests))
            assert r[arm]==''.join('0' if i in failed else '1' for i in range(len(tests)))
            assert len(verify(src,public+list(final.values())))==r['final'][arm]
    print(phase,'verified')
