import {apply} from '../index.js'
import {readFileSync} from 'node:fs'
let command,context
const events={}
apply({commands:{register:c=>command=c},tools:{register:()=>{}},
  systemPrompt:{context:c=>context=c},on:(name,fn)=>events[name]=fn})
const outputs=[]
for(const text of JSON.parse(readFileSync(0,'utf8'))) {
  const agent={session:{}}
  await command.handler({agent,rawInput:'smart'})
  events['session/event'](agent.session,{type:'user/message',data:{content:[{type:'text',text}]}})
  outputs.push(context.text({agent}))
}
console.log(JSON.stringify(outputs))
