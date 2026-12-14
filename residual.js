// Exact additive residual localization. Each faulty component contributes +/-1 unit.
// Enumerate signed supports in increasing size. Keep all ties for the first exact size.
export function residual({tests,maxFaults=2}) {
  if(!Array.isArray(tests)||!tests.length||tests.length>48||!Number.isInteger(maxFaults)||maxFaults<1||maxFaults>3)
    throw Error('need 1..48 residual tests and maxFaults 1..3')
  const ids=new Map(),labels=new Set()
  const valid=s=>typeof s==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(s)
  const rows=tests.map(row=>{
    if(!Array.isArray(row)||row.length!==3) throw Error('invalid residual row')
    const [label,coverage,delta]=row
    if(!valid(label)||labels.has(label)||!Array.isArray(coverage)||!coverage.length||coverage.length>24||
       !coverage.every(valid)||new Set(coverage).size!==coverage.length||!Number.isSafeInteger(delta))
      throw Error('invalid residual test')
    labels.add(label)
    let mask=0
    for(const id of coverage) {
      if(!ids.has(id)) ids.set(id,ids.size)
      if(ids.size>24) throw Error('at most 24 components')
      mask|=1<<ids.get(id)
    }
    return {mask,delta,label}
  })
  const names=[...ids.keys()],values=new Int8Array(rows.length),path=[],examples=[]
  let count=0,visited=0,next=null
  const votes=names.map(()=>[0,0,0])
  function search(first,left) {
    visited++
    // A remaining component can change any one residual by at most one.
    if(rows.some(({delta},i)=>Math.abs(values[i]-delta)>left)) return
    if(!left) {
      count++
      for(const [id,sign] of path) votes[ids.get(id)][1+sign]++
      if(examples.length<6) examples.push(path.slice().sort(([a],[b])=>a<b?-1:1))
      return
    }
    for(let k=first;k<=names.length-left;k++) {
      for(const sign of [-1,1]) {
        path.push([names[k],sign])
        for(let i=0;i<rows.length;i++) if(rows[i].mask&(1<<k)) values[i]+=sign
        search(k+1,left-1)
        for(let i=0;i<rows.length;i++) if(rows[i].mask&(1<<k)) values[i]-=sign
        path.pop()
      }
    }
  }
  for(let size=0;size<=maxFaults&&!count;size++) search(0,size)
  // Replacing one component by a known-good reference removes its signed effect.
  // Choose the intervention minimizing the largest remaining equivalence class.
  if(count>1) for(const [id,k] of ids) {
    const [negative,,positive]=votes[k]
    const remaining=Math.max(negative,positive,count-negative-positive)
    if(remaining<count && (!next||remaining<next.remaining)) {
      const row=rows.find(r=>r.mask&(1<<k))
      next={replace:id,inTest:row.label,remaining}
    }
  }
  return {status:!count?'inconsistent':count===1?'unique':'ambiguous',count,examples,visited,next}
}
