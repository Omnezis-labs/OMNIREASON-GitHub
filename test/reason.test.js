import test from 'node:test'
import assert from 'node:assert/strict'
import {apply} from '../index.js'
import {compileTask,contest,race,localize,guidance,learn,memorySpec} from '../reason.js'
import {readTap,track,reportHint} from '../reports.js'

test('compiler extracts constraints without injecting raw tasks',()=>{
  const p=compileTask('Исправь ошибку в cache.js. Сохрани значение TTL. Только JSON.')
  assert.equal(p.family,'state')
  assert.deepEqual(p.targets,['cache.js'])
  assert.equal(p.constraints.length,2)
  assert.equal(guidance(p,'smart'),'')
  assert.ok(!guidance(p,'deep').includes('Сохрани'))
  assert.equal(compileTask('Hello'),undefined)
  assert.equal(compileTask('Implement lexicographically stable sorting').family,'data')
})
test('competing hypotheses, unknown predictions, contradictory evidence',()=>{
  const q={candidates:['A','B','C'],probes:[['slow',8,'101'],['fast',1,'01?']]}
  assert.equal(contest(q).next.id,'fast')
  assert.deepEqual(contest({...q,observed:{fast:1}}).remaining,['B','C'])
  assert.equal(contest({...q,observed:{slow:0,fast:0}}).status,'contradiction')
  assert.throws(()=>contest({...q,observed:{fake:0}}))
  assert.equal(contest({...q,probes:[['t',1,'???']]}).status,'underdetermined')
})
test('race blocks regressions and missing checks even when total rises',()=>{
  const data={tests:['a','b','c','d'],baseline:'1000',variants:[['big', '0111',1],['unknown','111?',2],['stable','1100',3]]}
  const out=race(data)
  assert.equal(out.selected,'stable')
  assert.equal(out.complete,false)
  assert.deepEqual(out.scores[0].lost,['a'])
  assert.throws(()=>race({...data,tests:['a','a']}))
})
test('memory has a prior, deduplication and a bounded history',()=>{
  let records=[]
  for(let i=0;i<3;i++){
    const p=compileTask('Implement cache '+i,records)
    records=learn(records,p,false)
    records=learn(records,p,false)
  }
  assert.equal(records.length,3)
  assert.equal(compileTask('Implement cache new',records).strategy,1)
  for(let i=0;i<110;i++) records=learn(records,compileTask('Implement parser '+i),true)
  assert.equal(records.length,80)
  assert.ok(!JSON.stringify(records).includes('Implement'))
  assert.equal(memorySpec.global.schema.safeParse([['untrusted',0,'x',1]]).success,false)
})
test('trace selects a relevant source frame, bounds repeats and isolates projects',()=>{
  const p=compileTask('Fix code in main.py')
  const s='Traceback (most recent call last)\nFile "test.py", line 7\nFile "main.py", line 42\nValueError: x'
  assert.deepEqual(localize(s,p).frame,{file:'main.py',line:42})
  assert.ok(localize(s,p).repeated)
  assert.equal(p.strategy,1)
  for(let i=0;i<9;i++) localize(s,p)
  assert.equal(p.failures.length,6)
  assert.equal(compileTask('Fix code in second.py').failures.length,0)
})
const tap=(a,b)=>'TAP version 13\n'+a+'ok 1 - A\n'+b+'ok 2 - B\n1..2\n'
test('flat TAP barrier rejects truncated, nested and skipped tests',()=>{
  assert.equal(readTap(tap('','').replace('1..2','1..3')),undefined)
  assert.equal(readTap(tap('','').replace(' - B',' - A')),undefined)
  assert.equal(readTap(tap('','').replace(' - A',' - A # SKIP')),undefined)
  assert.equal(readTap(tap('','')+'  ok 1 - nested'),undefined)
  const b={}
  track(b,readTap(tap('','not ')))
  assert.equal(track(b,readTap(tap('not ',''))).state,'regression')
  assert.match(reportHint(b),/Regression/)
  assert.equal(track(b,readTap(tap('',''))).state,'gain')
  assert.equal(track(b,readTap(tap('','').replace(' - A',' - C'))).state,'different suite')
})
test('memory across agents, failed report veto, reset and dispose',async()=>{
  let data=[],closed=false
  const domain={global:{get:()=>data,set:async v=>{data=v}},close:()=>{closed=true}}
  const hooks={}
  let command
  apply({commands:{register:v=>command=v},on:(name,fn)=>hooks[name]=fn,
    get:()=>({open:async()=>domain}),systemPrompt:{context(){}},tools:{register(){}}})
  const agent={session:{}}, other={session:{}}
  const run=(rawInput,a=agent)=>command.handler({agent:a,rawInput})
  await run('smart')
  await run('compile implement a queue')
  hooks['tools/result']({agent,name:'run'},{isError:true,content:[{type:'text',text:tap('not ','')}]})
  assert.equal((await run('learn pass')).kind,'error')
  await run('learn fail')
  assert.equal(JSON.parse((await run('memory',other)).text).count,1)
  assert.equal((await run('plan',other)).text,'null')
  await run('forget')
  assert.equal(data.length,0)
  await hooks.dispose()
  assert.ok(closed)
})
