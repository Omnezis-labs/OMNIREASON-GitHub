// Isolated executable design examples. No Harness, API, network or production code.
import assert from 'node:assert/strict';

function ledger(cap) {
  let spent = 0;
  const held = new Map(), settled = new Map();
  return {
    reserve(id, ceiling) {
      assert(Number.isSafeInteger(ceiling) && ceiling >= 0);
      assert(!held.has(id) && !settled.has(id));
      assert(spent + [...held.values()].reduce((a,b)=>a+b,0) + ceiling <= cap);
      held.set(id, ceiling);
    },
    settle(id, actual) {
      if (settled.has(id)) { assert.equal(actual, settled.get(id)); return; }
      assert(held.has(id));
      if (actual === null) return;
      assert(Number.isSafeInteger(actual) && actual >= 0);
      assert(actual <= held.get(id));
      spent += actual; held.delete(id); settled.set(id, actual);
    },
    snapshot() { return {spent, held: [...held.values()].reduce((a,b)=>a+b,0)}; }
  };
}
function total(u) {
  if ([u.uncached,u.read,u.write,u.output].some(x=>x===null)) return null;
  if (u.reasoning !== null && u.included === null) return null;
  return u.uncached+u.read+u.write+u.output+(u.included === false ? (u.reasoning??0) : 0);
}
function valid(e, current) {
  return e.outcome==='pass' && e.origin==='trusted-public' &&
    ['artifact','dependency','environment','checker','fixture'].every(k=>e[k]===current[k]);
}
function recovery(intent, result, postcondition) {
  if (result) return 'reconciled';
  if (!intent) return 'ready';
  return postcondition === true ? 'reconciled' : 'paused';
}
let passed=0;
function test(name, fn) { fn(); passed++; console.log(`PASS ${name}`); }
test('reservation blocks overspend',()=>{
  const l=ledger(100); l.reserve('a',70); assert.throws(()=>l.reserve('b',31));
});
test('unknown usage retains reservation',()=>{
  const l=ledger(100); l.reserve('a',70); l.settle('a',null);
  assert.deepEqual(l.snapshot(),{spent:0,held:70}); assert.throws(()=>l.reserve('b',31));
});
test('settlement is idempotent and conflicts rejected',()=>{
  const l=ledger(100); l.reserve('a',70); l.settle('a',40); l.settle('a',40);
  assert.deepEqual(l.snapshot(),{spent:40,held:0}); assert.throws(()=>l.settle('a',41));
});
test('cached input counted once',()=>{
  assert.equal(total({uncached:10,read:20,write:30,output:40,reasoning:5,included:true}),100);
});
test('separate reasoning and unknown inclusion',()=>{
  const u={uncached:10,read:20,write:30,output:40,reasoning:5,included:false};
  assert.equal(total(u),105); assert.equal(total({...u,included:null}),null);
});
test('evidence invalidated by every provenance change',()=>{
  const c={artifact:'a',dependency:'b',environment:'c',checker:'d',fixture:'e'};
  const e={...c,outcome:'pass',origin:'trusted-public'}; assert(valid(e,c));
  for(const k of Object.keys(c)) assert(!valid(e,{...c,[k]:'changed'}));
  assert(!valid({...e,origin:'agent-generated'},c));
});
test('unknown mutation is not replayed',()=>{
  assert.equal(recovery(true,false,null),'paused');
  assert.equal(recovery(true,false,true),'reconciled');
});
test('shared budget includes retries',()=>{
  const l=ledger(100); l.reserve('attempt1',60); l.settle('attempt1',50);
  assert.throws(()=>l.reserve('attempt2',60)); l.reserve('attempt2',50);
});
console.log(`${passed} offline design checks passed; no model quality measured.`);
