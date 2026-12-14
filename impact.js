// Exact weighted set cover. In distinguish mode each pair is a separate
// requirement: at least one test must exercise exactly one of its members.
const validLabel=x=>typeof x==='string' && /^[A-Za-z0-9_][A-Za-z0-9_.:/-]{0,95}$/.test(x)
function check(ok,message) { if(!ok) throw Error(message) }
export function impact({changed,tests,distinguish=true}) {
  check(typeof distinguish==='boolean','distinguish must be boolean')
  const limit=distinguish?5:16
  check(Array.isArray(changed)&&changed.length>0&&changed.length<=limit&&
    changed.every(validLabel)&&new Set(changed).size===changed.length,'need 1..'+limit+' distinct changes')
  check(Array.isArray(tests)&&tests.length<=64,'at most 64 tests')
  const ids=new Set(),pairs=[]
  if(distinguish) for(let i=0;i<changed.length;i++)
    for(let j=0;j<i;j++) pairs.push([j,i])
  let reachable=0
  const items=tests.map(row=>{
    check(Array.isArray(row)&&row.length===3,'expected [test, cost, coverage]')
    const [id,cost,files]=row
    check(validLabel(id)&&!ids.has(id),'invalid or duplicate test')
    ids.add(id)
    check(Number.isSafeInteger(cost)&&cost>=1&&cost<=1000000,'expected positive integer test cost')
    check(Array.isArray(files)&&files.length<=128&&files.every(validLabel),'invalid coverage')
    const hits=changed.map(x=>files.includes(x))
    const bits=hits.concat(pairs.map(([i,j])=>hits[i]!==hits[j]))
    const mask=bits.reduce((m,hit,i)=>hit?m|(1<<i):m,0)
    reachable|=mask
    return {id,cost,mask}
  })
  const missing=changed.filter((_,i)=>!(reachable&(1<<i)))
  const tied=pairs.filter((_,i)=>!(reachable&(1<<(changed.length+i)))).map(p=>p.map(i=>changed[i]))
  // Masks only grow. Numeric order is a topological traversal, so predecessor
  // links are final before use. Scale by 65 to break cost ties by test count.
  const best=new Float64Array(reachable+1).fill(Infinity)
  const previous=new Int32Array(reachable+1),choice=new Uint8Array(reachable+1)
  best[0]=0
  for(let m=0;m<reachable;m++) {
    if(!Number.isFinite(best[m])) continue
    for(let k=0;k<items.length;k++) {
      const t=items[k],next=m|t.mask,score=best[m]+65*t.cost+1
      if(score>=best[next]) continue
      best[next]=score
      previous[next]=m
      choice[next]=k
    }
  }
  const selected=[]
  for(let m=reachable;m;m=previous[m]) selected.push(items[choice[m]].id)
  return {complete:!missing.length&&!tied.length,distinguish,selected:selected.reverse(),
    cost:Math.floor(best[reachable]/65),fullCost:items.reduce((s,t)=>s+t.cost,0),missing,tied}
}
