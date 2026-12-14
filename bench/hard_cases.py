"""Fixed synthesis benchmark. Python oracle enumerates paths and evaluates completed strings."""
from itertools import product
from random import Random
import hashlib,json

graph='x=[n,edges,start,goal,budget,k]. Nodes are 0..n-1. Directed edges [from,to,label,duration,weight] have positive integer duration. From start end at goal after EXACTLY budget time. Reuse edges, allow cycles and intermediate visits to goal. Path is list of original zero-based edge indices.'
slots='x=[layers,k]. Pick one option per layer in order. Each option [label,weight]. Path is the list of selected zero-based option indices in their respective layers.'
common=' Labels are A,B,C. All numbers are small integers except k, a positive decimal string. Weights can be negative. Budget or layer count 0..64. Identical options/edges with different indices are distinct. Substrings include overlaps. Return null if infeasible, otherwise [optimalScore,exactOptimalPathCountAsDecimalString,kthOptimalPathOrNull]. Rank ONLY optimal paths lexicographically by numeric index sequence, k starts at 1. If rank exceeds count use null only for path. Handle exponential path counts above 2^53 without enumeration. Use ES2022 standard JavaScript, no libraries, one function solve(x).'
def hits(s,p):
    return sum(s.startswith(p,i) for i in range(len(s)))
def changes(s):
    return sum(a!=b for a,b in zip(s,s[1:]))
def streak(s):
    return all(not c*3 in s for c in 'ABC')
def level(s):
    return s.count('A')-s.count('B')
# name, kind, description, feasibility, score adjustment, maximize, length tie (+1=shorter)
tasks=[
('rebate','graph','Minimize total weight minus 7 per ABA plus 4 per BAB. Forbid CC. Require the number of As modulo 3 to equal 1. Among minimum scores retain only paths with fewest edges.',
 lambda s:'CC' not in s and s.count('A')%3==1,lambda s:-7*hits(s,'ABA')+4*hits(s,'BAB'),False,1),
('assembly','slots','Maximize sum of weights plus 3 per change of adjacent label and 5 per AAA. Forbid BC and require at least one AB and at least one BA.',
 lambda s:'BC' not in s and 'AB' in s and 'BA' in s,lambda s:3*changes(s)+5*hits(s,'AAA'),True,0),
('inventory','graph','A pushes one unit, B consumes one, C is neutral. Every prefix inventory must stay in [0,3], initially and finally 0. Require an AC. Minimize total weight plus 2 per occurrence of BB. Break ties by MOST edges.',
 lambda s:level(s)==0 and 'AC' in s and all(0<=level(s[:i])<=3 for i in range(len(s)+1)),lambda s:2*hits(s,'BB'),False,-1),
('cooldown','slots','No two Cs may be within distance 2 of each other. Require an odd number of AB occurrences. Minimize sum of weights plus 6 per BAA minus 4 per AAB.',
 lambda s:all(w not in s for w in ['CC','CAC','CBC']) and hits(s,'AB')%2==1,lambda s:6*hits(s,'BAA')-4*hits(s,'AAB'),False,0),
('echo','graph','Maximize sum of weights plus 4 per ABAB minus 3 per BABA. The first and last labels must be equal, empty path forbidden. No three consecutive equal labels. No tie breaker beyond score.',
 lambda s:bool(s) and s[0]==s[-1] and streak(s),lambda s:4*hits(s,'ABAB')-3*hits(s,'BABA'),True,0),
('paragraph','slots','Minimize sum of weights minus 4 per ABA. Before the first C, between consecutive Cs, and after the last C, each segment must contain an even number of Bs. Empty segments allowed. Forbid AAA.',
 lambda s:'AAA' not in s and all(w.count('B')%2==0 for w in s.split('C')),lambda s:-4*hits(s,'ABA'),False,0),
('turns','graph','Require exactly two changes of label between adjacent edges. First edge does not count as a change. Forbid CA. Minimize total weight minus 3 per BB, breaking ties by fewest edges.',
 lambda s:changes(s)==2 and 'CA' not in s,lambda s:-3*hits(s,'BB'),False,1),
('checksum','slots','Map A,B,C to 1,2,3. Starting at 0, after each choice set checksum to (2*checksum+mapped label) modulo 5. Require final checksum 2. Maximize total weight plus 3 per ABC and 4 per BCA. Forbid consecutive As.',
 lambda s:'AA' not in s and sum(('ABC'.index(c)+1)*2**i for i,c in enumerate(reversed(s)))%5==2,lambda s:3*hits(s,'ABC')+4*hits(s,'BCA'),True,0),
('switch','graph','Minimize total weight plus 4 per adjacent label change. Every B requires preceding label A (no initial B). Require at least one C. Forbid CAC. Break score ties by most edges.',
 lambda s:'C' in s and 'CAC' not in s and all(i>0 and s[i-1]=='A' for i,c in enumerate(s) if c=='B'),lambda s:4*changes(s),False,-1),
('balance','slots','The number of AB substrings must equal the number of BC substrings, and there must be at least one AB. Maximize sum of weights plus 5 per ABA and 2 per CBC. Forbid consecutive Cs.',
 lambda s:hits(s,'AB')==hits(s,'BC')>0 and 'CC' not in s,lambda s:5*hits(s,'ABA')+2*hits(s,'CBC'),True,0),
('vouchers','graph','Maximize total weight minus 3 per ACA. Each C sets a voucher available (nonstacking), each B consumes it and is illegal if unavailable. A leaves it unchanged. Initially unavailable, finally unavailable. Require at least one B. Break ties by fewest edges.',
 lambda s:'B' in s and s.replace('A','').endswith('B') and not s.replace('A','').startswith('B') and 'BB' not in s.replace('A',''),lambda s:-3*hits(s,'ACA'),True,1),
('tiles','slots','Minimize total weight plus 5 per ABBA minus 4 per BAA. Require exactly one of these two facts to be true: ABA occurs at least once, BAB occurs at least once. Forbid CCC.',
 lambda s:('ABA' in s)!=('BAB' in s) and 'CCC' not in s,lambda s:5*hits(s,'ABBA')-4*hits(s,'BAA'),False,0)]
def paths(x,kind):
    if kind=='slots':
        for indices in product(*(range(len(layer)) for layer in x[0])):
            steps=[layer[i] for layer,i in zip(x[0],indices)]
            yield list(indices),''.join(a for a,b in steps),sum(b for a,b in steps)
    else:
        _,edges,start,end,budget,_=x
        def walk(v,left,ids,s,z):
            if not left:
                if v==end:yield ids,s,z
                return
            for i,(u,w,c,d,a) in enumerate(edges):
                if u==v and d<=left:yield from walk(w,left-d,ids+[i],s+c,z+a)
        yield from walk(start,budget,[],'',0)
def oracle(task,x):
    _,kind,_,accept,bonus,high,tie=task
    valid=[(((-1 if high else 1)*(z+bonus(s)),tie*len(ids)),ids) for ids,s,z in paths(x,kind) if accept(s)]
    if not valid:return None
    best=min(a for a,_ in valid)
    wins=sorted(ids for a,ids in valid if a==best)
    k=int(x[-1])
    return [best[0]*(-1 if high else 1),str(len(wins)),wins[k-1] if k<=len(wins) else None]
def generate(task):
    name,kind,desc,accept,bonus,high,tie=task
    rng=Random('Omni5-'+name)
    rows=[]
    for j in range(30):
        depth=0 if j==0 else rng.randint(3,7)
        if kind=='slots':
            x=[[[[rng.choice('ABC'),rng.randint(-2,2)] for _ in range(3)] for i in range(depth)],'1']
        else:
            edges=[[i,rng.randrange(2),c,rng.choice([1,1,1,2]),rng.randint(-2,2)] for i in range(2) for c in 'ABC']
            rng.shuffle(edges)
            x=[2,edges,0,rng.randrange(2),depth,'1']
        answer=oracle(task,x)
        if answer and j%4==0:
            x[-1]=str(int(answer[1])+1)
            answer=oracle(task,x)
        rows.append([x,answer])
    # Deliberately use 11 duplicates so numeric and string index order differ.
    for j in range(5):
        while True:
            s=''.join(rng.choices('ABC',k=7))
            if accept(s):break
        layers=[[[c,1] for _ in range(11)] for c in s]
        x=[layers,'1'] if kind=='slots' else [8,[[i,i+1,c,1,w] for i,L in enumerate(layers) for c,w in L],0,7,7,'1']
        k=[1,11,12345,11**7,11**7+1][j]
        x[-1]=str(k)
        wanted=[((k-1)//11**i)%11 for i in reversed(range(7))]
        if kind=='graph':wanted=[v+11*i for i,v in enumerate(wanted)]
        rows.append([x,[7+bonus(s),str(11**7),wanted if k<=11**7 else None]])
    # Build one long feasible word. A single path in label space has 2^60 edge realizations.
    for pattern in ['ABCA','ABAC','ABACAB','AABBCC','ACBB','ABC','BAC','AAB','CCB','A','AABBA','CB','AB','CBA','ABAAC','AABABC','ACB','ABBAC']:
        s=(pattern*60)[:60]
        if accept(s):break
    else:
        s=next((c*53+''.join(p) for c in 'ABC' for p in product('ABC',repeat=7) if accept(c*53+''.join(p))),None)
    assert s is not None,name
    for k in (2**53+19,2**60,2**60+1):
        layers=[[[c,0],[c,0]] for c in s]
        x=[layers,str(k)] if kind=='slots' else [61,[[i,i+1,c,1,0] for i,c in enumerate(s) for _ in range(2)],0,60,60,str(k)]
        wanted=[int(b) for b in format(k-1,'060b')]
        if kind=='graph':wanted=[v+2*i for i,v in enumerate(wanted)]
        rows.append([x,[bonus(s),str(2**60),wanted if k<=2**60 else None]])
    return rows
def spec(task):return (graph if task[1]=='graph' else slots)+common+' '+task[2]
if __name__=='__main__':
    for t in tasks:
        rows=generate(t)
        print(t[0],len(rows),sum(a!=None for x,a in rows))

