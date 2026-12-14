import test from 'node:test'
import assert from 'node:assert/strict'
import {apply} from '../index.js'
import {synthesize} from '../synthesis.js'
import {coefficients,split,weave} from '../factor.js'
import {prepare,addWitness,assembleReply,artifact} from '../studio.js'
import {Board} from '../core.js'
import {readFileSync} from 'node:fs'

// Only literal, locally authored test programs are run here. Never execute
// provider-generated code or benchmark data in the Node host.
const sample='function step(r,c,p,hit){return !hit("BB")} function finish(r,p){return true}'
const trusted=code=>Function('"use strict";'+code+';return solve;')()
test('exact count and lexicographic block unranking above 2^53',()=>{
  const solve=trusted(synthesize({kind:'slots',sense:'min'}).code)
  const layers=Array.from({length:60},()=>[['A',0],['A',0]])
  assert.deepEqual(solve([layers,String(2n**60n)]),[0,String(2n**60n),Array(60).fill(1)])
  assert.equal(solve([layers,String(2n**60n+1n)])[2],null)
  assert.deepEqual(solve([[],'1']),[0,'1',[]])
})
test('overlapping multi-pattern costs and negative sign are independent of min/max',()=>{
  const terms=coefficients('Minimize total minus 7 per ABA plus 4 per BAB.')
  assert.deepEqual(terms,[['ABA',-7],['BAB',4]])
  const solve=trusted(weave({kind:'slots',sense:'min',terms,requirements:'No BB',source:sample}).code)
  assert.equal(solve([Array.from('ABABA',c=>[[c,1]]),'1'])[0],-5)
  assert.equal(solve([[[['B',1]],[['B',1]]],'1']),null)
})
test('exact budget, intermediate goal and secondary order',()=>{
  const spec={kind:'graph',sense:'max',requirements:'plus 2 per AA',source:sample}
  const x=[2,[[0,1,'A',2,2],[0,1,'A',1,0],[1,1,'A',1,0]],0,1,2,'1']
  assert.deepEqual(trusted(weave({...spec,tie:'min'}).code)(x),[2,'1',[0]])
  assert.deepEqual(trusted(weave({...spec,tie:'max'}).code)(x),[2,'1',[1,2]])
  assert.deepEqual(trusted(weave(spec).code)(x),[2,'2',[0]])
})
test('register contract refuses out-of-scope variables and unrecognized operators',()=>{
  const spec={kind:'slots',sense:'min'}
  for(const accept of ['r1','foo','weight',['hit','ABA'],['eval','r0',1]]) assert.throws(()=>synthesize({...spec,accept}))
  assert.throws(()=>split({...spec,requirements:'plus 2 per invalid label'}))
  assert.throws(()=>weave({...spec,terms:[['x',1]],source:sample,requirements:'rules'}))
})
test('commands prepare a reviewable source artifact, with local witnesses',()=>{
  const job=prepare('synth slots max any Maximize total weight minus 1 per AB. Forbid BB.')
  addWitness(job,'AB',-1)
  addWitness(job,'BB',null)
  assembleReply(job,[{type:'text',text:sample}])
  const results=Function(artifact(job)+';return checkExamples()')()
  assert.ok(results.every(x=>x.ok))
  assert.throws(()=>assembleReply(job,'not code'))
  assert.throws(()=>artifact(job))
})
test('session integration consumes only visible text, enforces scope and clears on cancel',async()=>{
  let cmd,provider
  const hooks={},agent={session:{}}
  apply({commands:{register:c=>cmd=c},tools:{register(){}},systemPrompt:{context:c=>provider=c},on:(k,f)=>hooks[k]=f})
  const run=rawInput=>cmd.handler({agent,rawInput})
  await run('smart')
  await run('synth graph min any Minimize total weight plus 1 per AC.')
  assert.match(provider.text({agent}),/validity checker/)
  const send=content=>hooks['session/event'](agent.session,{type:'assistant/message',data:{message:{content}}})
  send([{type:'other',text:'not visible'}])
  assert.equal((await run('code')).kind,'error')
  send([{type:'text',text:sample}])
  assert.match((await run('code')).text,/function solve/)
  assert.equal((await cmd.handler({agent:{session:{}},rawInput:'code'})).kind,'error')
  await run('cancel-synth')
  assert.equal((await run('code')).kind,'error')
})
test('compiler returns source without executing it',()=>{
  const b=new Board('smart')
  const result=b.run(JSON.stringify({op:'link',source:'function rules(){throw Error("never execute")}' }))
  assert.match(result.code,/never execute/)
})
test('six benchmark arms and all failures remain in the distribution',()=>{
  const get=file=>JSON.parse(readFileSync(new URL('../docs/'+file+'.json',import.meta.url)))
  const data=['hard','kernel','project','factor'].flatMap(get)
  assert.equal(data.length,96)
  assert.equal(new Set(data.map(r=>r.id+'-'+r.arm)).size,96)
  assert.equal(data.filter(r=>r.arm==='factor'&&r.failures.length===0).length,9)
})
