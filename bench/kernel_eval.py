from hard_eval import *

guide=node("import {kernelGuide} from './kernel.js';console.log(JSON.stringify(kernelGuide))")
def kernel_prompt(task):
    return spec(task)+'\n'+guide
def build(src):
    return node("""import {Board} from './core.js';import {readFileSync} from 'node:fs';
    try{const source=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(new Board('smart').run(JSON.stringify({op:'link',source}))))}
    catch(e){console.log(JSON.stringify({error:e.message}))}""",src)
if __name__=='__main__':
    data=json.loads((root/'docs/kernel.json').read_text())
    assert len(data)==len(tasks)
    for t in tasks:
        r=next(r for r in data if r['id']==t[0])
        assert r['promptHash']==digest(kernel_prompt(t))
        src=build(r['rules']).get('code','')
        assert verify(src,generate(t))==r['failures']
    print('kernel',sum(not r['failures'] for r in data),'of',len(tasks))
