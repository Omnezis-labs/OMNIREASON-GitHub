// Bounded multiple-fault diagnosis under the OR coverage model.
// Correlated copies of the same coverage pattern contribute only one vote.
function requireValid(value,reason) { if(!value) throw Error(reason) }
const id=x=>typeof x==='string' && /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x)
export function diagnose({tests,probes=[],maxFaults=3}) {
  requireValid(Array.isArray(tests)&&tests.length>0&&tests.length<=64,'need 1..64 tests')
  requireValid(Array.isArray(probes)&&probes.length<=32,'at most 32 probes')
  requireValid(Number.isInteger(maxFaults)&&maxFaults>=1&&maxFaults<=4,'maxFaults 1..4')
  const labels=new Set(),names=[],observations=new Map()
  function parse(row,probe) {
    requireValid(Array.isArray(row)&&row.length===3,'expected [label,coverage,outcome or cost]')
    const [label,coverage,value]=row
    requireValid(id(label)&&!labels.has(label),'bad or duplicate label')
    labels.add(label)
    requireValid(Array.isArray(coverage)&&coverage.length>0&&coverage.length<=24&&coverage.every(id),'invalid coverage')
    let mask=0
    for(const x of coverage) {
      if(!names.includes(x)) {
        requireValid(!probe && names.length<24,'unobserved component or more than 24 components')
        names.push(x)
      }
      mask|=1<<names.indexOf(x)
    }
    if(probe) {
      requireValid(Number.isInteger(value)&&value>=1&&value<=100000,'invalid probe cost')
      return {mask,label,cost:value}
    }
    requireValid(value==='fail'||value==='pass','expected pass or fail')
    if(!observations.has(mask)) observations.set(mask,{pass:[],fail:[]})
    observations.get(mask)[value].push(label)
  }
  tests.forEach(r=>parse(r,false))
  const options=probes.map(r=>parse(r,true))
  const conflicts=[],observed=[]
  for(const [mask,{pass,fail}] of observations) {
    if(pass.length&&fail.length) conflicts.push([...pass,...fail])
    else observed.push({mask,failing:!!fail.length,label:fail[0]??pass[0]})
  }
  if(!observed.length) return {status:'conflict',conflicts,count:0,next:null}
  const decode=mask=>names.filter((_,i)=>mask&(1<<i)).sort()
  const wrong=(mask,t)=>Boolean(mask&t.mask)!==t.failing
  let losses=Infinity,size=Infinity,best=[],visited=0
  function visit(mask,start,k) {
    visited++
    let loss=0
    for(const t of observed) if(wrong(mask,t)) loss++
    if(loss<losses || (loss===losses&&k<size)) {
      losses=loss
      size=k
      best=[]
    }
    if(loss===losses&&size===k) best.push(mask)
    if(k===maxFaults || (losses===0&&k>=size)) return
    for(let i=start;i<names.length;i++) visit(mask|(1<<i),i+1,k+1)
  }
  visit(0,0,0)
  let next=null
  for(const p of options) {
    let fail=0
    for(const mask of best) if(mask&p.mask) fail++
    const pass=best.length-fail
    const gain=Math.min(pass,fail)
    if(gain && (!next||gain*next.cost>next.gain*p.cost))
      next={label:p.label,cost:p.cost,pass,fail,gain}
  }
  return {status:conflicts.length||losses?'inconsistent':best.length===1?'unique':'ambiguous',
    count:best.length,losses,size,conflicts,visited,
    common:decode(best.reduce((a,b)=>a&b)),
    alternatives:best.slice(0,6).map(mask=>({faults:decode(mask),
      unexplained:observed.filter(t=>wrong(mask,t)).map(t=>t.label)})),next}
}
