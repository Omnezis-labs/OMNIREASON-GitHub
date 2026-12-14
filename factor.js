import {project} from './projection.js'
import {link} from './kernel.js'

// Keep score semantics in a separate channel from legality. Parsing never uses
// the sign of the objective to infer the sign of an individual coefficient.
export function coefficients(text) {
  if(typeof text!=='string'||text.length>1800) throw Error('Expected short scoring clauses')
  const terms=[]
  let sign=1
  const token=/\b(plus|minus|and)\s+(\d{1,6})\s+per\s+(?:occurrence of\s+)?(adjacent label change|change of adjacent label|[A-Z]{1,16})\b/g
  for(const [,op,n,feature] of text.matchAll(token)) {
    if(op!=='and') sign=op==='minus'?-1:1
    else if(!terms.length) throw Error('Ambiguous sign')
    terms.push([/^[A-Z]+$/.test(feature)?feature:'change',sign*Number(n)])
  }
  if(!terms.length||terms.length!==[...text.matchAll(/\bper\b/g)].length) throw Error('Supply explicit terms for unsupported scoring text')
  return terms
}
export function split(spec) {
  const part=project(spec)
  const terms=spec.terms??coefficients(spec.requirements)
  if(!Array.isArray(terms)||terms.length>24||!terms.every(t=>Array.isArray(t)&&t.length===2&&
    typeof t[0]==='string'&&/^(change|[A-Z]{1,16})$/.test(t[0])&&Number.isSafeInteger(t[1])&&Math.abs(t[1])<=1000000))
    throw Error('Expected [pattern or change, signed integer] terms')
  const prompt=[
    'Implement ONLY a streaming validity checker for a word of uppercase letters A,B,C. Scoring, weights, ranking, paths and tie breaks are handled elsewhere. Ignore all scoring terms.',
    'Return exactly two JavaScript functions. function step(r,c,p,hit) mutates the persistent array r (initially 8 zeros). Return false if the new prefix is forbidden, otherwise true. c is the new letter and p is the preceding letter or empty string at the start. Use hit("AB") for a literal substring ending at c; overlaps work automatically.',
    'function finish(r,p) returns true iff the completed word is legal. p is the final letter or empty string. Use integer flags/counters. No prose.',
    spec.requirements
  ].join('\n')
  return {...part,terms,prompt}
}
export function weave(spec) {
  const {kind,sense,tie,patterns,terms}=split(spec)
  const code=spec.source
  if(typeof code!=='string'||code.length>4800||!/^\s*function\s+step\s*\(/.test(code)||!(/function\s+finish\s*\(/.test(code)))
    throw Error('Expected step and finish')
  const words=[...patterns,...terms.map(t=>t[0]).filter(t=>t!=='change'),
    ...Array.from(code.matchAll(/\bhit\s*\(\s*['"]([A-Z]{1,24})['"]\s*\)/g),m=>m[1])]
  const dict=[...new Set(words)]
  if(dict.length>32) throw Error('Too many patterns')
  const config={kind,sense,tie,patterns:dict,init:Array(8).fill(0)}
  const score=terms.map(([word,n])=>' + ('+(word==='change'?'p!==""&&p!==c':'hit('+JSON.stringify(word)+')')+'?'+n+':0)').join('')
  return {...link('function rules(){\n'+code+'\nreturn {...'+JSON.stringify(config)+
    ',step(r,c,w,p,hit){if(!step(r,c,p,hit))return null;return [r,w'+score+']},accept:finish};\n}'),terms}
}
