"""Audit published paired trials without network access (Python 3.10+ and Node)."""
from flash_cases import cases
from pathlib import Path
from statistics import median
from math import comb
import json

root=Path(__file__).resolve().parents[1]
tasks=cases()
rows=json.loads((root/'docs/flash.json').read_text())
assert len({(r['arm'],r['id']) for r in rows})==len(rows)
groups={}
for r in rows:
    assert r['model']=='deepseek-flash' and 0<=r['hit']<=r['input']<=4096
    assert 0<=r['output']<=(4096 if r['arm'].endswith('4k') else 2048)
    assert type(r['verified']) is bool
    groups.setdefault(r['arm'],{})[r['id']]=r

def describe(group):
    vals=list(group.values())
    cost=sum((r['input']-r['hit'])*2+r['hit']*.04+r['output']*8 for r in vals)/1e6
    return dict(n=len(vals),success=sum(r['verified'] for r in vals),
        length=sum(r['finish']=='length' for r in vals),
        input=sum(r['input'] for r in vals),output=sum(r['output'] for r in vals),
        medianMs=median(r['ms'] for r in vals),peakCNY=round(cost,6))

for arm,group in groups.items():
    assert set(group)=={t['id'] for t in tasks}
    print(arm,describe(group))
    for prefix in ['coverage','signed']:
        print(' ',prefix,describe({k:v for k,v in group.items() if k.startswith(prefix)}))
for arm in groups:
    if arm=='omni': continue
    wins=sum(r['verified'] and not groups[arm][k]['verified'] for k,r in groups['omni'].items())
    losses=sum(not r['verified'] and groups[arm][k]['verified'] for k,r in groups['omni'].items())
    n=wins+losses
    p=min(1.,2*sum(comb(n,k) for k in range(min(wins,losses)+1))/2**n)
    print('omni vs',arm,'wins',wins,'losses',losses,'exact paired p',round(p,6))
