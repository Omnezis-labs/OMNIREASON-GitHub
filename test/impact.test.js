import {impact} from '../impact.js'
import {Board} from '../core.js'
import {advice} from '../evidence.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('separation detects a blind spot even with full file coverage',()=>{
  const changed=['a','b','c']
  const tests=[['all',1,changed]]
  assert.equal(impact({changed,tests,distinguish:false}).complete,true)
  const r=impact({changed,tests})
  assert.equal(r.complete,false)
  assert.equal(r.tied.length,3)
  assert.deepEqual(impact({changed,tests:[]}).missing,changed)
})
test('coverage and separation optima agree with exhaustive enumeration on 300 inputs',()=>{
  let seed=147
  function rnd(n) { seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/2**32) }
  for(let i=0;i<300;i++){
    const changed=['a','b','c','d','e'].slice(0,1+rnd(5))
    const tests=Array.from({length:1+rnd(8)},(_,j)=>['T'+j,1+rnd(9),changed.filter(()=>rnd(2))])
    const distinguish=i%2===0
    const r=impact({changed,tests,distinguish})
    function signature(rows) {
      const keys=changed.map(x=>rows.map(t=>Number(t[2].includes(x))).join(''))
      const requirements=keys.map(k=>k.includes('1'))
      if(distinguish) keys.forEach((v,j)=>keys.slice(j+1).forEach(w=>requirements.push(v!==w)))
      return requirements.join(',')
    }
    const goal=signature(tests)
    let best=Infinity
    for(let m=0;m<2**tests.length;m++){
      const rows=tests.filter((_,k)=>m&(1<<k))
      if(signature(rows)===goal) best=Math.min(best,rows.reduce((s,t)=>s+t[1],0))
    }
    assert.equal(r.cost,best)
    assert.equal(signature(tests.filter(t=>r.selected.includes(t[0]))),goal)
    assert.equal(r.complete,!goal.includes('false'))
  }
})
test('rejects invalid costs, duplicate tests and oversized instances',()=>{
  for(const cost of [NaN,-1,0,1.5,1000001]) assert.throws(()=>impact({changed:['x'],tests:[['t',cost,['x']]]}))
  assert.throws(()=>impact({changed:['x'],tests:[['t',1,[]],['t',2,[]]]}))
  assert.throws(()=>impact({changed:'abcdef'.split(''),tests:[]}))
  assert.equal(impact({changed:'abcdefghijklmnop'.split(''),tests:[['t',1,['p']]],distinguish:false}).cost,1)
})
test('context compiles impact table and reports missing tests',()=>{
  const b=new Board('smart')
  const s='OMNI-IMPACT src/a.js b.js\na 1 src/a.js\nb 2 b.js\nEND-IMPACT'
  assert.match(advice(b,s),/3\/3/)
  assert.match(advice(b,s.replace('b 2 b.js','b 2 c.js')),/Incomplete/)
  assert.equal(b.used,2)
})
test('published V8 coverage reproduces the selected portfolio',()=>{
  const data=JSON.parse(readFileSync(new URL('../docs/impact.json',import.meta.url)))
  assert.deepEqual(impact(data),data.separate)
  assert.deepEqual(impact({...data,distinguish:false}),data.cover)
})
