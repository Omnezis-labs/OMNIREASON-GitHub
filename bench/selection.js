import {Board} from '../core.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const rows=JSON.parse(readFileSync(new URL('../docs/selection.json',import.meta.url)))
for(const phase of ['coding','repairs']){
  const data=rows.filter(r=>r.phase===phase)
  assert.equal(data.length,12)
  for(const r of data){
    const tests=Array.from(r.base,(_,i)=>'check'+i)
    const result=new Board('smart').run(JSON.stringify({op:'race',tests,baseline:r.base,variants:[['alternate',r.omni,1]]}))
    const chosen=result.selected?'omni':'base'
    assert.equal(r.chosen,chosen)
  }
  for(const arm of ['base','omni','chosen']){
    const wins=data.filter(r=>r.final[arm==='chosen'?r.chosen:arm]===0)
    console.log(phase,arm,wins.length,'of',data.length)
  }
}
