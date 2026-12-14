"""New combinations after freezing factor.js. Same bounded optimization domain."""
from hard_eval import *
from hard_cases import hits
from project_eval import parameters
transfer=[
('dispatch','graph','Minimize total weight plus 9 per BCB minus 2 per AA. Require at least one A. Forbid BB. Break ties by most edges.',
 lambda s:'A' in s and 'BB' not in s,lambda s:9*hits(s,'BCB')-2*hits(s,'AA'),False,-1),
('encoding','slots','Maximize sum of weights minus 4 per ABC plus 7 per CCC. Forbid AB immediately followed by A (substring ABA). Require the count of Cs to be divisible by 3.',
 lambda s:'ABA' not in s and s.count('C')%3==0,lambda s:-4*hits(s,'ABC')+7*hits(s,'CCC'),True,0),
('endpoints','graph','Minimize total weight plus 2 per adjacent label change minus 7 per BAC. Require a nonempty path whose first and last labels differ. Break ties by fewest edges.',
 lambda s:bool(s) and s[0]!=s[-1],lambda s:2*sum(a!=b for a,b in zip(s,s[1:]))-7*hits(s,'BAC'),False,1),
('islands','slots','Minimize sum of weights plus 3 per CBA minus 8 per BBB. Each B must have a preceding letter and that preceding letter must not be C. Require at least one B.',
 lambda s:'B' in s and not s.startswith('B') and 'CB' not in s,lambda s:3*hits(s,'CBA')-8*hits(s,'BBB'),False,0),
('audit','graph','Maximize total weight plus 6 per ACA minus 3 per AB. Require exactly one B and forbid AAA. Break ties by most edges.',
 lambda s:s.count('B')==1 and 'AAA' not in s,lambda s:6*hits(s,'ACA')-3*hits(s,'AB'),True,-1),
('markers','slots','Maximize sum of weights minus 5 per CAA plus 4 per ACAC. Forbid BB and require at least one of AC or CA (or both).',
 lambda s:'BB' not in s and ('AC' in s or 'CA' in s),lambda s:-5*hits(s,'CAA')+4*hits(s,'ACAC'),True,0)]
def factor(t,source=None):
    data=parameters(t)
    if source is not None:data.update(op='weave',source=source)
    else:data.update(op='split')
    out=node("""import {Board} from './core.js';import {readFileSync} from 'node:fs';
    try{console.log(JSON.stringify(new Board('smart').run(readFileSync(0,'utf8'))))}
    catch(e){console.log(JSON.stringify({error:e.message}))}""",data)
    return out
def freeze():
    return {t[0]:dict(checks=digest(generate(t)),guided=digest(prompt(t,'guided')),factor=digest(factor(t)['prompt'])) for t in tasks+transfer}
if __name__=='__main__':
    data=json.loads((root/'docs/factor.json').read_text())
    assert freeze()==json.loads((root/'docs/factor-manifest.json').read_text())
    for arm,group in [('factor',tasks),('factor',transfer),('guided',transfer)]:
        passed=0
        for t in group:
            r=next(r for r in data if r['id']==t[0] and r['arm']==arm)
            if arm=='factor':
                src=factor(t,r['rules']).get('code','')
                assert digest(src)==r['codeHash'] and verify(src,generate(t))==r['failures']
            passed+=int(not r['failures'])
        print(arm,passed,'/',len(group))
