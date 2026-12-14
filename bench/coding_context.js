import {apply} from '../index.js'
import {readFileSync} from 'node:fs'
const hooks={}
let command,context
apply({commands:{register:v=>command=v},tools:{register:()=>{}},
  systemPrompt:{context:v=>context=v},on:(key,handler)=>hooks[key]=handler})
const agent={session:{}}
const {text,trace}=JSON.parse(readFileSync(0,'utf8'))
await command.handler({agent,rawInput:'smart'})
hooks['session/event'](agent.session,{type:'user/message',data:{content:[{type:'text',text}]}})
if(trace) hooks['tools/result']({name:'test',agent},{isError:true,content:[{type:'text',text:trace}]})
console.log(JSON.stringify({hint:context.text({agent}),plan:JSON.parse((await command.handler({agent,rawInput:'plan'})).text)}))
