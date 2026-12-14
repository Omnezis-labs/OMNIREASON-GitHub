// Source-to-source assembly. The host NEVER evaluates the supplied function.
// The solver and the contract are returned as source for separate review.
export const kernelGuide=[
  'Instead of writing solve, output ONLY a JavaScript function named rules() returning this object for a prebuilt optimizer:',
  "{kind:'graph' or 'slots',sense:'min' or 'max',tie:'min' or 'max' for secondary number of steps (omit tie unless specified),init:[],patterns:[],step(r,c,w,last,hit){...},accept(r,last){...}}.",
  'r is your small state array, initially init. c=current one-letter label, w=current weight, last=previous label or empty string initially. hit("ABC") is true iff the current append ends in ABC. List ALL hit strings in patterns. Overlaps work automatically.',
  'step returns null if forbidden, else [newStateArray, scoreContributionForThisStepIncludingWeight]. accept returns final boolean. State entries may be small strings, integers, booleans. Keep only necessary counters or flags. No mutation outside step. No other functions required.',
  'The optimizer handles exact time, adjacency, score addition, tie breaking, counting and kth reconstruction. Return function rules(){return {...}}; no prose.'
].join(' ')

// Detached dynamic-programming kernel. The callbacks only execute in the
// generated artifact. Their source is untrusted even if the contract looks valid.
function engine(x,rule) {
  function ensure(ok){if(!ok) throw Error('Invalid transition contract or input')}
  const {kind,sense,tie,init,patterns=[],step,accept}=rule
  ensure(['graph','slots'].includes(kind)&&['min','max'].includes(sense))
  ensure(tie==null||['min','max'].includes(tie))
  const slots=kind==='slots'
  const [n,edges,start,goal,budget,rank]=slots?
    [x[0].length+1,[],0,x[0].length,x[0].length,x[1]]:x
  ensure(Number.isInteger(n)&&n>=1&&n<=100000&&Number.isInteger(budget)&&budget>=0&&budget<=256)
  const adj=Array.from({length:n},()=>[])
  if(slots) x[0].forEach((row,u)=>row.forEach(([c,w],i)=>adj[u].push([i,u+1,c,1,w])))
  else edges.forEach(([u,v,c,d,w],i)=>{
    ensure(Number.isSafeInteger(d)&&d>0)
    adj[u].push([i,v,c,d,w])
  })
  const needed=new Set(patterns),prefixes=new Set([''])
  ensure(needed.size<=32)
  for(const s of needed){
    ensure(typeof s==='string'&&/^[A-Z]{1,24}$/.test(s))
    for(let i=1;i<s.length;i++) prefixes.add(s.slice(0,i))
  }
  const tails=Array.from(prefixes).sort((a,b)=>b.length-a.length)
  const transition=new Map()
  function advance(h,c){
    const key=h+'|'+c
    if(transition.has(key)) return transition.get(key)
    const word=h+c
    const next=tails.find(s=>word.endsWith(s))
    const hit=pattern=>{ensure(needed.has(pattern));return word.endsWith(pattern)}
    const result=[next,hit]
    transition.set(key,result)
    return result
  }
  const memo=new Map()
  function compare(a,b){
    if(a.score!==b.score) return sense==='max'?a.score-b.score:b.score-a.score
    return tie==null?0:tie==='max'?a.steps-b.steps:b.steps-a.steps
  }
  function visit(u,time,h,last,r) {
    ensure(Array.isArray(r)&&r.length<=16)
    for(const z of r) ensure(Number.isSafeInteger(z)||typeof z==='boolean'||(typeof z==='string'&&z.length<=64))
    const key=JSON.stringify([u,time,h,last,r])
    if(memo.has(key)) return memo.get(key)
    ensure(memo.size<150000)
    memo.set(key,null)
    let best=null
    if(time===budget){
      if(u===goal&&accept(r.slice(),last)) best={score:0,steps:0,count:1n}
    } else for(const [i,v,c,d,w] of adj[u]){
      if(time+d>budget) continue
      ensure(typeof c==='string'&&/^[A-Z]$/.test(c))
      const [next,hit]=advance(h,c)
      const action=step(r.slice(),c,w,last,hit)
      if(action===null) continue
      ensure(Array.isArray(action)&&action.length===2&&Number.isSafeInteger(action[1]))
      const child=visit(v,time+d,next,c,action[0])
      if(!child) continue
      const score=action[1]+child.score
      ensure(Number.isSafeInteger(score))
      const candidate={score,steps:1+child.steps,count:child.count,choices:[[i,child]]}
      const cmp=best?compare(candidate,best):1
      if(cmp>0) best=candidate
      else if(cmp===0){best.count+=child.count;best.choices.push([i,child])}
    }
    memo.set(key,best)
    return best
  }
  let node=visit(start,0,'','',init)
  if(!node) return null
  let k=BigInt(rank)
  const answer=[node.score,String(node.count),null],path=[]
  if(k<1n||k>node.count) return answer
  while(node.choices){
    for(const [i,child] of node.choices){
      if(k>child.count) k-=child.count
      else {node=child;path.push(i);break}
    }
  }
  answer[2]=path
  return answer
}

export function link(source) {
  if(typeof source!=='string'||source.length>6000||!/^function\s+rules\s*\(\s*\)\s*\{/.test(source.trim()))
    throw Error('Expected function rules() { ... }')
  return {code:'function solve(x) {\n'+source.trim()+'\nreturn ('+engine.toString()+')(x,rules());\n}',
    review:'Untrusted generated source. Review and test in isolation before use.'}
}
