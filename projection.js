import {link} from './kernel.js'

// Project a normalized problem onto one local transition. No examples, solutions,
// or benchmark IDs are used. The output is untrusted JavaScript source.
export function project({kind,sense,tie,requirements}) {
  if(!['slots','graph'].includes(kind)||!['min','max'].includes(sense)||
     !(tie===undefined||['min','max'].includes(tie))) throw Error('Specify kind, sense and optional tie')
  if(typeof requirements!=='string'||!requirements.trim()||requirements.length>1800) throw Error('Supply only local requirements')
  const patterns=[...new Set(requirements.match(/\b[A-Z]{2,16}\b/g)??[])]
  return {kind,sense,...tie?{tie}:{},patterns,prompt:[
    'Implement ONLY the local rules below, not the optimization. A solver already handles all paths, weights, ranking and ties.',
    'Each step appends one uppercase letter from A,B,C. Return exactly two JavaScript functions:',
    'function step(r,c,p,hit){ /* mutate r for this letter; return a numeric bonus (0 by default), or null to forbid the step */ }',
    'function finish(r,p){ /* return true iff the completed word is legal */ }',
    'r is a mutable array of 8 zeros initially. Use entries as small integer flags/counters. Changes persist. c=current letter. p=previous letter (empty string initially), in finish p=last letter.',
    'hit("XYZ") in step tests whether the word now ends in that literal substring, including overlaps. Use hit for substrings. Base weight is already included: return ONLY the signed bonus. Ignore objective direction and edge-count tie breaks.',
    'No prose. Requirements: '+requirements
  ].join('\n')}
}

export function assemble(options) {
  const {kind,sense,tie,patterns}=project(options)
  const {source}=options
  if(typeof source!=='string'||source.length>4800||!/^\s*function\s+step\s*\(/.test(source)||
    !/function\s+finish\s*\(/.test(source)) throw Error('Expected step and finish functions')
  const extra=Array.from(source.matchAll(/\bhit\s*\(\s*['"]([A-Z]{1,24})['"]\s*\)/g),m=>m[1])
  const dict=[...new Set([...patterns,...extra])]
  if(dict.length>32) throw Error('Too many patterns')
  const config={kind,sense,tie,patterns:dict,init:Array(8).fill(0)}
  return link('function rules(){\n'+source+'\nreturn {...'+JSON.stringify(config)+
    ',step(r,c,w,p,hit){const z=step(r,c,p,hit);return z===null?null:[r,w+z]},accept:finish};\n}')
}

// Format a tiny path witness as input for the generated solve(x), without running it.
export function witness({kind,word,bonus}) {
  if(!['graph','slots'].includes(kind)||typeof word!=='string'||!/^[A-Z]{0,64}$/.test(word)||
     !(bonus===null||Number.isSafeInteger(bonus))) throw Error('Expected kind, word and integer bonus or null')
  const labels=[...word]
  const x=kind==='slots'?[labels.map(c=>[[c,0]]),'1']:
    [labels.length+1,labels.map((c,i)=>[i,i+1,c,1,0]),0,labels.length,labels.length,'1']
  return {x,expected:bonus===null?null:[bonus,'1',labels.map((_,i)=>kind==='slots'?0:i)]}
}
