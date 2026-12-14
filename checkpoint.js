import {Board,compile} from './core.js'
import {createHash} from 'node:crypto'

const digest=s=>createHash('sha256').update(s).digest('hex')
const requireValid=x=>{if(!x) throw Error('Invalid OMNIREASON checkpoint')}
export function snapshot(b) {
  const {mode,limit,requests,tokens,missing,used,rev,stale,errors,focus}=b
  const rows=[...b.nodes.values()].map(n=>[n.id,n.deps,n.cost,n.state,n.ref??null])
  const data=JSON.stringify({version:1,mode,limit,requests,tokens,missing,used,rev,stale,errors,focus,rows,
    seen:[...b.seen].map(k=>digest(k)),previous:[...(b.previous??[])]})
  return digest(data)+'.'+Buffer.from(data).toString('base64url')
}
export function restore(raw) {
  requireValid(typeof raw==='string' && raw.length<65536 && /^[a-f0-9]{64}\.[a-zA-Z0-9_-]+$/.test(raw))
  const data=Buffer.from(raw.slice(65),'base64url').toString()
  requireValid(digest(data)===raw.slice(0,64))
  const s=JSON.parse(data)
  requireValid(s.version===1 && typeof s.mode==='string' && s.limit!==undefined)
  const b=new Board(s.mode,s.limit)
  for(const key of ['requests','tokens','missing','used','rev','stale','errors']) {
    requireValid(Number.isSafeInteger(s[key])&&s[key]>=0)
    b[key]=s[key]
  }
  requireValid((b.limit===null||b.requests<=b.limit)&&b.used<=b.summary().cap&&b.rev<=b.used&&b.stale<=3)
  requireValid(Array.isArray(s.rows)&&s.rows.length<=32&&s.rows.every(r=>Array.isArray(r)&&r.length===5))
  if(s.rows.length) b.nodes=compile(s.rows.map(r=>r.slice(0,3)))
  for(const [id,,,state,ref] of s.rows) {
    const n=b.nodes.get(id)
    requireValid(['open','failed','supported'].includes(state))
    requireValid(state==='open'?ref===null:typeof ref==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(ref))
    n.state=state
    if(ref) n.ref=ref
  }
  for(const n of b.nodes.values()) if(n.state==='supported')
    requireValid(n.deps.every(id=>b.nodes.get(id).state==='supported'))
  requireValid(s.focus===undefined||b.nodes.has(s.focus))
  b.focus=s.focus
  requireValid(Array.isArray(s.seen)&&Array.isArray(s.previous))
  b.previous=new Set([...s.previous,...s.seen])
  requireValid(b.previous.size<=b.used && [...b.previous].every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)))
  b.wasSeen=key=>b.previous.has(digest(key))
  b.paused=true
  return b
}
