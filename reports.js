import {createHash} from 'node:crypto'
import {race} from './reason.js'

// Only accept complete flat TAP reports. Names never reach storage or prompts.
export function readTap(text) {
  if(typeof text!=='string'||text.length>100000) return
  const lines=text.replaceAll('\r','').split('\n')
  if(lines.filter(s=>s==='TAP version 13').length!==1 ||
      lines.some(s=>/^\s+(not )?ok \d|^Bail out!|^# Subtest:.* # (SKIP|TODO)/i.test(s))) return
  const counts=lines.filter(s=>/^1\.\.\d+$/.test(s))
  if(counts.length!==1) return
  const expected=Number(counts[0].slice(3))
  if(expected<1||expected>128) return
  const cases=new Map(),numbers=new Set()
  for(const line of lines){
    const m=/^(not )?ok (\d+) - (.+)$/.exec(line)
    if(!m) continue
    const n=Number(m[2])
    if(numbers.has(n)||n<1||n>expected||/ # (?:SKIP|TODO)/i.test(m[3])) return
    numbers.add(n)
    const key='t'+createHash('sha256').update(m[3]).digest('hex').slice(0,20)
    if(cases.has(key)) return
    cases.set(key,m[1]?'0':'1')
  }
  if(cases.size!==expected) return
  const tests=[...cases.keys()].sort()
  return {tests,bits:tests.map(id=>cases.get(id)).join('')}
}
export function track(board,report) {
  const prior=board.reference
  if(!prior) {
    board.reference=report
    board.review={state:'reference',total:report.tests.length,failed:report.bits.split('0').length-1}
  } else if(prior.tests.join()!==report.tests.join()) {
    board.review={state:'different suite'}
  } else {
    const r=race({tests:prior.tests,baseline:prior.bits,variants:[['candidate',report.bits,1]]})
    const s=r.scores[0]
    board.review={state:s.lost.length?'regression':r.selected?'gain':'unchanged',
      lost:s.lost.length,gained:s.gained.length,remaining:s.remaining.length}
    if(r.selected) board.reference=report
  }
  return board.review
}
export function reportHint(b) {
  const r=b.review
  if(!r) return ''
  if(r.state==='regression') return 'Regression: '+r.lost+' prior passes lost. Retain the last passing behavior and isolate the failing change. '
  if(r.state==='different suite') return 'Test names differ. Recheck both candidates on the same suite. '
  if(r.state==='gain') return 'No lost passes. New passes: '+r.gained+'. Outstanding failures: '+r.remaining+'. '
  return ''
}
