// Run real tests in separate child processes. V8 traces stay in a temp directory.
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {impact} from '../impact.js'

const file='test/core.test.js'
const names=[...readFileSync(file,'utf8').matchAll(/^test\('([^']+)'/gm)].map(m=>m[1])
const changed=['checkpoint.js','diagnosis.js','residual.js','evidence.js','core.js']
const moduleURLs=new Map(changed.map(f=>[pathToFileURL(resolve(f)).href,f]))
const tests=[]
for(const name of names) {
  const temp=mkdtempSync(join(tmpdir(),'omni-cov-'))
  try {
    const pattern=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    const r=spawnSync(process.execPath,['--test','--test-reporter=tap','--test-name-pattern=^'+pattern+'$',file],
      {env:{...process.env,NODE_V8_COVERAGE:temp},encoding:'utf8',timeout:30000})
    assert.equal(r.status,0,r.stdout+r.stderr)
    assert.match(r.stdout,/# pass 1\r?\n/)
    const files=new Set()
    for(const entry of readdirSync(temp)) {
      if(!entry.endsWith('.json')) continue
      for(const script of JSON.parse(readFileSync(join(temp,entry),'utf8')).result) {
        const f=moduleURLs.get(script.url)
        if(f && script.functions.some(fn=>fn.functionName && fn.ranges[0].count>0)) files.add(f)
      }
    }
    const match=r.stdout.split(/\r?\n/).findIndex(line=>line.startsWith('ok ')&&line.endsWith(' - '+name))
    assert.ok(match>=0)
    const timing=r.stdout.split(/\r?\n/).slice(match+1,match+6).join(' ').match(/duration_ms: ([\d.]+)/)
    assert.ok(timing)
    tests.push(['T'+tests.length,Math.max(1,Math.round(Number(timing[1])*1000)),[...files].sort()])
  } finally { rmSync(temp,{recursive:true,force:true}) }
}
const cover=impact({changed,tests,distinguish:false}),separate=impact({changed,tests})
assert.ok(cover.complete&&separate.complete)
console.log(JSON.stringify({version:process.version,unit:'microseconds',changed,names,tests,cover,separate},null,2))
