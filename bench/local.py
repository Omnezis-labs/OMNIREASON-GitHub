"""Offline forced-choice pilot. Requires torch, transformers and local Qwen2.5 weights."""
import os, sys, json, random, itertools, subprocess, time
from pathlib import Path
os.environ['HF_HUB_OFFLINE']='1'
os.environ['HF_HUB_DISABLE_PROGRESS_BARS']='1'
from itertools import combinations
def dataset(seed):
    rng=random.Random(seed)
    tasks=[]
    while len(tasks)<64:
        components=list('abcdefgh')
        pairs=list(combinations(components,2))
        target=rng.choice(pairs)
        rows=[sorted(rng.sample(components,rng.randint(2,4))) for _ in range(10)]
        if len(set(map(tuple,rows)))!=10 or len(set.union(*map(set,rows)))!=8: continue
        def signature(pair): return [bool(set(row)&set(pair)) for row in rows]
        labels=signature(target)
        if all(labels) or any(signature([c])==labels for c in components): continue
        if sum(signature(p)==labels for p in pairs)!=1: continue
        choices=rng.sample([p for p in pairs if p!=target],3)
        idx=len(tasks)%4
        choices.insert(idx,target)
        table='OMNI-TESTS\n'+'\n'.join('T%d %s %s'%(i,'fail' if labels[i] else 'pass',' '.join(row)) for i,row in enumerate(rows))+'\nEND-TESTS'
        options='\n'.join(x+') '+','.join(p) for x,p in zip('ABCD',choices))
        tasks.append((table,options,idx))
    return tasks

def main():
    seed=int(sys.argv[2]) if len(sys.argv)>2 else 73147
    tasks=dataset(seed)
    hints=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('context.js'))],
        input=json.dumps([t[0] for t in tasks]).encode()))
    import torch, transformers
    from transformers import AutoTokenizer,AutoModelForCausalLM
    device='cuda' if torch.cuda.is_available() else 'cpu'
    tok=AutoTokenizer.from_pretrained(sys.argv[1],local_files_only=True)
    model=AutoModelForCausalLM.from_pretrained(sys.argv[1],local_files_only=True,
        dtype=torch.float16 if device=='cuda' else torch.float32).eval().to(device)
    ids=[tok.encode(' '+letter,add_special_tokens=False) for letter in 'ABCD']
    assert all(len(x)==1 for x in ids)
    tokens=[x[0] for x in ids]
    tok.padding_side='left'
    if tok.pad_token is None: tok.pad_token=tok.eos_token
    answers=[t[2] for t in tasks]
    result=dict(seed=seed,model=Path(sys.argv[1]).name,transformers=transformers.__version__,
        torch=torch.__version__,device=device,answers=answers,arms={})
    guide=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('context.js'))],input=b'[""]'))[0]
    for arm in ['plain','guidance','assisted','compact','matched']:
        prompts=[]
        for (table,options,_),hint in zip(tasks,hints):
            context={'plain':'','guidance':guide,'assisted':hint+' '+guide,'compact':hint,
                     'matched':'Check every failing test and exclude components covered by passing tests. Choose carefully.'}[arm]
            if arm=='matched':
                # All seeded examples use a fixed-size context. Keep an informative control.
                words='Check all failing tests and exclude all components covered by passing tests before choosing the correct pair'.split()
                length=len(tok.encode(hint,add_special_tokens=False))
                context=tok.decode(tok.encode(' '.join(words),add_special_tokens=False)[:length])
            prompts.append('Exactly two components are faulty. A test fails iff it covers at least one faulty component. Choose the correct pair.\n'+table+'\n'+context+'\n'+options+'\nAnswer:')
        pred=[]
        start=time.perf_counter()
        sizes=[]
        with torch.inference_mode():
            for i in range(0,len(prompts),4):
                x=tok(prompts[i:i+4],padding=True,return_tensors='pt').to(device)
                sizes.extend(x.attention_mask.sum(1).tolist())
                assert max(sizes)<=512
                logits=model(**x,use_cache=False,logits_to_keep=1).logits[:,-1,tokens]
                assert torch.isfinite(logits).all()
                pred.extend(logits.argmax(-1).tolist())
        result['arms'][arm]=dict(pred=pred,correct=sum(x==y for x,y in zip(pred,answers)),
            inputTokens=sum(sizes),seconds=round(time.perf_counter()-start,3))
        if arm=='compact': compact_sizes=sizes
        if arm=='matched': assert sizes==compact_sizes
    print(json.dumps(result))
if __name__=='__main__': main()
