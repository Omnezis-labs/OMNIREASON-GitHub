"""Independent, hand-written broken implementations. No hidden examples in prompts."""
from coding_cases import cases
from coding_eval import context,verify
import json
# Each witness is an additional public example. Compare isolated repairs against
# the same broader suite, no selected failing hidden input is sent to a provider.
repairs={
'overlap':('let [a,k]=x; const e=[]; for(const [s,t] of a)e.push([s,1],[t,-1]);e.sort((a,b)=>a[0]-b[0]);let n=0,r=[],start;for(let [p,v] of e){n+=v;if(n===k&&v>0)start=p;if(n===k-1&&v<0)r.push([start,p])}return r',
    [[[[1,4],[4,8]],1],[[1,8]]]),
'cache':('const [cap,ops]=x,m=new Map(),out=[];for(const [t,k,v,d] of ops){if(d==null){const p=m.get(k);out.push(p&&p.end>=t?p.v:null)}else{m.set(k,{v,end:t+d});if(m.size>cap)m.delete(m.keys().next().value)}}return out',
    [[1,[[1,'a',5,1],[2,'a']]],[None]]),
'billing':('return String(Math.round(x.reduce((s,n)=>s+Number(n),0)*100))',
    [['0.025'],'2']),
'build':('const done=new Set(), waves=[];while(done.size<x.length){const a=x.filter(([n,deps])=>!done.has(n)&&deps.every(d=>done.has(d))).map(t=>t[0]).sort();if(!a.length)break;waves.push(a);a.forEach(k=>done.add(k))}return [waves,x.filter(t=>!done.has(t[0])).map(t=>t[0])]',
    [[['a',['ext']]],[[['a']],[]]]),
'diff':('const [a,b]=x,out=[];let i=0,j=0;while(i<a.length||j<b.length){if(a[i]===b[j]){out.push(["=",a[i++]]);j++}else if(i<a.length)out.push(["-",a[i++]]);else out.push(["+",b[j++]])}return out',
    [[['b'],['a','b']],[['+','a'],['=','b']]]),
'parser':('let q=false,f="",out=[];for(const c of x){if(c===\'"\')q=!q;else if(c===","&&!q){out.push(f);f=""}else f+=c}return q?null:out.concat(f)',
    ['a\\,b',['a,b']]),
'jobs':('const sorted=x.map(([s,e,p],i)=>({s,e,p,i})).sort((a,b)=>a.e-b.e),dp=[];for(let j of sorted){let pred=dp.filter(d=>d.e<=j.s).pop(),p=j.p+(pred?.p||0);let pick={p,ids:[...(pred?.ids||[]),j.i].sort((a,b)=>a-b)};let prev=dp.at(-1);dp.push({...((prev&&prev.p>=p)?prev:pick),e:j.e})}return dp.at(-1)?.ids||[]',
    [[ [2,3,-4] ],[]]),
'transactions':('let m=new Map(),stack=[],out=[];for(const [op,k,v] of x){if(op==="begin")stack.push(m);if(op==="rollback"&&stack.length)m=stack.pop();if(op==="commit")stack.pop();if(op==="set")m.set(k,v);if(op==="del")m.delete(k);if(op==="read")out.push(m.get(k)??null)}return out',
    [[['set','k',1],['begin'],['set','k',2],['rollback'],['read','k']],[1]]),
'ranking':('const m=new Map();x[0].forEach((n,i)=>m.set(n,Math.max(m.get(n)??-Infinity,x[1][i])));for(let s of [...m.values()].sort((a,b)=>b-a)){let ns=[...m.keys()].filter(k=>m.get(k)===s);if(ns.length>1)return ns.sort()}return []',
    [[['p','p','q'],[9,8,8]],['p','q']]),
'window':('const [s,t]=x;let best="";for(let i=0;i<s.length;i++)for(let j=i+1;j<=s.length;j++){let v=s.slice(i,j);if([...t].every(c=>v.includes(c))&&(!best||v.length<best.length))best=v}return best',
    [['baab','aa'],'aa']),
'routing':('const [edges,s,t]=x,q=[[0,[s]]],seen=new Set();while(q.length){q.sort((a,b)=>a[0]-b[0]);let [d,p]=q.shift(),v=p.at(-1);if(v===t)return p;if(seen.has(v))continue;seen.add(v);for(const [a,b,w] of edges)if(a===v)q.push([d+w,p.concat(b)])}return []',
    [[[['s','z',1],['s','a',1],['z','t',1],['a','t',1]],'s','t'],['s','a','t']]),
'limiter':('let [n,w,events]=x,m=new Map();return events.map(([t,u])=>{let q=(m.get(u)||[]).filter(v=>v>=t-w);m.set(u,q.concat(t));return q.length<n})',
    [[1,3,[[0,'a'],[2,'a'],[3,'a']]],[True,False,True]])
}
def repair_prompt(t,assisted):
    src,witness=repairs[t['id']]
    src='function solve(x){'+src+'}'
    fails=verify(src,[witness])
    assert len(fails)==1,t['id']
    trace=fails[0][1]+' at solution.js:1'
    p=t['spec']+' Fix the existing JavaScript code in solution.js. ES2022, no libraries. Output complete function solve(x) only, no prose.\n'+src+'\nFailing input: '+json.dumps(witness[0])+'\n'+trace
    if assisted:p+='\nReview guidance: '+context(t['spec'],trace)['hint']
    return p
if __name__=='__main__':
    for t in cases():print(t['id'],len(repair_prompt(t,True)))
