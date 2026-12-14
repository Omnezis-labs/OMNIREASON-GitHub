import {diagnose} from './diagnosis.js'

export const components=['View','Parser','Cache','Store']
export const example=[
  ['Search',['View','Parser','Cache'],'fail'],
  ['Export',['Parser','Cache','Store'],'fail'],
  ['Render',['View'],'pass'],
  ['Persist',['Store'],'pass'],
  ['Parse',['Parser'],'unknown'],
  ['Read',['Cache'],'unknown']
]

export function exampleRequest(outcomes) {
  const tests=[],probes=[],known=new Set()
  example.forEach(([label,coverage],i)=>{
    if(outcomes[i]==='unknown') return
    tests.push([label,coverage,outcomes[i]])
    coverage.forEach(x=>known.add(x))
  })
  example.forEach(([label,coverage],i)=>{
    if(outcomes[i]==='unknown'&&coverage.every(x=>known.has(x)))
      probes.push([label,coverage,1])
  })
  return {op:'diagnose',tests,probes}
}

export function demo() {
  const outcomes=example.map(row=>row[2])
  const request=exampleRequest(outcomes)
  const before=diagnose(request)
  outcomes[4]='pass'
  const after=diagnose(exampleRequest(outcomes))
  return [
    'OMNIREASON  /  Offline demo',
    'Search and Export fail. Render and Persist pass.',
    'Smallest explanations: '+before.alternatives.map(a=>a.faults.join(' + ')).join(' or ')+'.',
    'Next test: '+before.next.label+' (Parser in isolation).',
    'Suppose Parse passes. Remaining suspect: '+after.common.join(', ')+'.',
    'Assumption: a test fails exactly when it touches a faulty component.',
    'Try this after /omni smart:',
    '/omni check '+JSON.stringify(request)
  ].join('\n')
}
