// Aggregate pre-verified, paired, one-attempt records. Never contacts a provider.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export function score(rows,left,right) {
  assert.ok(Array.isArray(rows) && rows.length && left && right && left!==right)
  const groups=[left,right].map(config=>{
    const tasks=new Map()
    for(const r of rows.filter(r=>r.config===config)){
      assert.ok(typeof r.id==='string' && r.id && !tasks.has(r.id))
      for(const field of ['verified','accepted']) assert.equal(typeof r[field],'boolean')
      for(const field of ['tokens','usd','ms','calls','ramMiB']) assert.ok(Number.isFinite(r[field]) && r[field]>=0)
      assert.ok(Number.isSafeInteger(r.tokens) && Number.isSafeInteger(r.calls))
      tasks.set(r.id,r)
    }
    return tasks
  })
  const [a,b]=groups
  assert.ok(a.size && a.size===b.size && [...a.keys()].every(id=>b.has(id)),'unpaired tasks')
  const delta=[...a].map(([id,r])=>Number(b.get(id).verified)-Number(r.verified))
  let seed=7
  const samples=Array.from({length:2000},()=>{
    let sum=0
    for(let i=0;i<delta.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      sum+=delta[Math.floor(seed/4294967296*delta.length)]
    }
    return sum/delta.length
  }).sort((x,y)=>x-y)
  const results=groups.map((g,i)=>{
    const records=[...g.values()], n=g.size
    const sum=k=>records.reduce((s,r)=>s+Number(r[k]),0)
    const latency=records.map(r=>r.ms).sort((a,b)=>a-b)
    const wins=sum('verified')
    return {config:[left,right][i],n,pass1:wins/n,usd:sum('usd'),tokens:sum('tokens'),
      usdPerSuccess:wins?sum('usd')/wins:null,successPer1k:sum('tokens')?1000*wins/sum('tokens'):null,
      calls:sum('calls'),p50ms:latency[Math.ceil(n*.5)-1],p95ms:latency[Math.ceil(n*.95)-1],
      peakMiB:Math.max(...records.map(r=>r.ramMiB)),
      falseAcceptance:sum('accepted')?records.filter(r=>r.accepted&&!r.verified).length/sum('accepted'):null}
  })
  return {results,gains:delta.filter(x=>x===1).length,regressions:delta.filter(x=>x===-1).length,
    pairedDelta:delta.reduce((x,y)=>x+y,0)/a.size,bootstrap95:[samples[49],samples[1949]]}
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/bench/score.js')){
  const [file,left,right]=process.argv.slice(2)
  console.log(JSON.stringify(score(JSON.parse(readFileSync(file,'utf8')),left,right),null,2))
}
