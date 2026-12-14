"""Generate new, independently checked tasks. No provider calls."""
import itertools as it
import json
import random
import subprocess
from pathlib import Path

def cases(seed=714021):
    rng=random.Random(seed)
    tasks=[]
    for kind in ('coverage','signed'):
        signed=kind=='signed'
        size=2 if signed else 3
        names=list('ABCDEFGHIJKLMN')
        possible=[dict(zip(p,s)) for k in range(size+1) for p in it.combinations(names,k)
                  for s in it.product([-1,1] if signed else [1],repeat=k)]
        for idx in range(12):
            while True:
                faults=rng.sample(names,size)
                target=dict(zip(faults,[1,-1] if signed else [1]*size))
                rows=[sorted(rng.sample(names,rng.randint(3,7))) for _ in range(14)]
                if len(set.union(*map(set,rows)))!=len(names):continue
                def outcome(c,row):
                    x=sum(c.get(n,0) for n in row)
                    return str(x) if signed else ('fail' if x else 'pass')
                obs=[outcome(target,row) for row in rows]
                if not signed and obs.count('pass')<2:continue
                if signed and ('1' not in obs or '-1' not in obs):continue
                if sum(all(outcome(c,r)==v for r,v in zip(rows,obs)) for c in possible)==1:break
            table='OMNI-TESTS\n'+'\n'.join('T%d %s %s'%(i,v,' '.join(r)) for i,(r,v) in enumerate(zip(rows,obs)))+'\nEND-TESTS'
            instruction=('Two components each add either +1 or -1 to every test covering them, other components add 0. Each row gives test ID, total delta, then covered components. Find both faulty components and their signs. Return only a JSON object mapping just their letters to signed integers, e.g. {"A":1,"C":-1}.' if signed else
                         'Exactly three components are faulty. A test fails iff it covers at least one faulty component. Each row gives test ID, pass/fail, then covered components. Identify all three faulty components. Return only a JSON array of their letters, e.g. ["A","C","F"].')
            tasks.append(dict(id=kind+str(idx),text=instruction+'\n'+table,answer=target if signed else sorted(target)))
    hints=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('context.js'))],
        input=json.dumps([t['text'] for t in tasks]).encode()))
    for t,h in zip(tasks,hints):
        assert 'Smallest fault set' in h or 'Minimum signed explanation' in h
        t['hint']=h
    return tasks

def grade(t,s):
    try:
        v=json.loads(s.strip().removeprefix('```json').removeprefix('```').removesuffix('```').strip())
        if isinstance(v,list):return sorted(v)==t['answer']
        return isinstance(v,dict) and all(type(x)==int for x in v.values()) and v==t['answer']
    except (ValueError,TypeError):return False
if __name__=='__main__':
    print(json.dumps(cases(),indent=2))
