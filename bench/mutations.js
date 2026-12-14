// Executable mutation experiment: four arithmetic stages, two modes per stage.
// Coverage is recorded during execution. Fault identities never enter diagnose().
import {diagnose} from '../diagnosis.js'
import {residual} from '../residual.js'
import {strict as assert} from 'node:assert'
const names=['a','b','c','d','e','f','g','h']
function execute(route,faults,cancel,replaced=new Set()) {
  let total=0
  const path=[]
  for(let stage=0;stage<4;stage++) {
    const branch=(route>>stage)&1
    const index=stage*2+branch
    if(!replaced.has(names[index])) path.push(names[index])
    const expected=branch?2*stage+3:stage+1
    total+=expected+(faults.includes(index)&&!replaced.has(names[index])?(cancel&&index===faults[1]?-1:1):0)
  }
  return {total,path}
}
const report=[]
for(const cancel of [false,true]) {
  const stats={cancel,cases:0,correctUnique:0,wrongUnique:0,ambiguous:0,inconsistent:0,interventions:0,after:0}
  for(let i=0;i<8;i++) for(let j=i+1;j<8;j++){
    const observed=[]
    const tests=Array.from({length:16},(_,route)=>{
      const actual=execute(route,[i,j],cancel)
      const reference=execute(route,[],false)
      observed.push(['T'+route,actual.path,actual.total-reference.total])
      return ['T'+route,actual.path,actual.total===reference.total?'pass':'fail']
    })
    const result=diagnose({tests,maxFaults:2})
    const signed=residual({tests:observed})
    if(signed.status==='unique') {
      assert.deepEqual(signed.examples[0],[[names[i],1],[names[j],cancel?-1:1]])
      stats.signedUnique=(stats.signedUnique??0)+1
    } else stats.signedAmbiguous=(stats.signedAmbiguous??0)+1
    let active=signed
    for(let step=0;step<4 && active.next;step++) {
      const {inTest,replace,remaining}=active.next
      const original=observed.find(t=>t[0]===inTest)
      const route=Number(inTest.slice(1))
      assert.ok(original[1].includes(replace))
      const value=execute(route,[i,j],cancel,new Set([replace]))
      observed.push(['P'+step,value.path,value.total-execute(route,[],false).total])
      active=residual({tests:observed})
      assert.ok(active.count<=remaining)
      stats.interventions++
    }
    if(active.status==='unique'){
      assert.deepEqual(active.examples[0],[[names[i],1],[names[j],cancel?-1:1]])
      stats.after++
    }
    stats.cases++
    if(result.status==='unique') {
      if(result.common.join('')===names[i]+names[j]) stats.correctUnique++
      else stats.wrongUnique++
    } else stats[result.status]++
  }
  report.push(stats)
}
assert.equal(report[0].correctUnique,24)
assert.equal(report[0].ambiguous,4)
assert.ok(report.every(s=>s.after===28))
console.log(JSON.stringify(report,null,2))
