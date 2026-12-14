import test from 'node:test'
import assert from 'node:assert/strict'
import {apply} from '../index.js'
import {demo,example,exampleRequest} from '../demo.js'
import {diagnose} from '../diagnosis.js'

test('demo uses actual solver decisions for both probe outcomes',()=>{
  const results=example.map(row=>row[2])
  assert.equal(diagnose(exampleRequest(results)).next.label,'Parse')
  results[4]='pass'
  assert.deepEqual(diagnose(exampleRequest(results)).common,['Cache'])
  results[4]='fail'
  assert.deepEqual(diagnose(exampleRequest(results)).common,['Parser'])
  assert.match(demo(),/Remaining suspect: Cache/)
})
test('demo preserves OFF, session counters and mode',async()=>{
  let cmd
  apply({commands:{register:v=>cmd=v},tools:{register(){}},systemPrompt:{context(){}},on(){}})
  const agent={session:{}}
  const run=async rawInput=>(await cmd.handler({agent,rawInput})).text
  for(const mode of ['off','smart 3']){
    const before=await run(mode)
    assert.equal(await run('demo'),demo())
    assert.equal(await run('status'),before)
  }
})
