import {Board,modes} from './core.js'
import {advice} from './evidence.js'
import {snapshot,restore} from './checkpoint.js'
import {compileTask,localize,guidance,learn,memorySpec} from './reason.js'
import {readTap,track,reportHint} from './reports.js'
import {prepare,assembleReply,addWitness,artifact} from './studio.js'
import {demo} from './demo.js'

export const name='omnireason'
export const inject=['commands','tools','systemPrompt']
const usage='/omni demo | fast|smart|deep|max [1..100 request limit] • synth | code | plan | compile TASK | trace LOG | learn pass/fail | memory | forget | review | reset-tests | status | check JSON | save | load CODE | pause | resume | off'
const guide={
  fast:'Use a single decisive check. Skip planning for simple tasks.',
  smart:'Prioritize cheap checks of shared prerequisites. Repair locally.',
  deep:'Compare two distinct hypotheses. Test the assumption that separates them.',
  max:'Seek a counterexample to the leading approach. Cross-check final constraints independently.'
}

export function apply(ctx) {
  let records=[],domain,opening,queue=Promise.resolve()
  async function memory() {
    if(!opening) opening=(async()=>{
      try {
        const facility=ctx.get?.('storageDomain')
        if(!facility) throw Error('missing facility')
        domain=await facility.open(memorySpec)
        records=memorySpec.global.schema.parse(domain.global.get())
      } catch { domain=undefined }
    })()
    await opening
  }
  ctx.on('dispose',async()=>{await opening;await queue;await domain?.close()})
  const boards=new WeakMap()
  const get=agent=>boards.get(agent?.session)
  ctx.commands.register({
    definitionId:'@omnireason/dsh',name:'omni',description:'OMNIREASON • local checks and dependency planning',
    input:{hint:'[demo | smart 12 | fast | deep | max | status | pause | resume | off]'},
    async handler({agent,rawInput}) {
      const input=(rawInput??'').trim()
      if(input.toLowerCase()==='demo') return {kind:'success',text:demo()}
      if(/^(synth|build|witness|code|cancel-synth)(?:\s|$)/.test(input)){
        const b=get(agent)
        if(!b||b.paused) return {kind:'error',text:'Choose a mode or resume first'}
        try {
          if(input==='cancel-synth'){delete b.job;return {kind:'success',text:'Synthesis cleared'}}
          if(input.startsWith('synth ')){
            if(!b.active) throw Error('Local allowance exhausted')
            const job=prepare(input)
            b.job=job
            return {kind:'success',text:'Check signed terms: '+JSON.stringify(job.terms)+
              '. Send "Generate step and finish now" as the next message, then /omni code. Cancel with /omni cancel-synth.'}
          }
          const job=b.job
          if(!job) throw Error('First prepare a contract with /omni synth')
          if(input==='code') return {kind:'success',text:artifact(job)}
          if(input.startsWith('build ')){
            if(!b.active) throw Error('Local allowance exhausted')
            b.used++
            assembleReply(job,input.slice(6))
            return {kind:'success',text:artifact(job)}
          }
          const m=/^witness ([A-Z]+|-) (null|-?\d+)$/.exec(input)
          if(!m) throw Error('Use /omni witness WORD BONUS or null; - means empty')
          const pair=addWitness(job,m[1]==='-'?'':m[1],JSON.parse(m[2]))
          return {kind:'success',text:JSON.stringify(pair)}
        } catch(e){return {kind:'error',text:e.message}}
      }
      if(input==='review'||input==='reset-tests'){
        const b=get(agent)
        if(!b) return {kind:'error',text:usage}
        if(input==='reset-tests') { delete b.reference; delete b.review }
        return {kind:'success',text:JSON.stringify(b.review??null)}
      }
      if(['memory','forget','learn pass','learn fail','plan'].includes(input)) {
        const current=get(agent)
        if(input==='plan') return {kind:'success',text:JSON.stringify(current?.plan??null,null,2)}
        await memory()
        if(input.startsWith('learn')&&!current?.plan) return {kind:'error',text:'No compiled task'}
        const review=current?.review
        if(input==='learn pass'&&review&&(review.state==='different suite'||review.state==='regression'||
          review.remaining>0||review.failed>0)) return {kind:'error',text:'Resolve failing or incompatible test reports first'}
        const plan=current?.plan
        const task=queue.then(async()=>{
          const next=input==='forget'?[]:input==='memory'?records:learn(records,plan,input==='learn pass')
          if(input!=='memory'&&domain) await domain.global.set(next)
          records=next
          return {kind:'success',text:JSON.stringify({persistent:!!domain,count:records.length,
            wins:records.filter(r=>r[3]).length})}
        })
        queue=task.catch(()=>{})
        return task.catch(()=>({kind:'error',text:'Memory update failed'}))
      }
      if(input.startsWith('compile ')||input.startsWith('trace ')){
        const b=get(agent)
        if(!b?.active) return {kind:'error',text:'Choose a mode first'}
        if(input.startsWith('compile ')){
          b.plan=compileTask(input.slice(8),records,true)
          if(b.plan) b.plan.explicit=true
          b.advice=''
        } else if(!localize(input.slice(6),b.plan)) return {kind:'error',text:'No plan or recognizable failure'}
        return {kind:'success',text:JSON.stringify(b.plan??null,null,2)}
      }
      if(input==='save' && get(agent)) return {kind:'success',text:'/omni load '+snapshot(get(agent))}
      if(input.startsWith('load ')) {
        if(get(agent)) return {kind:'error',text:'Turn off the existing board before loading.'}
        try {
          const restored=restore(input.slice(5).trim())
          boards.set(agent.session,restored)
          return {kind:'success',text:'Restored paused. Review /omni status before /omni resume.'}
        } catch { return {kind:'error',text:'Invalid OMNIREASON checkpoint'} }
      }
      if(/^check\s/i.test(input)) {
        const current=get(agent)
        if(!current?.active) return {kind:'error',text:'Choose a mode first. '+usage}
        try {
          const result=current.run(input.slice(6).trim())
          return {kind:'success',text:JSON.stringify(result,null,2)}
        } catch(e) { return {kind:'error',text:e instanceof SyntaxError?'Invalid JSON':e.message} }
      }
      const [cmd,arg,extra]=(rawInput??'').trim().toLowerCase().split(/\s+/)
      let b=get(agent)
      if(Object.hasOwn(modes,cmd) && !extra && (!arg || /^(?:[1-9]\d?|100)$/.test(arg))) {
        await memory()
        b=new Board(cmd,arg?Number(arg):null)
        boards.set(agent.session,b)
      } else if(arg) return {kind:'error',text:usage}
      else if(cmd==='off') {
        boards.delete(agent.session)
        b=null
      } else if(b && ['pause','resume'].includes(cmd)) b.paused=cmd==='pause'
      else if(cmd && cmd!=='status') return {kind:'error',text:usage}
      return {kind:'success',text:b?'OMNIREASON '+JSON.stringify(b.summary(),null,2):'OMNIREASON OFF • '+usage}
    }
  })
  ctx.systemPrompt.context({
    name:'omnireason',order:180,interpolate:false,
    text:({agent})=>{
      const b=get(agent)
      if(!b || b.paused) return ''
      if(b.active&&b.job?.stage==='ready') return b.job.prompt
      if(b.advice) return b.advice
      if(!b.active) return ''
      if(b.plan) return reportHint(b)+guidance(b.plan,b.mode,b.plan.explicit)+(b.nodes.size?' '+b.next():'')
      return 'OMNIREASON '+b.mode+' • '+guide[b.mode]+
        ' Use omni_check when useful. Treat claims as reports, never proof. Check actual artifacts with permitted tools. '+
        'Revision '+b.rev+', local checks left '+(modes[b.mode]-b.used)+'. '+b.next()
    }
  })
  ctx.on('agent/request',async ({agent},next)=>{
    get(agent)?.admit()
    return next()
  })
  ctx.on('session/event',(session,event)=>{
    const b=boards.get(session)
    if(!b) return
    if(!b.paused && event.type==='user/message' && event.data?.source?.kind!=='runtime-context') {
      const content=event.data?.content
      const text=Array.isArray(content)?content.filter(x=>x?.type==='text').map(x=>x.text).join('\n'):content
      b.advice=advice(b,text)
      if(b.active&&!b.advice&&typeof text==='string') {
        const prior=b.plan
        if(!prior||!localize(text,prior)) {
          b.plan=compileTask(text,records)
          if(b.plan) localize(text,b.plan)
        }
      } else b.plan=undefined
    }
    if(event.type!=='assistant/message') return
    if(b.active&&b.job?.stage==='ready'){
      const content=event.data?.message?.content??event.data?.content
      try { if(assembleReply(b.job,content)) b.used++ }
      catch(e){b.job.error=e.message;b.used++}
    }
    const total=event.data?.usage?.totalTokens
    if(Number.isSafeInteger(total) && total>=0) b.tokens+=total
    else b.missing++
  })
  ctx.on('tools/result',(exec,result)=>{
    const b=get(exec.agent)
    if(b?.active && exec.name!=='omni_check') {
      b.errors=result.isError?b.errors+1:0
      if(Array.isArray(result.content)){
        const log=result.content.filter(c=>c?.type==='text').map(c=>c.text).join('\n')
        const report=readTap(log)
        if(report) track(b,report)
        if(result.isError||/\b(?:FAIL|FAILED|not ok|AssertionError)\b/.test(log)) localize(log,b.plan)
        else if(report&&!report.bits.includes('0')&&b.plan) b.plan.failures=[]
      }
    }
  })
  ctx.tools.register({
    name:'omni_check',
    description:'Local JSON op. split: {kind:graph/slots,sense:min/max,requirements,terms:[[pattern,signedWeight]]} produces transition prompt. weave: same plus JS source, returns code for review only. race: tests=["a","b"], baseline="10", variants=[["patch","11",2]] (pass 1/fail 0/unknown ?,cost). Reject lost passes. contest: candidates=["A","B"], probes=[["id",1,"10"]] (cost, predicted pass 1/fail 0/unknown ? per candidate), observed={"id":1}. impact: minimum cost regression tests for changed=["a.js","b.js"], tests=[["unit",3,["a.js"]]]. distinguish=true separates file pairs (up to 5 files, false for up to 16). Never treat incomplete coverage as proof. residual: for cancelling additive +/-1 faults use tests=[["T",["A","B"],-1]] where delta=actual minus expected, maxFaults 1..3. diagnose: infer minimal faults if any covered fault causes failure. tests=[["T",["A","B"],"fail"]] or pass, optional probes=[["P",["A"],1]] (cost), maxFaults=1..4. sat: clauses in CNF, signed 1-based literals. entails: clauses plus literal, returns counterexample or entailment or inconsistent. schedule: earliest intervals with unlimited workers. plan: create graph at rev 0, optional focus=failing check ID. rows=[["build",[],2],["test",["build"],1]] (ID,deps,cost). focus: rev,id or null to clear. mark: rev,id,state=open|supported|failed,ref=short evidence ID. read: board. Use short ASCII IDs. Changing evidence resets descendants.',
    parameters:{type:'object',properties:{request:{type:'string',description:'JSON string e.g. {"op":"sat","clauses":[[1],[-1]]}'}},required:['request'],additionalProperties:false},
    output:{schema:{type:'string'},render:(_,value)=>[{type:'text',text:value}]},
    async execute(args,exec) {
      exec.signal.throwIfAborted()
      const b=get(exec.agent)
      if(!b?.active) throw Error('OMNIREASON inactive')
      try {
        const outcome=b.run(args?.request)
        return JSON.stringify(outcome)
      } catch(error) {
        return JSON.stringify({error:error instanceof SyntaxError?'invalid JSON':error.message,rev:b.rev})
      }
    }
  },{when:({agent})=>get(agent)?.active??false})
}
