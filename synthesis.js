// Compile a finite-history, integer-resource optimization contract into standalone JS.
// No dynamic code evaluation in the plugin. Only literal values and known operators
// reach the emitter. Generated programs are for review and external testing.
const binary={add:'+',sub:'-',mul:'*',eq:'===',ne:'!==',lt:'<',le:'<=',gt:'>',ge:'>=',and:'&&',or:'||'}
const symbols={label:'l',weight:'w',prev:'p',time:'t',duration:'d',from:'u',to:'v',index:'i'}
const own=(a,k)=>Object.hasOwn(a,k)
function check(ok,msg){ if(!ok) throw Error(msg) }
export const protocol=[
  'Return a single JSON object. No code or Markdown.',
  'Fields: kind="graph" (x=[n,edges,start,goal,budget,k], edge=[from,to,label,duration,weight]) or "slots" (x=[layers,k], each layer is [[label,weight],...], duration 1).',
  'sense="min" or "max". optional secondary="min" or "max" for number of steps among primary ties, omit otherwise.',
  'Exact budget; rank optimal index paths in numeric lex order, k 1-based decimal string. Output null or [score,countString,kthPathOrNull].',
  'Optional init=[integer,...] up to 6 registers with next=[expr,...] updating simultaneously after each step.',
  'Optional guard=expr tests before taking a step, accept=expr at terminal, score=expr additive step contribution (default "weight").',
  'Expressions: integer, boolean, register "r0" etc or step inputs "label" (one uppercase letter), "prev" (initial ""), "weight","time" (elapsed before step),"duration","from","to","index".',
  'At terminal only registers, prev and time available. Literal strings use ["lit","A"] or ["lit",""].',
  '["hit","ABA"] tests if appending this step finishes the substring ABA; overlaps count. Step only.',
  'Prefix arrays [operator,arg1,arg2] binary add sub mul mod eq ne lt le gt ge and or min max; unary ["not",expr]; ternary ["if",cond,yes,no]. Use mod with positive divisor. No other operators.',
  'Example: {"kind":"graph","sense":"min","init":[0],"next":[["add","r0",["if",["hit","AA"],1,0]]],"accept":["ge","r0",1]}'
].join(' ')

export function synthesize(spec) {
  check(spec && typeof spec==='object'&&!Array.isArray(spec),'expected contract object')
  const fields=['kind','sense','secondary','init','next','guard','accept','score']
  check(Object.keys(spec).every(k=>fields.includes(k)),'unknown contract field')
  const {kind,sense,secondary,init=[],next=[],guard=true,accept=true,score='weight'}=spec
  check(['graph','slots'].includes(kind)&&['min','max'].includes(sense),'invalid kind or objective')
  check(secondary===undefined||['min','max'].includes(secondary),'invalid secondary objective')
  check(Array.isArray(init)&&Array.isArray(next)&&init.length===next.length&&init.length<=6&&
    init.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=1000000),'invalid register layout')
  const patterns=new Set(),used=new Set()
  let fuel=320
  function emit(x,end=false,level=0) {
    check(--fuel>=0&&level<=18,'expression limit')
    if(typeof x==='boolean'||Number.isSafeInteger(x)&&Math.abs(x)<=1000000) return JSON.stringify(x)
    if(typeof x==='string'){
      if(/^r[0-5]$/.test(x)&&Number(x[1])<init.length) return 'r['+x[1]+']'
      check(own(symbols,x)&&(!end||['prev','time'].includes(x)),'invalid symbol or terminal input')
      used.add(x)
      return symbols[x]
    }
    check(Array.isArray(x)&&typeof x[0]==='string','invalid expression')
    const [op,...args]=x
    if(op==='lit'||op==='hit'){
      const s=args[0]
      check(args.length===1&&typeof s==='string'&&/^[A-Z]{0,16}$/.test(s),'invalid literal')
      if(op==='lit') return JSON.stringify(s)
      check(!end&&s.length>0,'invalid pattern')
      patterns.add(s)
      return '(h+l).endsWith('+JSON.stringify(s)+')'
    }
    check(args.length===(op==='if'?3:op==='not'?1:2),'wrong arity')
    const [a,b,c]=args.map(y=>emit(y,end,level+1))
    if(own(binary,op)) return '('+a+' '+binary[op]+' '+b+')'
    if(op==='if') return '('+a+'?'+b+':'+c+')'
    if(op==='not') return '(!'+a+')'
    if(op==='mod') return 'mod('+a+','+b+')'
    if(op==='min'||op==='max') return 'Math.'+op+'('+a+','+b+')'
    throw Error('unknown operator')
  }
  const allowed=emit(guard),terminal=emit(accept,true),reward=emit(score)
  const update='['+next.map(x=>emit(x)).join(',')+']'
  // Quotient history by suffixes that can still complete some pattern.
  const prefixes=new Set([''])
  for(const s of patterns) for(let j=1;j<s.length;j++) prefixes.add(s.slice(0,j))
  const suffix=[...prefixes].sort((a,b)=>b.length-a.length)
  const previous=used.has('prev')
  const setup=kind==='graph'?
    'const [n,edges,start,goal,budget,rank]=x,adj=Array.from({length:n},()=>[]);\n  edges.forEach(([u,v,l,d,w],i)=>adj[u].push([i,v,l,d,w]));':
    'const [layers,rank]=x,start=0,budget=layers.length,goal=budget;\n  const adj=layers.map((row,u)=>row.map(([l,w],i)=>[i,u+1,l,1,w]));'
  const cmp=sense==='min'?'<':'>'
  const tie=secondary?'a.steps '+(secondary==='min'?'<':'>')+' b.steps':'false'
  const code=`function solve(x) {
  ${setup}
  if(!Number.isInteger(budget)||budget<0||budget>256) throw Error("budget outside 0..256");
  let k=BigInt(rank);
  const prefixes=${JSON.stringify(suffix)},memo=new Map();
  function mod(a,b){if(!(b>0))throw Error("bad modulus");return ((a%b)+b)%b}
  function better(a,b){return a.value!==b.value?a.value ${cmp} b.value:${tie}}
  function dp(u,t,h,p,r){
    const key=JSON.stringify([u,t,h,p,r]);
    if(memo.has(key)) return memo.get(key);
    if(memo.size>=150000) throw Error("state limit");
    memo.set(key,null);
    let best=null;
    if(t===budget) {
      if(u===goal && (${terminal})) best={value:0,steps:0,count:1n};
    } else {
      for(const [i,v,l,d,w] of adj[u]){
        if(!Number.isSafeInteger(d)||d<1) throw Error("positive duration required");
        if(t+d>budget||!(${allowed})) continue;
        const nr=${update};
        if(!nr.every(Number.isSafeInteger)) throw Error("bad register");
        const nh=${suffix.length>1?'prefixes.find(s=>(h+l).endsWith(s))':'""'};
        const child=dp(v,t+d,nh,${previous?'l':'""'},nr);
        if(!child) continue;
        const a={value:(${reward})+child.value,steps:1+child.steps,count:child.count,choices:[[i,child]]};
        if(!Number.isSafeInteger(a.value)) throw Error("score overflow");
        if(!best||better(a,best)) best=a;
        else if(!better(best,a)){best.count+=a.count;best.choices.push([i,child])}
      }
    }
    memo.set(key,best);
    return best;
  }
  let node=dp(start,0,"","",${JSON.stringify(init)});
  if(!node) return null;
  const path=[],answer=[node.value,String(node.count),null];
  if(k<1n||k>node.count) return answer;
  while(node.choices){
    for(const [i,child] of node.choices){
      if(k>child.count) k-=child.count;
      else {path.push(i);node=child;break}
    }
  }
  answer[2]=path;
  return answer;
}`
  return {code,registers:init.length,suffixStates:suffix.length,usesPrevious:previous}
}
