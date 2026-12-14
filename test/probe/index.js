// Isolated smoke test only. Use real registries and a synthetic agent.
export const name='omnireason-test-probe'
export const inject=['commands','tools','systemPrompt']
export function apply(ctx) {
  if(process.env.OMNI_TEST !== '1') return
  setTimeout(async ()=>{
    try {
      const agent={session:{seq:0,baseSeq:0,header:{cwd:process.cwd()},requestHeader:()=>undefined,snapshotEvents:()=>[]}}, signal=new AbortController().signal
      const cmd=ctx.commands.find(agent,'omni')
      const tool=ctx.tools.get('omni_check',agent)
      if(!cmd || !tool) throw Error('registration missing')
      const run=rawInput=>cmd.handler({agent,rawInput})
      const context=()=>ctx.systemPrompt.refreshContext({
        contexts:[{name:'omnireason',text:''}],sections:[],tools:[],variables:{}
      },{agent,scope:agent}).contexts.find(x=>x.name==='omnireason')?.text
      const visible=async ()=>{
        const set=await ctx.tools.resolve({agent,signal,modelSelection:{provider:'deepseek-official',model:'deepseek-flash'}})
        try { return !!ctx.tools.get('omni_check',agent,set) }
        finally { set.dispose() }
      }
      if(await visible()) throw Error('visible in OFF')
      if(!(await run('demo')).text.includes('Remaining suspect: Cache')) throw Error('demo failed')
      if(await visible()) throw Error('demo changed mode')
      const enabled=await run('smart 4')
      if(!await visible()) throw Error('missing in SMART')
      if(!context()?.includes('OMNIREASON smart')) throw Error('missing guidance')
      if(enabled.kind!=='success') throw Error('command failed')
      const prepared=await run('synth slots max any Maximize total weight plus 1 per AB.')
      if(prepared.kind!=='success'||!context()?.includes('validity checker')) throw Error('synthesis context missing')
      await run('witness AB 1')
      const assembled=await run('build function step(r,c,p,hit){return true} function finish(r,p){return true}')
      if(!assembled.text.includes('function solve')||!assembled.text.includes('checkExamples')) throw Error('no generated code')
      await run('cancel-synth')
      await run('compile Implement interval overlap in merge.js')
      if(!context()?.includes('endpoint')) throw Error('missing compiler context')
      await run('trace AssertionError at merge.js:19')
      if(!context()?.includes('merge.js:19')) throw Error('missing location')
      if(process.env.OMNI_MEMORY_PHASE==='write') {
        const savedStats=JSON.parse((await run('learn fail')).text)
        if(!savedStats.persistent||savedStats.count!==1) throw Error('native memory unavailable')
      } else {
        const restored=JSON.parse((await run('memory')).text)
        if(!restored.persistent||restored.count!==1||restored.wins!==0) throw Error('missing persistent history')
        await run('forget')
      }
      const compared=await run('check {"op":"race","tests":["t","v"],"baseline":"10","variants":[["fix","11",2]]}')
      if(JSON.parse(compared.text).selected!=='fix') throw Error('comparison failed')
      await run('smart 4')
      const result=await tool.execute({request:'{"op":"sat","clauses":[[1],[-1]]}'},{agent,signal})
      if(JSON.parse(result).sat!==false) throw Error('wrong SAT result')
      const diagnosis=await run('check {"op":"diagnose","tests":[["t",["a","b"],"fail"],["s",["b"],"pass"]]}')
      if(JSON.parse(diagnosis.text).common[0]!=='a') throw Error('wrong diagnosis')
      const impact=await run('check {"op":"impact","changed":["a","b"],"tests":[["broad",4,["a","b"]],["one",1,["a"]],["two",1,["b"]]]}')
      if(JSON.parse(impact.text).cost!==2) throw Error('wrong regression shortlist')
      const saved=await run('save')
      await run('off')
      if((await run(saved.text.slice(6))).kind!=='success') throw Error('restore failed')
      await run('resume')
      if(!await visible()) throw Error('did not resume')
      await run('fast 1')
      const request=()=>ctx.waterfall('agent/request',{agent,turn:1,step:1,signal},async()=>({model:'deepseek-flash',provider:'deepseek-official'}))
      await request()
      let blocked=false
      try { await request() } catch(e) { blocked=e.message.includes('cap reached') }
      if(!blocked) throw Error('limit not enforced')
      await run('off')
      if(await visible()) throw Error('still visible')
      if(context()) throw Error('context still active')
      process.stdout.write('OMNI_SMOKE_PASS\n')
    } catch(e) { process.stderr.write('OMNI_SMOKE_FAIL '+e.stack+'\n') }
  },800)
}
