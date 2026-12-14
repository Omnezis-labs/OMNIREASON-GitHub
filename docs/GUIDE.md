# Command guide

[Home](../README.md) · [Русский](../README.ru.md)

## Sessions

Send slash commands one at a time in a Harness session. Run `/omni demo` for an offline example, then `/omni smart` for a fresh board. Selecting a mode discards the previous board. `/omni status` reports the number of local attempts, request admissions, observed tokens, missing usage events and dependency state. A solver result does not verify the real-world assumptions behind the input.

- `/omni pause` hides the tool and context. `/omni resume` restores them in a live session. The optional request cap stays in effect during a pause.
- `/omni save` prints a complete load command. Keep it private. Run it in an OFF session, inspect the restored board, then resume. The snapshot contains IDs, references, counters and hashes. The current task description, test history and pending synthesis are excluded.
- `/omni off` discards the board and removes the admission cap. Stop active generation separately in Harness.
- `/omni memory` reports stored strategy outcomes. After checking a result independently, use `/omni learn pass` or `/omni learn fail`. Repeating a task replaces its earlier record. Persistence depends on the Harness storage service. `/omni forget` clears the shared strategy history in that store.

## Work through a bug

```text
/omni compile Fix stale entries in cache.js. Preserve TTL. Do not change the public API.
/omni trace TypeError at cache.js:42
/omni plan
```

The plan uses keyword rules to identify constraints and competing approaches. A trace points at a frame to inspect. SMART normally waits for concrete evidence before adding advice. DEEP and MAX expose more alternatives. No mode automatically starts additional model clients.

A complete flat TAP 13 report observed in a tool result establishes the reference. Repeat the same tests after a change, then run `/omni review`. A candidate that loses a pass cannot replace the reference. Run `/omni reset-tests` after changing the test suite or environment. The comparison uses test names and cannot tell whether an assertion changed under the same name.

## Call an operation directly

Use `/omni check` followed by one JSON object. The model-facing tool is `omni_check`, with a single string argument named `request` containing the same JSON. Checks consume a local attempt, including invalid requests. The maximum request length is 8192 UTF-16 code units.

### Compare patches

```text
/omni check {"op":"race","tests":["ttl","capacity","key"],"baseline":"100","variants":[["small","110",2],["wide","011",1]]}
```

A bit denotes pass (1), failure (0) or unknown (?). The final number is cost. The small patch improves one test and preserves the previous pass. Its remaining failure still needs attention.

### Choose a discriminating experiment

```text
/omni check {"op":"contest","candidates":["ttl","capacity","key"],"probes":[["expire",1,"011"],["fill",2,"101"]],"observed":{"expire":1}}
```

Each probe predicts results across the candidate list. Observations remove inconsistent hypotheses. The suggested next probe maximizes worst-case exclusions per unit cost. Unknown predictions survive either result.

### Select regression tests

```text
/omni check {"op":"impact","changed":["a.js","b.js"],"tests":[["all",10,["a.js","b.js"]],["unitA",2,["a.js"]],["unitB",3,["b.js"]]]}
```

Give the test ID, positive integer cost and historical coverage. Up to five changed files can be distinguished pairwise. Set `"distinguish":false` for coverage only, up to 16 files. If incomplete, inspect missing files and indistinguishable pairs. The plugin does not scan your repository.

### Diagnose a numerical mismatch

```text
/omni check {"op":"residual","tests":[["T1",["A","B"],0],["T2",["A"],1]]}
```

Here A contributes +1 and B contributes −1. The model assumes independent, additive unit faults. The related diagnose operation uses pass/fail observations under an OR model. See `/omni demo`.

### Verify logic and dependencies

```text
/omni check {"op":"sat","clauses":[[1],[-1]]}
/omni check {"op":"entails","clauses":[[1],[-1,2]],"literal":2}
/omni check {"op":"schedule","rows":[["build",[],2],["test",["build"],1]]}
/omni check {"op":"plan","rev":0,"rows":[["build",[],2],["test",["build"],1]],"focus":"test"}
/omni check {"op":"mark","rev":1,"id":"build","state":"supported","ref":"run1"}
/omni check {"op":"read"}
```

Signed one-based integers represent literals in CNF. Scheduling assumes unlimited parallel workers. A board plan uses IDs, prerequisites and costs. Read the current revision before editing. A changed evidence reference reopens descendants. A supported status is a report from the caller. Use actual tests before trusting it.

## Generate a JS solver

This workflow uses an ordinary model turn, which can incur a charge. Read the generated source before running it in isolation. For a local alternative, supply both functions yourself through `/omni build`.

```text
/omni smart
/omni synth slots max any Maximize total weight plus 5 per ABA. Forbid BB.
/omni witness ABABA 10
/omni witness BB null
Generate step and finish now
/omni code
```

Check the signed terms before sending the model message. If the reply is incomplete, use `/omni build function step(r,c,p,hit){return !hit("BB")} function finish(r,p){return true}` for this example. `/omni cancel-synth` clears the pending artifact.

For slots, solve accepts `[layers,k]`. Each layer contains options of the form `[label,weight]`. For graph, supply `[n,edges,start,goal,budget,k]` with zero-based vertices and edges `[from,to,label,duration,weight]`. Durations must be positive integers. The time budget must be spent exactly. Use a one-based decimal string for k. The solver returns null for an infeasible input, otherwise `[score,countString,pathOrNull]`. The path contains zero-based indices ordered numerically. A rank above the optimal count has a null path.

The command takes kind (graph or slots), objective (min or max), then an edge-count tie rule (min, max or any). Use simple English clauses such as “minus 3 per BB”. The default model prompt assumes labels A, B and C. Limits include 256 layers or time units and 150,000 states. Large inputs can exhaust the external runtime earlier. Local witnesses generate a checkExamples function for separate execution.
