// Deterministic paired simulations. One hidden broken root; one query checks one root.
// No model outputs, no remote access, no fitted coefficients.
import {Board} from '../core.js'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
let seed=20261214
const rand=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n)
const cases=[]
for(const distribution of ['shared','uniform','leaf','shuffled-cost']){
  for(let i=0;i<250;i++){
    const roots=Array.from({length:5},(_,k)=>['r'+k,[],distribution==='shuffled-cost'?1+rand(5):1])
    const hub=rand(5)
    const leaves=Array.from({length:10},(_,k)=>['t'+k,['r'+(k<7?hub:rand(5))]])
    const target=distribution==='uniform'?rand(5):distribution==='leaf'?(hub+1+rand(4))%5:hub
    cases.push({distribution,rows:[...roots,...leaves],fault:'r'+target})
  }
}
function replay({rows,fault,focus},policy){
  const b=new Board('deep')
  const send=data=>b.run(JSON.stringify(data))
  send({op:'plan',rev:0,rows,focus:policy==='focused'?focus:undefined})
  let spent=0
  for(let i=0;i<5;i++){
    const open=rows.slice(0,5).filter(([id])=>b.nodes.get(id).state==='open')
    const id=policy==='fixed'?open[0][0]:policy==='cheap'?open.sort((a,b)=>a[2]-b[2])[0][0]:b.next().split(' ').at(-1)
    const cost=b.nodes.get(id).cost
    if(spent+cost>3) break
    spent+=cost
    send({op:'mark',id,state:id===fault?'failed':'supported',ref:'oracle',rev:b.rev})
    if(id===fault) return {found:1,spent}
  }
  return {found:0,spent}
}
const start=performance.now()
const results=[]
for(const dist of new Set(cases.map(x=>x.distribution))){
  const tasks=cases.filter(x=>x.distribution===dist)
  for(const policy of ['fixed','cheap','frontier']){
    const records=tasks.map(t=>replay(t,policy))
    assert.ok(records.every(x=>x.spent<=3))
    results.push({dist,policy,tasks:tasks.length,found:records.reduce((a,x)=>a+x.found,0),work:records.reduce((a,x)=>a+x.spent,0)})
  }
}
// Same graph within each pair. The observation identifies two possible roots.
// In the adversarial group it names two entirely unrelated roots.
for(const accurate of [true,false]){
  const tasks=cases.filter(x=>x.distribution==='leaf').map(({rows,fault})=>{
    const k=Number(fault.slice(1))
    const deps=[accurate?fault:'r'+((k+2)%5),'r'+((k+1)%5)]
    return {rows:[...rows,['alert',deps]],fault,focus:'alert'}
  })
  for(const policy of ['frontier','focused']){
    const records=tasks.map(t=>replay(t,policy))
    results.push({dist:accurate?'relevant-alert':'misleading-alert',policy,tasks:tasks.length,
      found:records.reduce((a,x)=>a+x.found,0),work:records.reduce((a,x)=>a+x.spent,0)})
  }
}
console.log(JSON.stringify({kind:'synthetic root localization only',seed:20261214,results,
  elapsedMs:Math.round(performance.now()-start),peakRSSKiB:process.resourceUsage().maxRSS,node:process.version},null,2))
