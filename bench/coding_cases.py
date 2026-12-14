"""Original practical JavaScript tasks. Python oracles, fixed public examples and seeded holdouts."""
import random
import itertools as it
import re
from collections import OrderedDict, Counter
from decimal import Decimal, ROUND_HALF_EVEN, localcontext

def cases(seed=995347):
    r=random.Random(seed)
    tasks=[]
    def add(name,spec,examples,hidden,oracle):
        def pair(x): return [x,oracle(x)]
        tasks.append(dict(id=name,spec=spec,public=list(map(pair,examples)),hidden=list(map(pair,hidden))))
    def slots(x):
        intervals,threshold=x
        active=[i for i in range(-10,26) if sum(a<=i<b for a,b in intervals)>=threshold]
        result=[]
        for i in active:
            if result and result[-1][1]==i: result[-1][1]+=1
            else: result.append([i,i+1])
        return result
    add('overlap','Implement interval capacity reporting. x=[intervals,k], intervals are integer [start,end) pairs, possibly empty or reversed (ignore start>=end). Return sorted maximal nonempty spans covered by at least k intervals. Merge touching spans. Duplicates count separately. Coordinates may be large. Do not iterate over time ticks.',
        [[[[0,5],[1,2],[2,4]],2],[[],1]],
        [[[[r.randrange(-10,15),r.randrange(-5,26)] for _ in range(r.randint(1,14))],r.randint(1,5)] for _ in range(35)],slots)
    def cache(x):
        cap,ops=x
        m=OrderedDict(); out=[]
        for t,key,*write in ops:
            m=OrderedDict((k,v) for k,v in m.items() if v[1]>t)
            if write:
                value,ttl=write
                m.pop(key,None)
                if ttl>0:m[key]=(value,t+ttl)
                if len(m)>cap:m.popitem(last=False)
            else:
                out.append(m[key][0] if key in m else None)
                if key in m:m.move_to_end(key)
        return out
    keys=['a','b','c','__proto__','constructor','']
    add('cache','Implement LRU cache replay. x=[capacity,ops], capacity>=0. Ops are [time,key,value,ttl] puts and [time,key] gets in nondecreasing time. Remove expirations at or before each op. Puts replace existing entries, ttl<=0 only deletes. Reads refresh recency but not expiration. Evict least recently used when over capacity. Return array of read values, null for misses. Keys are arbitrary strings.',
        [[1,[[0,'a',1,5],[5,'a']]], [2,[[1,'a',0,2],[1,'a']]]],
        [[r.randrange(5),[[i//3,r.choice(keys)]+([r.randrange(4),r.randrange(8)] if r.random()<.54 else []) for i in range(55)]] for _ in range(26)],cache)
    def billing(x):
        with localcontext() as c:
            c.prec=100
            return str(int(sum((Decimal(v)*100 for v in x),Decimal(0)).quantize(Decimal(1),rounding=ROUND_HALF_EVEN)))
    add('billing','Implement exact invoice aggregation. x is an array of signed decimal strings with optional + or - and zero to 9 fractional digits, no exponent. Sum before rounding, return total cents as an integer string, nearest ties to even. Never lose precision even above 2^53 or return negative zero.',
        [['1.005'],['1.005','0.005']], [[],['-0.005'],['-1.015'],['+1234567890123456789.125','-0.01']]+[[str(r.randrange(-10**19,10**19))+'.'+str(r.randrange(1000)).zfill(3) for _ in range(8)] for _ in range(24)],billing)
    def order(x):
        todo={k:set(v) for k,v in x}
        out=[]
        while todo:
            free=sorted(k for k,v in todo.items() if not v.intersection(todo))
            if not free: break
            out.append(free)
            for k in free:del todo[k]
        return [out,sorted(todo)]
    def graph():
        ns=r.sample(keys+['e','f','x'],r.randrange(1,10))
        return [[n,r.choices(ns+['external'],k=r.randrange(4))] for n in ns]
    add('build','Implement a dependency build planner. x consists of [unique string id, prerequisite IDs] rows. Ignore prerequisites not defined in x, and deduplicate edges. Return [waves,blocked]. At each wave build all currently ready nodes together sorted by JS default string order. Blocked includes cycles and all nodes depending on cycles, sorted. IDs may be empty.',
        [[['a',['b']],['b',[]]],[['a',['a']]]],[graph() for _ in range(30)],order)
    def diff(x):
        old,new=x
        # Canonical shortest insert/delete script by full suffix DP.
        from functools import lru_cache
        @lru_cache(None)
        def f(i,j):
            if i==len(old):return [['+',z] for z in new[j:]]
            if j==len(new):return [['-',z] for z in old[i:]]
            if old[i]==new[j]:return [['=',old[i]]]+f(i+1,j+1)
            return min([['-',old[i]]]+f(i+1,j),[['+',new[j]]]+f(i,j+1),key=len)
        return f(0,0)
    add('diff','Implement a deterministic line diff. x=[oldLines,newLines] arrays of strings. Return a shortest list of [op,line] where op is = for keep, - for deletion, + for insertion. Always keep equal current lines. At a mismatch prefer deleting the current old line when both choices yield equal minimum length. Apply this from the start, preserving order.',
        [[['a'],['b']],[[],[]]],[[r.choices(keys[:3],k=r.randrange(9)),r.choices(keys[:3],k=r.randrange(9))] for _ in range(36)],diff)
    def split(x):
        fields=[];buf='';quote=None;escaped=False
        for c in x:
            if escaped:buf+=c;escaped=False
            elif c=='\\':escaped=True
            elif quote:
                if c==quote:quote=None
                else:buf+=c
            elif c in ['"',"'"]:quote=c
            elif c==',':fields.append(buf);buf=''
            else:buf+=c
        return None if escaped or quote else fields+[buf]
    add('parser',r"""Implement config list parsing. x is a string. Commas outside quotes split fields. Single and double quotes open or close only their own kind, may begin mid-field, and are removed. A backslash escapes the next character everywhere. Preserve whitespace and empty fields. Return null for an unclosed quote or trailing escape.""",
        ['a,"b,c",d','a,,'],['','a\\','x"','a\\,b','"a\'b"']+[''.join(r.choices("ab ,\\'\"",k=r.randrange(15))) for _ in range(40)],split)
    def choose(x):
        options=[]
        for mask in range(1<<len(x)):
            ids=[j for j in range(len(x)) if mask>>j&1]
            if all(x[i][1]<=x[j][0] or x[j][1]<=x[i][0] for i,j in it.combinations(ids,2)):
                options.append((-sum(x[j][2] for j in ids),len(ids),ids))
        return min(options)[2]
    add('jobs','Implement weighted interval scheduling. x has up to 200 rows [start,end,profit], start<end. Select non-overlapping jobs, touching allowed. Maximize total profit, then minimize number selected, then take lexicographically smallest sorted list of original numeric zero-based indices. Return that list. Empty selection allowed. Use polynomial time.',
        [[[0,1,1],[1,2,1],[0,2,2]],[]],[[[a,a+r.randint(1,6),r.randint(-2,6)] for a in r.choices(range(8),k=8)] for _ in range(26)],choose)
    def ledger(ops):
        m={};stack=[];out=[]
        for op,*v in ops:
            if op=='begin':stack.append(m.copy())
            if op=='set':m[v[0]]=v[1]
            if op=='del':m.pop(v[0],None)
            if op=='read':out.append(m.get(v[0]))
            if stack and op=='commit':stack.pop()
            if stack and op=='rollback':m=stack.pop()
        return out
    def operations():
        a=[]
        for _ in range(60):
            op=r.choice(['begin','set','set','read','read','del','commit','rollback'])
            a.append([op]+([r.choice(keys[:3])] if op in ['set','del','read'] else [])+([r.randrange(5)] if op=='set' else []))
        return a
    add('transactions','Implement nested transaction replay for x, an array of operations [begin], [commit], [rollback], [set,key,value], [del,key], [read,key] with string op names. Each begin snapshots the current map. Commit closes the innermost scope while keeping changes subject to outer rollback. Ignore commit or rollback with no scope. Return all read results including those in rolled-back scopes. Absent gives null.',
        [[['begin'],['set','a',0],['rollback'],['read','a']]], [operations() for _ in range(32)],ledger)
    def rank(x):
        a,b=x
        counts=Counter(b)
        for k in sorted(counts,reverse=True):
            groups=sorted(set(a[i] for i,v in enumerate(b) if v==k))
            if len(groups)>1:return groups
        return []
    add('ranking','Implement event ranking. Input x=[teamNames,scores] parallel arrays. Return the sorted distinct team names tied at the highest score shared by at least two DIFFERENT teams. Ignore higher scores held by only one team, even when repeated. Return [] if none. Default JS string order.',
        [[['x','x','a','b'],[4,4,3,3]]],[[r.choices(keys,k=16),r.choices(range(-4,7),k=16)] for _ in range(28)],rank)
    def window(x):
        s,t=x
        if not t:return ''
        return next((s[i:i+n] for n in range(1,len(s)+1) for i in range(len(s)-n+1)
                     if not (Counter(t)-Counter(s[i:i+n]))),'')
    add('window','Implement linear time minimum Unicode code point window. x=[text,required] strings. Return the shortest contiguous substring containing every required code point with multiplicity. Ties go to earliest start. Return empty string for impossible or empty required. Length counts code points, not UTF-16 units.',
        [['abca','ac'],['','a']], [['🐈xa🐈','🐈a'],['aa🐈','a🐈']]+[[''.join(r.choices('ab🐈c',k=14)),''.join(r.choices('ab🐈c',k=r.randrange(6)))] for _ in range(32)],window)
    def router(x):
        paths=[]
        edges,s,t=x
        def dfs(path,cost):
            if path[-1]==t:paths.append((cost,len(path),path))
            else:
                for a,b,w in edges:
                    if a==path[-1] and b not in path:dfs(path+[b],cost+w)
        dfs([s],0)
        return min(paths)[2] if paths else []
    add('routing','Implement directed shortest path for x=[edges,start,end], edges [u,v,cost] with string vertices and nonnegative costs. Return vertex path minimizing total cost, then edge count, then lexicographic sequence of vertex names (compare each string using JS <). Parallel edges and zero cycles allowed. Return [] if unreachable, [start] if same. Use polynomial time.',
        [[[['a','b',1]],'a','b']],[[[[r.choice(keys),r.choice(keys),r.randrange(4)] for _ in range(18)],r.choice(keys),r.choice(keys)] for _ in range(28)],router)
    def throttle(x):
        n,w,events=x
        ok={};out=[]
        for t,u in events:
            q=[v for v in ok.get(u,[]) if v>t-w]
            out.append(len(q)<n)
            if out[-1]:q.append(t)
            ok[u]=q
        return out
    add('limiter','Implement per-client sliding window rate limiting. x=[limit,width,events], events [time,client] in nondecreasing time. Accept if fewer than limit previously ACCEPTED events for that client have timestamps in (time-width,time]. Equal timestamps follow input order. limit>=0, width>0. Return boolean array.',
        [[1,2,[[1,'u'],[2,'u'],[3,'u']]]],[[r.randrange(5),r.randint(1,8),[[j//4,r.choice(keys)] for j in range(60)]] for _ in range(25)],throttle)
    return tasks
