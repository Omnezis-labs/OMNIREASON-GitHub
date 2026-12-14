import {readFileSync,writeFileSync} from 'node:fs'
import {demo} from '../demo.js'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8').replaceAll('\r\n','\n').trim()
const core=[read('diagnosis.js'),read('demo.js')].join('\n')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')
const html=read('scripts/demo.template.html')
  .replace('<!--ICON-->',()=>read('icon.svg'))
  .replace('/*CORE*/',()=>core)
if(process.argv.includes('--build')){
  writeFileSync(new URL('../demo.html',import.meta.url),html+'\n')
} else if(process.argv.includes('--check')){
  if(read('demo.html')!==html) throw Error('Run node scripts/demo.mjs --build')
} else {
  console.log(demo())
}
