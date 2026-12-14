"""Evaluate without provider access. Hidden inputs never enter prompt()."""
from hard_cases import tasks,generate,spec
from pathlib import Path
import json,subprocess,hashlib,time,re
from coding_eval import clean
root=Path(__file__).resolve().parents[1]
def node(script,payload=None):
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',script],
        input=json.dumps(payload).encode(),cwd=root,timeout=10))
protocol=node("import {protocol} from './synthesis.js';console.log(JSON.stringify(protocol))")
arms=['plain','guided','compiled','high']
def prompt(t,arm):
    text=spec(t)
    if arm=='compiled':return text+'\nInstead of emitting JS directly, supply a contract to a deterministic JS compiler implementing this task. '+protocol
    if arm=='guided':
        text+='\nUse memoized suffix dynamic programming. Key by current node or layer, elapsed duration and sufficient history including pattern suffixes and constraint registers. Each state returns the best objective tuple and exact BigInt number of optimal continuations. Reconstruct the kth path by scanning optimal outgoing choices in original numeric index order and subtracting block counts. Retain overlapping matches. Handle initial states, endpoint, parallel transitions, negative costs and ties.'
    return text+'\nOutput only complete executable JavaScript, no Markdown or explanation.'
def compile_answer(obj):
    return node("""import {Board} from './core.js';import {readFileSync} from 'node:fs';
    try{const spec=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(new Board('smart').run(JSON.stringify({op:'synthesize',spec}))))}
    catch(e){console.log(JSON.stringify({error:e.message}))}""",obj)
def verify(src,rows):
    import quickjs
    failed=[]
    for i,(x,expected) in enumerate(rows):
        vm=quickjs.Context()
        vm.set_time_limit(.35)
        vm.set_memory_limit(32*1024*1024)
        vm.set_max_stack_size(1024*1024)
        try:
            vm.eval('"use strict";\n'+src)
            actual=json.loads(vm.eval('JSON.stringify(solve('+json.dumps(x)+'))'))
            if json.dumps(actual)!=json.dumps(expected):failed.append([i,'wrong'])
        except Exception as e:
            s=str(e)
            reason=next((k for k in ('interrupted','out of memory','stack overflow','TypeError','RangeError','SyntaxError','ReferenceError') if k in s),'invalid output')
            failed.append([i,reason])
        finally:del vm
    return failed
def digest(x):return hashlib.sha256(json.dumps(x,sort_keys=True).encode()).hexdigest()
def manifest():
    return {t[0]:dict(checks=digest(generate(t)),prompts={a:digest(prompt(t,a)) for a in arms}) for t in tasks}
if __name__=='__main__':
    data=json.loads((root/'docs/hard.json').read_text())
    assert manifest()==json.loads((root/'docs/hard-manifest.json').read_text())
    for arm in arms:
        results=[r for r in data if r['arm']==arm]
        assert len(results)==len(tasks) and {r['id'] for r in results}=={t[0] for t in tasks}
        print(arm,'solved',sum(not r['failures'] for r in results),'failed cases',sum(len(r['failures']) for r in results),
              'tokens',sum(r['input']+r['output'] for r in results),
              'max CNY',sum(r['input']*2+r['output']*8 for r in results)/1e6)
        for r in results:
            if arm!='compiled':continue
            t=next(t for t in tasks if t[0]==r['id'])
            built=compile_answer(r['contract'])
            assert digest(built.get('code',''))==r['codeHash']
            assert verify(built.get('code',''),generate(t))==r['failures']

