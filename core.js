import {impact} from './impact.js'
import {synthesize,protocol} from './synthesis.js'
import {link,kernelGuide} from './kernel.js'
import {project,assemble,witness} from './projection.js'
import {split,weave} from './factor.js'
import {contest,race} from './reason.js'
import {diagnose} from './diagnosis.js'
import {residual} from './residual.js'
export const modes = Object.freeze({fast:3, smart:8, deep:16, max:32})
function check(ok, msg) { if (!ok) throw Error(msg) }
const valid = x => typeof x==='string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(x)
const list = (a,n) => Array.isArray(a) && a.length<=n

// An UNSAT answer requires exhausting the entire bounded domain.
export function solve(clauses, bits=12) {
  check(Number.isInteger(bits) && bits>=1 && bits<=16,'invalid bound')
  check(list(clauses,64) && clauses.every(c=>list(c,12) &&
    c.every(x=>Number.isInteger(x) && x!==0 && Math.abs(x)<=bits)), 'invalid CNF or variable out of range')
  const n=Math.max(0,...clauses.flat().map(Math.abs))
  const masks=clauses.map(c=>c.reduce(([p,m],x)=>
    x>0 ? [p | (1 << (x-1)),m] : [p,m | (1 << (-x-1))], [0,0]))
  for(let k=0;k<2**n;k++) {
    if(masks.every(([p,m])=>(k&p) || (~k&m))) {
      return {sat:true,assignment:Array.from({length:n},(_,i)=>Boolean(k & (1<<i))),tried:k+1}
    }
  }
  return {sat:false,tried:2**n}
}

// Build a fresh graph before committing a plan. Topological order need not match input.
export function compile(rows) {
  check(list(rows,32) && rows.length,'need 1..32 nodes')
  const nodes=new Map(), visiting=new Set(), ordered=new Map()
  for(const row of rows) {
    check(list(row,3) && row.length>=2,'expected [id, dependencies, cost?]')
    const [id,deps,cost=1]=row
    check(valid(id) && !nodes.has(id) && list(deps,32) &&
      deps.every(valid) && new Set(deps).size===deps.length,'invalid id or duplicate')
    check(Number.isInteger(cost) && cost>0 && cost<=1000000,'invalid duration')
    nodes.set(id,{id,deps:[...deps],cost,state:'open',below:new Set()})
  }
  function visit(id) {
    if(ordered.has(id)) return
    const node=nodes.get(id)
    check(node && !visiting.has(id),'cycle or missing prerequisite')
    visiting.add(id)
    node.deps.forEach(visit)
    visiting.delete(id)
    node.start=Math.max(0,...node.deps.map(d=>nodes.get(d).end))
    node.end=node.start+node.cost
    ordered.set(id,node)
  }
  nodes.forEach(n=>visit(n.id))
  for(const node of [...ordered.values()].reverse()) {
    for(const d of node.deps) {
      const parent=ordered.get(d)
      parent.below.add(node.id)
      node.below.forEach(x=>parent.below.add(x))
    }
  }
  return ordered
}
export function schedule(rows) {
  const values=[...compile(rows).values()]
  return {makespan:Math.max(...values.map(n=>n.end)),intervals:values.map(n=>[n.id,n.start,n.end])}
}

// Test entailment separately from premise consistency to avoid vacuous proofs.
export function entails(clauses, literal, bits) {
  check(list(clauses,63),'at most 63 premises')
  check(Number.isInteger(literal) && literal!==0 && Math.abs(literal)<=bits,'invalid literal')
  if(!solve(clauses,bits).sat) return {status:'inconsistent'}
  const witness=solve([...clauses,[-literal]],bits)
  return witness.sat ? {status:'counterexample',assignment:witness.assignment} : {status:'entailed'}
}

export class Board {
  constructor(mode,limit=null) {
    check(Object.hasOwn(modes,mode),'unknown mode')
    check(limit===null || (Number.isInteger(limit)&&limit>=1&&limit<=100),'bad request limit')
    Object.assign(this,{mode,limit,requests:0,tokens:0,missing:0,used:0,rev:0,
      paused:false,nodes:new Map(),stale:0,errors:0,seen:new Set()})
  }
  get active() { return !this.paused && this.used<modes[this.mode] && this.stale<3 }
  admit() {
    check(this.limit===null || this.requests<this.limit,'OMNIREASON request cap reached. Use /omni off or start a new budget.')
    this.requests++
  }
  next() {
    const ready=[...this.nodes.values()].filter(n=>n.state!=='supported' &&
      n.deps.every(d=>this.nodes.get(d).state==='supported'))
    // A concrete failing check outranks unrelated high fan-out prerequisites.
    const relevant=n=>Number(n.id===this.focus || n.below.has(this.focus))
    const score=n=>((n.state==='failed'?3:1)+n.below.size)/n.cost
    ready.sort((a,b)=>relevant(b)-relevant(a) || score(b)-score(a))
    const n=ready[0]
    if(!n) return this.nodes.size?'Cross-check integration independently.':'Map acceptance criteria to prerequisite IDs.'
    const action=this.errors>=2 || this.stale>=2 ? 'Change representation and seek a counterexample for' :
      n.state==='failed'?'Isolate and repair':'Check'
    return action+' '+n.id
  }
  summary() {
    return {mode:this.mode,paused:this.paused,requests:this.requests,limit:this.limit,
      observedTokens:this.tokens,missingUsage:this.missing,used:this.used,cap:modes[this.mode],
      rev:this.rev,focus:this.focus??null,stale:this.stale,toolErrors:this.errors,
      next:this.active?this.next():'Local assistance stopped. Review unresolved items.',
      claims:[...this.nodes.values()].map(n=>[n.id,n.state,n.deps,n.ref??null])}
  }
  run(raw) {
    check(this.active,'board paused or exhausted')
    this.used++ // Invalid and repeated calls consume the same allowance.
    check(typeof raw==='string' && raw.length<=8192,'expected JSON string up to 8192 characters')
    const data=JSON.parse(raw)
    check(data && typeof data==='object' && !Array.isArray(data),'expected object')
    const {op,rows,rev,id,state,ref,clauses}=data
    if(op==='protocol') return {protocol}
    if(op==='split') return split(data)
    if(op==='weave') return weave(data)
    if(op==='project') return project(data)
    if(op==='assemble') return assemble(data)
    if(op==='witness') return witness(data)
    if(op==='kernel') return {protocol:kernelGuide}
    if(op==='link') return link(data.source)
    if(op==='synthesize') return synthesize(data.spec)
    if(op==='contest'||op==='race') {
      const r=op==='contest'?contest(data):race(data)
      const key=JSON.stringify(op==='contest'?[op,data.candidates,data.probes,data.observed??{}]:[op,data.tests,data.baseline,data.variants])
      this.stale=(this.seen.has(key)||this.wasSeen?.(key))?this.stale+1:0
      this.seen.add(key)
      return r
    }
    if(['sat','schedule','entails','diagnose','residual','impact'].includes(op)) {
      const bits=({fast:8,smart:12,deep:14,max:16})[this.mode]
      const result=op==='impact'?impact(data):op==='residual'?residual(data):op==='diagnose'?diagnose(data):op==='schedule'?schedule(rows):op==='sat'?solve(clauses,bits):entails(clauses,data.literal,bits)
      const key=JSON.stringify([op,op==='impact'?[data.changed,data.tests,data.distinguish]:['diagnose','residual'].includes(op)?[data.tests,data.probes,data.maxFaults]:op==='schedule'?rows:clauses,op==='entails'?data.literal:null])
      this.stale=(this.seen.has(key)||this.wasSeen?.(key))?this.stale+1:0
      this.seen.add(key)
      return result
    }
    if(op==='read') return this.summary()
    check(rev===this.rev,'stale revision, read board')
    if(op==='plan') {
      check(!this.nodes.size,'already planned')
      const graph=compile(rows)
      check(data.focus===undefined || graph.has(data.focus),'unknown focus')
      this.nodes=graph
      this.focus=data.focus
    } else if(op==='focus') {
      check(id===null || this.nodes.has(id),'unknown focus')
      this.focus=id
    } else {
      const n=this.nodes.get(id)
      check(op==='mark' && n && ['open','failed','supported'].includes(state),'invalid operation or claim')
      check(state==='open' || valid(ref),'cite short evidence ID')
      check(state!=='supported'|| n.deps.every(d=>this.nodes.get(d).state==='supported'),'unresolved dependency')
      const evidence=state==='open'?undefined:ref
      if(n.state===state && n.ref===evidence) {
        this.stale++
        return this.summary()
      }
      n.state=state
      n.ref=evidence
      if(state==='failed') this.focus=id
      // Spend only one successful probe on an untrusted failure report.
      if(state==='supported' && (this.focus===id || n.below.has(this.focus))) this.focus=undefined
      for(const child of n.below) {
        const c=this.nodes.get(child)
        c.state='open'
        delete c.ref
      }
    }
    this.rev++
    this.stale=0
    return this.summary()
  }
}

