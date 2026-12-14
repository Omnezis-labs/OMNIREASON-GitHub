"""Extra behavioral audit for every successful separated contract."""
import quickjs
from itertools import product
from transfer import tasks,transfer,factor,root,json
def audit():
    data=json.loads((root/'docs/factor.json').read_text())
    for t in tasks+transfer:
        rec=next(r for r in data if r['id']==t[0] and r['arm']=='factor')
        if rec['failures']:continue
        src=factor(t,rec['rules'])['code']
        vm=quickjs.Context()
        vm.set_time_limit(.35)
        vm.set_max_stack_size(1024*1024)
        vm.set_memory_limit(32*1024*1024)
        vm.eval('"use strict";\n'+src)
        checked=0
        for n in range(8):
            for letters in product('ABC',repeat=n):
                s=''.join(letters)
                graph=t[1]=='graph'
                x=[n+1,[[i,i+1,c,1,0] for i,c in enumerate(s)],0,n,n,'1'] if graph else [[[[c,0]] for c in s],'1']
                expected=[t[4](s),'1',list(range(n)) if graph else [0]*n] if t[3](s) else None
                actual=json.loads(vm.eval('JSON.stringify(solve('+json.dumps(x)+'))'))
                assert actual==expected,(t[0],s,expected,actual)
                checked+=1
        print(t[0],checked)
if __name__=='__main__':audit()
