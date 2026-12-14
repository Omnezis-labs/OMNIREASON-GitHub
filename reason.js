import {createHash} from 'node:crypto'

// Small, auditable vocabulary. Never insert untrusted log text into model context.
const rules=[
  ['path',/shortest path|dijkstra|routing|маршрут|кратчайш/iu,
    'Compare the complete route objective including tie rules at every relaxation. Ignore stale states.',
    'Use a bounded edge-count dynamic program as an independent reference. Preserve parallel alternatives.',
    'equal costs with different path lengths or names'],
  ['optimization',/weighted|optimi[sz]|shortest list|minimum cost|оптимиз|взвешенн/iu,
    'Define subproblems and keep the full tie-break objective when comparing transitions.',
    'Use a small exhaustive reference to check the recurrence and reconstruction in original order.',
    'two equal objective values reached through different prefixes'],
  ['graph',/\bgraph|dependenc|cycle|topolog|ancestor|\sграф|зависим|цикл/iu,
    'Model dependencies explicitly. Separate active-path nodes from completed nodes.',
    'Work from prerequisites with a frontier. Account for disconnected nodes and residual cycles.',
    'shared ancestor vs true cycle'],
  ['interval',/interval|range|overlap|duration|calendar|интервал|диапазон|пересеч/iu,
    'Specify endpoint inclusion and sort event ties consistently. Preserve nesting via a running frontier.',
    'Partition by distinct boundaries and evaluate one elementary span at a time.',
    'touching vs nested ranges'],
  ['text',/parser|parse |escape|quot|delimiter|tokeniz|unicode|csv|разбор|кавыч|экранир|строк/iu,
    'Track lexical state, escapes and pending delimiters, including the final flush.',
    'Scan with an explicit cursor and lookahead. Distinguish literal data from separators.',
    'escaped delimiter vs real separator at EOF'],
  ['state',/cache|queue|events?\b(?! ranking)|stream|transaction|rollback|undo|expire|кэш|кеш|очеред|событи|откат/iu,
    'Simulate one event at a time. Define state before and after each transition and tie.',
    'Reconstruct from an event log. Invalidate outdated entries by identity or version.',
    'duplicate update vs expiration at the same instant'],
  ['data',/join|group|duplicate|merge|sort|stable|rank|ключ|групп|сортир|дубликат/iu,
    'Group by a lossless key. Preserve multiplicity, original position and required tie order.',
    'Use a reference scan and explicit comparator. Distinguish absent values from zero.',
    'duplicate keys vs distinct records with equal values'],
  ['numeric',/round|integer|decimal|precision|amount|money|округл|точност|денег/iu,
    'Represent exact quantities as scaled integers and delay rounding.',
    'Derive quotient and remainder explicitly. Check negative ties and overflow.',
    'rounding before vs after aggregation'],
  ['general',/[^]/,'Trace a small input by hand. Preserve invariants at every transition.',
    'Derive a simple independent oracle, then optimize only the bottleneck.',
    'minimum valid input vs first nontrivial case']
]
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,20)
const valid=x=>typeof x==='string' && /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x)
const codePattern=/\b(?:implement|debug|refactor|function|algorithm|javascript|python|typescript|sqlite|pytest|bug|fix|code)\b|реализ|исправ|код(?:а|е|у)?(?![а-я])|функци|ошибк|отлад|алгоритм|разработ/iu
const safeRecords=data=>Array.isArray(data)&&data.length<=80&&data.every(r=>
  Array.isArray(r)&&r.length===4&&rules.some(x=>x[0]===r[0])&&[0,1].includes(r[1])&&
  typeof r[2]==='string'&&/^[a-f0-9]{20}$/.test(r[2])&&[0,1].includes(r[3]))
export const memorySpec={name:'omnireason',version:1,tables:{},global:{initial:[],schema:{
  parse(v){if(!safeRecords(v)) throw Error('Invalid memory'); return v},
  safeParse(v){return safeRecords(v)?{success:true,data:v}:{success:false}}
}}}
export function learn(records,plan,ok) {
  if(!plan||typeof ok!=='boolean'||!safeRecords(records)) throw Error('No current plan')
  return [...records.filter(r=>r[2]!==plan.key),[plan.family,plan.strategy,plan.key,Number(ok)]].slice(-80)
}
function policy(records,family) {
  const score=[0,1].map(k=>{
    const a=records.filter(r=>r[0]===family&&r[1]===k).slice(-12)
    return {n:a.length,p:(2+a.reduce((s,r)=>s+r[3],0))/(4+a.length)}
  })
  const strategy=score[0].n+score[1].n>=3 && score[1].p>score[0].p+.08?1:0
  return {strategy,score}
}
export function compileTask(text,records=[],force=false) {
  if(typeof text!=='string'||!text.trim()||text.length>32768||(!force&&!codePattern.test(text))) return
  const [family,,a,b,probe]=rules.find(r=>r[1].test(text))
  const {strategy,score}=policy(records,family)
  const constraints=text.split(/(?:[.!?]\s+|\n+)/).map(x=>x.trim()).filter(x=>
    /\b(must|only|never|exactly|without|return|preserve|at most|do not|avoid)\b|нельзя|только|верн|сохран|без |не более|долж/iu.test(x)).slice(0,8).map(x=>x.slice(0,180))
  const key=hash(text.trim().replace(/\s+/gu,' '))
  const targets=[...new Set(text.match(/\b[A-Za-z_][\w.-]{0,55}\.(?:js|py|ts|go|rs|java|cpp|sql)\b/g)??[])].slice(0,10)
  const stages=[['contract',[]],['reproduce',['contract']],['repair',['reproduce']],['regression',['repair']]]
  const checks=[]
  for(const [pattern,check] of [
    [/empty|пуст/iu,'Check the empty state as a real candidate, including on nonempty input.'],
    [/distinct|unique|различн|уникальн/iu,'Check duplicate records both within and across groups before discarding data.'],
    [/tie|lexicograph|равенств/iu,'Test a tie broken only by the last criterion.'],
    [/exact|precision|точност/iu,'Compare against exact boundary values.'],
    [/expire|ttl|истека/iu,'Exercise an update at the exact expiry timestamp.'],
    [/order|поряд/iu,'Compare the ordered result, not only its members.']
  ]) if(pattern.test(text)) checks.push(check)
  return {family,strategy,score,key,choices:[a,b],probe,constraints,targets,stages,checks,failures:[],attempted:[]}
}
export function localize(text,plan) {
  if(!plan||typeof text!=='string') return
  const excerpt=text.slice(0,10000)+'\n'+text.slice(10000).slice(-3000)
  const lines=excerpt.split(/\r?\n/)
  const signature=lines.find(x=>/\b(?:AssertionError|TypeError|RangeError|SyntaxError|ReferenceError|ValueError|IndexError|KeyError|FAILED|FAIL|not ok|Expected:|expected .* got)\b/i.test(x))
  if(!signature) return
  const type=/SyntaxError|ReferenceError/.test(signature)?'definition':
    /TypeError|KeyError|IndexError/.test(signature)?'input shape':'output mismatch'
  const frames=[]
  for(const line of lines) {
    if(/node_modules|node:internal|site-packages/.test(line)) continue
    const m=line.match(/([\w.-]{1,70}\.(?:[cm]?[jt]sx?|py|go|rs|java|cpp))(?::|", line )(\d{1,7})\b/)
    if(m) frames.push({file:m[1],line:Number(m[2])})
  }
  if(/Traceback \(most recent call last\)/.test(excerpt)) frames.reverse()
  const frame=frames.find(f=>plan.targets.includes(f.file)&&!/test|spec/i.test(f.file))??
    frames.find(f=>!/test|spec/i.test(f.file))??frames[0]
  const fingerprint=hash(type+JSON.stringify(frame)+signature.slice(0,160))
  const repeated=plan.failures.some(x=>x.fingerprint===fingerprint)
  const failure={type,frame,fingerprint,repeated}
  plan.failures=[...plan.failures,failure].slice(-6)
  if(!plan.attempted.includes(plan.strategy)) plan.attempted.push(plan.strategy)
  if(repeated) plan.strategy=1-plan.strategy
  return failure
}
export function guidance(plan,mode,explicit=false) {
  const f=plan.failures.at(-1)
  if(!f&&!explicit&&(mode==='smart'||mode==='fast')) return ''
  const anchor=f?.frame?' Inspect '+f.frame.file+':'+f.frame.line+' as a candidate, not proof.':''
  const repair=f?'Observed '+f.type+'.'+anchor+' Preserve passing behavior and fix the earliest reproducible cause. ':''
  if(f&&mode==='smart'&&!explicit) return anchor+(f.repeated?' Same failure recurred. Verify with a different test.':'')
  const contrast=mode==='fast'?'':' Contrast: '+plan.choices[1-plan.strategy]+' Discriminate with '+plan.probe+'.'
  return repair+plan.choices[plan.strategy]+contrast+
    (f?.repeated?' Same failure recurred. Minimize the counterexample before another edit.':'')+
    ' Verify explicit requirements and unrelated regressions. Respect requested output format.'
}

// Require comparable complete test sets. Reject a candidate that loses even
// one baseline pass, regardless of how many new passes it adds.
export function race({tests,baseline,variants}) {
  if(!Array.isArray(tests)||!tests.length||tests.length>128||!tests.every(valid)||
     new Set(tests).size!==tests.length||!Array.isArray(variants)||!variants.length||variants.length>16)
    throw Error('Invalid comparison')
  const bits=s=>typeof s==='string'&&s.length===tests.length&&/^[01?]+$/.test(s)
  if(!bits(baseline)) throw Error('Invalid baseline')
  const seen=new Set()
  const scores=variants.map(v=>{
    if(!Array.isArray(v)||v.length!==3||!valid(v[0])||seen.has(v[0])||
       !bits(v[1])||!Number.isSafeInteger(v[2])||v[2]<0) throw Error('Invalid variant')
    const [id,s,cost]=v
    seen.add(id)
    const lost=tests.filter((_,i)=>baseline[i]==='1'&&s[i]!=='1')
    const gained=tests.filter((_,i)=>baseline[i]==='0'&&s[i]==='1')
    const pending=tests.filter((_,i)=>s[i]==='?')
    return {id,cost,lost,gained,pending,eligible:!lost.length&&!pending.length&&!!gained.length,
      remaining:tests.filter((_,i)=>s[i]!=='1')}
  })
  const best=scores.filter(s=>s.eligible).sort((a,b)=>a.remaining.length-b.remaining.length||
    b.gained.length-a.gained.length||a.cost-b.cost)[0]
  return {selected:best?.id??null,complete:best?.remaining.length===0,scores}
}

// Candidate/test matrix. A '?' is consistent with either outcome, so a probe
// only gets credit for eliminations guaranteed in the worst case.
export function contest({candidates,probes,observed={}}) {
  if(!Array.isArray(candidates)||!candidates.length||candidates.length>16||!candidates.every(valid)||
      new Set(candidates).size!==candidates.length||!Array.isArray(probes)||probes.length>32||
      !observed||typeof observed!=='object'||Array.isArray(observed)) throw Error('Invalid hypotheses')
  const ids=new Set()
  for(const p of probes){
    if(!Array.isArray(p)||p.length!==3||!valid(p[0])||ids.has(p[0])||!Number.isInteger(p[1])||
      p[1]<1||p[1]>100000||typeof p[2]!=='string'||p[2].length!==candidates.length||
      !/^[01?]+$/.test(p[2])) throw Error('Invalid probe')
    ids.add(p[0])
  }
  if(Object.entries(observed).some(([k,v])=>!ids.has(k)||![0,1].includes(v))) throw Error('Unknown outcome')
  const live=candidates.map((_,i)=>i).filter(i=>probes.every(([id,,bits])=>
    !Object.hasOwn(observed,id)||bits[i]==='?'||Number(bits[i])===observed[id]))
  let next=null
  for(const [id,cost,bits] of probes){
    if(Object.hasOwn(observed,id)) continue
    const gain=Math.min(...['0','1'].map(bit=>live.filter(i=>bits[i]===bit).length))
    if(gain&&(!next||gain*next.cost>next.gain*cost)) next={id,cost,gain}
  }
  return {remaining:live.map(i=>candidates[i]),next,status:!live.length?'contradiction':live.length===1?'single':next?'test':'underdetermined'}
}

