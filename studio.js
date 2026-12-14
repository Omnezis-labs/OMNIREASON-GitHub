import {split,weave} from './factor.js'
import {witness} from './projection.js'

export function prepare(input) {
  const match=/^synth (graph|slots) (min|max) (min|max|any) ([\s\S]+)$/.exec(input)
  if(!match) throw Error('Use /omni synth graph|slots min|max min|max|any REQUIREMENTS')
  const [,kind,sense,tie,requirements]=match
  const spec={kind,sense,...tie==='any'?{}:{tie},requirements}
  const {prompt,terms}=split(spec)
  return {spec,prompt,terms,stage:'ready',checks:[]}
}

export function assembleReply(job,content) {
  const text=Array.isArray(content)?content.filter(b=>b?.type==='text'&&typeof b.text==='string')
    .map(b=>b.text).join('\n'):typeof content==='string'?content:''
  const source=text.trim().replace(/^```(?:javascript|js)?\s*/i,'').replace(/\s*```$/,'')
  if(!source) return
  job.stage='rejected'
  delete job.code
  if(!/}\s*;?\s*$/.test(source)) throw Error('Incomplete rules. Use /omni build with complete step and finish functions.')
  job.code=weave({...job.spec,source}).code
  job.stage='assembled'
  return job.code
}
export function addWitness(job,word,bonus) {
  if(job.checks.length>=24) throw Error('At most 24 witnesses')
  const pair=witness({kind:job.spec.kind,word,bonus})
  job.checks.push(pair)
  return pair
}
export function artifact(job) {
  if(!job.code) throw Error(job.error||'No source yet. Supply step and finish functions.')
  const checks=job.checks.length?
    '\n\nfunction checkExamples(){\n  const examples='+JSON.stringify(job.checks)+';\n  return examples.map(({x,expected})=>{const actual=solve(x);return {ok:JSON.stringify(actual)===JSON.stringify(expected),actual,expected}});\n}':''
  return '// Untrusted generated source. Review and test in isolation.\n'+job.code+checks
}
