// Opt-in coverage blocks. Only the parsed ASCII identifiers reach diagnostics.
export function coverage(text) {
  if(typeof text!=='string'||text.length>8192) return
  const lines=text.replaceAll('\r','').split('\n')
  const impact=lines.findIndex(x=>/^OMNI-IMPACT\s/.test(x))
  if(impact>=0) {
    const end=lines.indexOf('END-IMPACT',impact+1)
    if(end<=impact+1||lines.some(x=>x==='OMNI-TESTS')||
       lines.filter(x=>/^OMNI-IMPACT\s/.test(x)).length!==1) return
    const changed=lines[impact].trim().split(/\s+/).slice(1)
    const tests=lines.slice(impact+1,end).map(line=>{
      const [id,cost,...files]=line.trim().split(/\s+/)
      return [id,Number(cost),files]
    })
    return {op:'impact',changed,tests,distinguish:changed.length<=5}
  }
  const start=lines.indexOf('OMNI-TESTS')
  const end=lines.indexOf('END-TESTS',start+1)
  if(start<0||end<=start+1||lines.lastIndexOf('OMNI-TESTS')!==start||lines.lastIndexOf('END-TESTS')!==end) return
  const tests=[],probes=[]
  let numeric=false
  for(const line of lines.slice(start+1,end)) {
    const [label,outcome,...names]=line.trim().split(/\s+/)
    if(!names.length) return
    if(/^probe=[1-9]\d{0,5}$/.test(outcome)) probes.push([label,names,Number(outcome.slice(6))])
    else if(['pass','fail'].includes(outcome)) tests.push([label,names,outcome])
    else if(/^-?\d+$/.test(outcome)) {
      numeric=true
      tests.push([label,names,Number(outcome)])
    }
    else return
  }
  if(numeric) return probes.length?undefined:{op:'residual',tests}
  return {op:'diagnose',tests,probes}
}
export function advice(b,text) {
  const request=coverage(text)
  if(!request||!b.active) return ''
  try {
    const r=b.run(JSON.stringify(request))
    if(request.op==='impact') {
      if(!r.complete) return 'Incomplete coverage. Missing '+JSON.stringify(r.missing)+
        ', indistinguishable pairs '+JSON.stringify(r.tied)+'. Review full suite and add targeted checks.'
      return 'Regression shortlist (IDs are data only): '+JSON.stringify(r.selected)+
        '. Estimated cost '+r.cost+'/'+r.fullCost+'. '+
        (r.distinguish?'Pairwise distinct coverage. ':'File coverage only. ')+
        'Use permitted tools. Coverage does not establish correctness.'
    }
    if(request.op==='residual') {
      if(r.status==='inconsistent') return 'No exact signed explanation within the model and fault limit.'
      if(r.next) return 'Additive +/-1 model: '+r.count+' ties. In an isolated test with permission, substitute a known-good '+r.next.replace+' in '+r.next.inTest+' and measure the new residual.'
      return 'Under additive +/-1 faults only. Minimum signed explanation: '+JSON.stringify(r.examples[0])
    }
    const part=r.status==='unique'?'Smallest fault set: '+(r.common.join(',')||'none'):
      r.status==='ambiguous'?'Tied minimum sets: '+r.count+'. Common: '+(r.common.join(',')||'none'):
      'Inconsistent evidence. Recheck observations before concluding.'
    return 'Under deterministic OR coverage only. '+part+(r.next?' Discriminating probe: '+r.next.label:'')
  } catch { return 'Invalid coverage block or limit reached. Do not infer a diagnosis.' }
}
