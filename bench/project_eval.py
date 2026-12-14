from hard_eval import *

def parameters(t):
    statement=spec(t)
    local=statement.split('one function solve(x). ',1)[1]
    sense='min' if 'minimize' in local.lower() else 'max'
    out=dict(kind='slots' if statement.startswith('x=[layers') else 'graph',sense=sense,requirements=local)
    if 'fewest edges' in local.lower():out['tie']='min'
    if 'most edges' in local.lower():out['tie']='max'
    return out
def project(t,source=None):
    data=parameters(t)
    if source is not None:data.update(op='assemble',source=source)
    else:data.update(op='project')
    return node("""import {Board} from './core.js';import {readFileSync} from 'node:fs';
    try{console.log(JSON.stringify(new Board('smart').run(readFileSync(0,'utf8'))))}
    catch(e){console.log(JSON.stringify({error:e.message}))}""",data)
if __name__=='__main__':
    data=json.loads((root/'docs/project.json').read_text())
    assert len(data)==len(tasks)
    for t in tasks:
        r=next(r for r in data if r['id']==t[0])
        assert r['promptHash']==digest(project(t)['prompt'])
        src=project(t,r['rules']).get('code','')
        assert verify(src,generate(t))==r['failures']
    print('project',sum(not r['failures'] for r in data),'of',len(tasks))
