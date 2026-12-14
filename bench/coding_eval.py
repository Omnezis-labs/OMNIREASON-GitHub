"""Local verification only. No HTTP client or credentials. Requires quickjs-ng 0.18.0.2."""
from pathlib import Path
import re, json, subprocess, hashlib

from coding_cases import cases

def context(spec,trace=''):
    return json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('coding_context.js'))],
        input=json.dumps(dict(text=spec,trace=trace)).encode(),timeout=8))

def clean(text):
    return re.sub(r'^\s*```(?:javascript|js)?\s*|\s*```\s*$','',text).strip()
def verify(code,examples):
    import quickjs
    failures=[]
    for i,(arg,expected) in enumerate(examples):
        vm=quickjs.Context()
        vm.set_time_limit(.12)
        vm.set_memory_limit(12*1024*1024)
        vm.set_max_stack_size(512*1024)
        try:
            vm.eval('"use strict";\n'+code)
            out=vm.eval('JSON.stringify(solve('+json.dumps(arg)+'))')
            actual=json.loads(out)
            if actual!=expected or json.dumps(actual,sort_keys=True)!=json.dumps(expected,sort_keys=True):
                failures.append((i,'AssertionError: got '+json.dumps(actual)[:140]+' expected '+json.dumps(expected)[:140]))
        except Exception as e:
            msg=str(e)[:250]
            kind=next((x for x in ('ReferenceError','TypeError','RangeError','SyntaxError') if x in msg),'AssertionError')
            frame=re.search(r'<input>:(\d+)',msg)
            failures.append((i,kind+': execution failed'+(' at solution.js:'+str(max(1,int(frame[1])-1)) if frame else '')))
        finally: del vm
    return failures

def prompt(t,assisted,previous='',trace=''):
    p=t['spec']+' Write a standalone JavaScript function solve(x) for solution.js. ES2022, no libraries. Output code only. Examples (input, expected): '+json.dumps(t['public'],separators=(',',':'))
    if trace:p+='\nPrevious attempt:\n'+previous+'\nPublic check: '+trace+'\nRepair the function. Output complete code only.'
    if assisted:
        hint=context(t['spec'],trace)['hint']
        if hint:p+='\nReview guidance: '+hint
    return p

if __name__=='__main__':
    data=json.loads((Path(__file__).resolve().parents[1]/'docs/coding.json').read_text())
    tasks={t['id']:t for t in cases()}
    for arm in ['base','omni']:
        rows=[r for r in data if r['arm']==arm]
        assert len(rows)==len(tasks) and {r['id'] for r in rows}==set(tasks)
        for r in rows:
            t=tasks[r['id']]
            assert r['hidden']==len(t['hidden'])
            assert r['ok']==(r['failed']==0 and r['publicFailed']==0)
        print(arm,'solved',sum(r['ok'] for r in rows),'hidden failures',sum(r['failed'] for r in rows),
              'tokens',sum(r['input']+r['output'] for r in rows),'calls',sum(r['calls'] for r in rows))

