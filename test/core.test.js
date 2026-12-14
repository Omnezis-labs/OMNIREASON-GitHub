import test from 'node:test'
import assert from 'node:assert/strict'
import {Board,solve,entails,schedule,compile,modes} from '../core.js'
import {apply} from '../index.js'
import {score} from '../bench/score.js'
import {diagnose} from '../diagnosis.js'
import {residual} from '../residual.js'
import {snapshot,restore} from '../checkpoint.js'

test('multi-fault diagnosis selects probe by worst-case gain per cost',()=>{
  const tests=[['one',['a','b'],'fail'],['two',['c','d'],'fail']]
  const r=diagnose({tests,probes:[['slow',['a'],3],['cheap',['b'],1]]})
  assert.equal(r.count,4)
  assert.equal(r.next.label,'cheap')
  assert.equal(r.next.gain,2)
  const unique=diagnose({tests:[...tests,['ok',['a','c'],'pass']]})
  assert.deepEqual(unique.common,['b','d'])
})
test('duplicate coverage is not an independent vote',()=>{
  const tests=[['a',['a','b'],'fail'],['b',['b','a'],'pass']]
  assert.equal(diagnose({tests}).status,'conflict')
  assert.equal(diagnose({tests:[...tests,['c',['a'],'fail']]}).status,'inconsistent')
  assert.throws(()=>diagnose({tests,maxFaults:5}))
  assert.throws(()=>diagnose({tests,probes:[['new',['unknown'],1]]}))
})
test('signed residual detects cancellation and suggests a discriminating intervention',()=>{
  const tests=[['t',['a','b'],0],['u',['a','c'],1],['v',['b','d'],-1]]
  const r=residual({tests})
  assert.equal(r.status,'ambiguous')
  assert.equal(r.next.remaining,1)
  const unique=residual({tests:[...tests,['w',['b'],-1]]})
  assert.deepEqual(unique.examples,[[['a',1],['b',-1]]])
  assert.equal(residual({tests:[['t',['a'],2]]}).status,'inconsistent')
  assert.throws(()=>residual({tests:[['t',['a','a'],2]]}))
})
test('checkpoint preserves graph and spent attempts, rejects tampering',()=>{
  const b=new Board('deep',2)
  b.admit()
  plan(b); mark(b,'root')
  const q={op:'sat',clauses:[[1]]}
  call(b,q)
  const raw=snapshot(b)
  const c=restore(raw)
  assert.ok(c.paused)
  assert.equal(c.requests,1)
  assert.equal(c.used,3)
  assert.equal(c.nodes.get('root').state,'supported')
  c.paused=false
  call(c,q)
  assert.equal(c.stale,1)
  assert.throws(()=>restore('x'+raw.slice(1)))
})
test('automatic evidence is isolated, temporary and opt-in',async()=>{
  const {agent,api,hooks,run}=harness()
  const send=(text,kind='user')=>hooks['session/event'](agent.session,{type:'user/message',data:{content:[{type:'text',text}],source:{kind}}})
  const input='OMNI-TESTS\nT fail Alpha Beta\nS pass Beta\nEND-TESTS'
  send(input)
  assert.equal(api.context.text({agent}),'')
  await run('smart')
  send(input); send('noise','runtime-context')
  assert.match(api.context.text({agent}),/Smallest fault set: Alpha/)
  send('next task')
  assert.doesNotMatch(api.context.text({agent}),/Alpha/)
  send('OMNI-TESTS\nT 1 Alpha Beta\nS 0 Beta\nEND-TESTS')
  assert.match(api.context.text({agent}),/Alpha/)
  assert.equal((await run('check {"op":"residual","tests":[["t",["x"],1]]}')).kind,'success')
  const saved=await run('save')
  assert.equal((await run(saved.text.slice(6))).kind,'error')
  await run('off')
  assert.equal((await run(saved.text.slice(6))).kind,'success')
})

test('paired scorer counts failed attempts and rejects incomplete or duplicate pairs',()=>{
  const record={tokens:100,usd:0.1,ms:10,calls:1,ramMiB:10,accepted:true}
  const rows=['A','E'].flatMap(config=>['x','y'].map(id=>({...record,config,id,verified:config==='E'&&id==='x'})))
  const s=score(rows,'A','E')
  assert.equal(s.results[0].usdPerSuccess,null)
  assert.equal(s.results[1].usdPerSuccess,0.2)
  assert.equal(s.results[1].falseAcceptance,0.5)
  assert.equal(s.gains,1)
  assert.throws(()=>score(rows.slice(1),'A','E'))
  assert.throws(()=>score([...rows,rows[0]],'A','E'))
})

const rows=[['join',['left','right'],2],['left',['root'],2],['root',[],1],['right',[],3]]
const call=(b,data)=>b.run(JSON.stringify(data))
const plan=b=>call(b,{op:'plan',rev:0,rows})
const mark=(b,id,state='supported',ref='test1')=>call(b,{op:'mark',rev:b.rev,id,state,ref})
test('failing check prioritizes its ancestors and focus can be cleared',()=>{
  const b=new Board('smart')
  const graph=[...rows,['side',['right']]]
  assert.throws(()=>call(b,{op:'plan',rev:0,rows:graph,focus:'unknown'}))
  assert.equal(b.nodes.size,0)
  call(b,{op:'plan',rev:0,rows:graph,focus:'side'})
  assert.equal(b.next(),'Check right')
  call(b,{op:'focus',id:null,rev:b.rev})
  assert.equal(b.next(),'Check root')
})
test('unlimited parallel capacity and arbitrary input order',()=>{
  assert.equal(schedule(rows).makespan,5)
  assert.equal(schedule(rows.toReversed()).makespan,5)
  assert.deepEqual(schedule(rows).intervals.at(-1),['join',3,5])
})
test('malformed DAGs rejected atomically',()=>{
  for(const rows of [[],[['x',['x']]], [['x',['z']]], [['x',[]],['x',[]]], [['x',[],0]], [['x',['y']],['y',['x']]], [['a b',[]]],Array(33).fill(['a',[]])]) {
    const b=new Board('smart')
    assert.throws(()=>call(b,{op:'plan',rev:0,rows}))
    assert.equal(b.nodes.size,0)
    assert.equal(b.rev,0)
  }
  assert.throws(()=>compile([['bad',[],NaN]]))
})
test('descendant invalidation preserves other branch',()=>{
  const b=new Board('deep')
  plan(b)
  assert.match(b.next(),/root/)
  for(const id of ['root','left','right','join']) mark(b,id)
  mark(b,'root','failed','regression')
  assert.deepEqual([...b.nodes.values()].map(n=>n.state),['failed','open','supported','open'])
  assert.match(b.next(),/repair root/)
  assert.throws(()=>mark(b,'left'))
})
test('changed evidence with same verdict also reopens descendants',()=>{
  const b=new Board('smart')
  plan(b); mark(b,'root'); mark(b,'left'); mark(b,'root','supported','newTest')
  assert.equal(b.nodes.get('left').state,'open')
  assert.throws(()=>call(b,{op:'mark',id:'root',rev:1,state:'open'}))
  assert.equal(b.rev,4)
})
test('actual SAT witness agrees with independent boolean evaluation for 500 formulas',()=>{
  let seed=123
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)
  for(let i=0;i<500;i++){
    const clauses=Array.from({length:rand()%12},()=>Array.from({length:1+rand()%3},()=> (rand()%10)-5 || 1))
    const ok=a=>clauses.every(c=>c.some(x=>a[Math.abs(x)-1]===(x>0)))
    const result=solve(clauses)
    const expected=Array.from({length:32},(_,n)=>n.toString(2).padStart(5,'0').split('').map(v=>v==='1')).some(ok)
    assert.equal(result.sat,expected)
    if(expected) assert.ok(ok(result.assignment))
  }
})
test('empty clauses and upper boundary',()=>{
  assert.equal(solve([]).sat,true)
  assert.equal(solve([[]]).sat,false)
  assert.equal(solve([[16],[-16]],16).tried,65536)
  for(const c of [[[0]],[['1']],[[1.5]],[[17]],[[null]],Array(65).fill([])]) assert.throws(()=>solve(c))
})
test('entailment distinguishes inconsistent assumptions and counterexamples',()=>{
  assert.equal(entails([[1],[-1,2]],2,8).status,'entailed')
  assert.equal(entails([[1],[-1]],2,8).status,'inconsistent')
  assert.deepEqual(entails([[-1,2]],2,8),{status:'counterexample',assignment:[false,false]})
})
test('all modes count invalid attempts and stop',()=>{
  for(const [mode,count] of Object.entries(modes)){
    const b=new Board(mode)
    for(let i=0;i<count;i++) assert.throws(()=>b.run('{'))
    assert.equal(b.active,false)
    assert.throws(()=>call(b,{op:'read'}))
  }
  assert.throws(()=>new Board('constructor'))
  assert.throws(()=>new Board('fast',-1))
})
test('stagnation ends repeated probes',()=>{
  const b=new Board('smart')
  for(let i=0;i<4;i++) call(b,{op:'sat',clauses:[[1]]})
  assert.equal(b.active,false)
})
function harness(){
  const hooks={},api={}
  apply({commands:{register:c=>api.command=c},tools:{register:(t,o)=>Object.assign(api,{t,o})},
    systemPrompt:{context:c=>api.context=c},on:(name,fn)=>hooks[name]=fn})
  const agent={session:{}}
  const run=rawInput=>api.command.handler({agent,rawInput})
  const status=async()=>JSON.parse((await run('status')).text.slice(11))
  return {api,agent,run,hooks,status}
}
test('OFF, pause and isolation across sessions',async()=>{
  const {api,agent,run}=harness()
  assert.equal(api.context.text({agent}),'')
  assert.equal((await run('smart 0')).kind,'error')
  await run('smart')
  assert.ok(api.o.when({agent}))
  assert.equal(api.o.when({agent:{session:{}}}),false)
  assert.match(api.context.text({agent}),/smart/)
  await run('pause')
  assert.equal(api.o.when({agent}),false)
  await run('resume')
  assert.ok(api.o.when({agent}))
  await run('off')
  assert.equal(api.context.text({agent}),'')
})
test('concurrent admissions cannot overrun cap even on pause',async()=>{
  const {agent,run,hooks,status}=harness()
  await run('deep 2')
  await run('pause')
  const result=await Promise.allSettled(Array.from({length:12},()=>hooks['agent/request']({agent},async()=>true)))
  assert.equal(result.filter(x=>x.status==='fulfilled').length,2)
  assert.equal((await status()).requests,2)
})
test('usage and tool errors never imply evidence',async()=>{
  const {agent,run,hooks,status}=harness()
  await run('deep')
  for(const usage of [{totalTokens:77},undefined]) hooks['session/event'](agent.session,{type:'assistant/message',data:{usage}})
  for(let i=0;i<2;i++) hooks['tools/result']({agent,name:'test'},{isError:true})
  const s=await status()
  assert.deepEqual([s.observedTokens,s.missingUsage,s.toolErrors,s.claims.length],[77,1,2,0])
})
test('cancelled dispatch consumes no check',async()=>{
  const {api,agent,run,status}=harness()
  await run('smart')
  await assert.rejects(api.t.execute({request:'{}'},{agent,signal:AbortSignal.abort()}))
  assert.equal((await status()).used,0)
})
