<div align="center">
  <img src="assets/omnireason-banner.svg" alt="OMNIREASON — local reasoning tools for DeepSeek Harness" width="100%">

  # OMNIREASON

  **Give model reasoning a local, verifiable toolkit.**

  ![Version](https://img.shields.io/badge/version-0.5.0-60e6cf?style=flat-square&labelColor=111e35)
  ![Status](https://img.shields.io/badge/status-experimental%20beta-ffb258?style=flat-square&labelColor=111e35)
  [![License: MIT](https://img.shields.io/badge/license-MIT-60e6cf?style=flat-square&labelColor=111e35)](LICENSE)
  ![Runtime](https://img.shields.io/badge/runtime-DeepSeek%20Harness-8195b8?style=flat-square&labelColor=111e35)

  [Quick start](#install-on-windows) · [Offline demo](#try-it-locally) · [Capabilities](#what-it-can-do) · [Experiments](#what-the-experiments-found) · [Русский](README.ru.md)
</div>

---

## What is OMNIREASON?

When two tests fail, which check would distinguish the possible causes? OMNIREASON can answer that question locally. It also compares candidate patches against a baseline, checks small Boolean formulas and generates JavaScript for two constrained optimization problems.

| Fault isolation | Regression review | Constrained synthesis |
| :--- | :--- | :--- |
| Find candidate explanations and select a distinguishing test. | Compare flat TAP 13 reports and identify new passes or regressions. | Separate scoring and validity rules in two predefined optimization formats. |

The plugin is **off by default**. It has no runtime dependencies outside Harness, makes no direct API calls and never executes generated source. Ordinary model turns and tool follow-ups can still incur provider charges.

> [!NOTE]
> **Experimental beta:** this is a specialized local reasoning toolkit, not a replacement model or evidence of flagship-level general intelligence.

> [!IMPORTANT]
> **Repository upload incomplete:** the current checkout contains the main source files and offline demo, but `docs/`, `locale/`, `test/`, `scripts/` and `bench/` are missing. Restore the original folders before distributing this checkout as a complete release. The experiments below are reported by the project; they have not been independently rerun here.

## Install on Windows

1. Extract `OMNIREASON_PLUGIN.zip` to a permanent folder. If using a complete source release, the repository root also works. The current GitHub upload is incomplete; use a complete local bundle until the missing folders are restored. To check a download in PowerShell, compare `Get-FileHash .\OMNIREASON_PLUGIN.zip -Algorithm SHA256` with the corresponding entry in `SHA256SUMS.txt`.
2. In DeepSeek Harness, open **Plugins → Add plugin** and select the directory containing `package.json` and `cordis.patch.yml`. Confirm **@omnireason/dsh**. Restart if prompted.
3. In a new session, send `/omni demo` as a command. It runs a local diagnosis without enabling the plugin or contacting a model.
4. Send `/omni smart` to enable the tool in this session. Check `/omni status` to see the current budget.

Tested on Windows with Desktop 0.2.2-rc.5. The automated test installs and removes the package through the bundled CLI in a temporary web profile. It uses a synthetic agent. Other versions and presets may expose different services.

To disable, send `/omni off`. To erase learned strategy statistics, run `/omni forget` before uninstalling. Remove the bundle in **Plugins** before deleting its directory. Prior messages remain in Harness history.

## First local check

Send these as separate commands. The first sets a fresh session budget. The second runs the solver directly.

```text
/omni smart
/omni check {"op":"diagnose","tests":[["Search",["Parser","Cache"],"fail"],["Parse",["Parser"],"pass"]]}
```

The unique minimum explanation is **Cache**. This assumes a test fails exactly when it touches at least one faulty component. Confirm the result with a real test, especially if failures are intermittent.

## Modes and limits

| Command | Local checks | Boolean variables | Typical use |
|---|---:|---:|---|
| `/omni fast` | 3 | 8 | One small check |
| `/omni smart` | 8 | 12 | Everyday debugging |
| `/omni deep` | 16 | 14 | Compare competing hypotheses |
| `/omni max` | 32 | 16 | More checks and counterexamples |

`/omni smart 12` additionally caps admissions through the current session’s agent/request hook at 12. This is **not a spending limit**. It does not cover provider retries, other sessions, subagents or calls already sent. Selecting a mode again resets the board and counters. Pause hides the tool but keeps the request cap. OFF removes the cap. A restart can clear session state.

## Try it locally

Open [demo.html](demo.html) from the extracted **source** archive in a browser. No server, API key or install is required. Change **Parse** from *Untested* to *Pass*, then *Fail*. The page runs the same diagnosis function as the plugin. GitHub displays the HTML source, so download the file to interact with it.



## What it can do

| Task | Entry point | What to expect |
|---|---|---|
| Inspect a plan | `/omni compile Fix stale entries in cache.js. Preserve TTL.` then `/omni plan` | Rule-based requirements and two possible strategies |
| Locate a failure | `/omni trace TypeError at cache.js:42` | A candidate frame to inspect |
| Compare fixes | `/omni review` after two flat TAP 13 reports | New passes and any regressions |
| Save progress | `/omni save` | A portable, unencrypted snapshot to load while OFF |
| Record a verified result | `/omni learn pass` or `/omni learn fail` | A bounded history of strategy outcomes |
| Generate a solver | `/omni synth slots max any Maximize total weight plus 5 per ABA. Forbid BB.` | A two-step workflow for generating reviewable JS |

[Data handling and trust](SECURITY.md) · [Release history](CHANGELOG.md) · [Full Russian guide](README.ru.md)

## What the experiments found

![Specialized synthesis experiment: development and additional sets](assets/benchmark-synthesis.svg)

A task passed only if the generated program passed **all 38 checks**. These were synthetic tasks with a known interface. The specialized system supplies a search algorithm, so the model only needs to implement local rules.

| DeepSeek Flash condition | Development set | Additional set |
|---|---:|---:|
| Direct generation | 0/12 | Not run |
| With algorithm guidance | 2/12 | 0/6 |
| With separated scoring and validity | 7/12 | 2/6 |

The final design was developed after inspecting failures on the first 12 tasks. Six further tasks used new rules within the same two formats. The comparison measures a specialized system. It does not establish a general coding improvement. In a separate coding pilot, broad advice **reduced** success from 22/24 to 18/24. SMART now withholds that advice by default.

[Research report (Russian)](FINAL_RESEARCH_REPORT.md). The detailed methods and results files (`docs/RESULTS.md`, `docs/SYNTHESIS.md`, `docs/CODING.md`) are not yet present in this repository upload.

## Develop and verify

These commands apply to the **complete source distribution**; the current GitHub upload lacks `scripts/`, `test/` and `bench/`, so the test and release commands cannot run from this checkout yet. Use Node.js 20.20+ or 24. No npm install is needed for the plugin, unit tests or offline demo.

```sh
npm run demo
npm test
npm run bench
python scripts/release.py
```

The release script uses Python 3.10+ and writes two ZIP files and `SHA256SUMS.txt` next to the repository. To test a local Desktop installation, use PowerShell 7.4+ and run `pwsh -NoProfile -File scripts/smoke.ps1`. The test leaves diagnostics in a temporary directory. Keep that directory private.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

Independent experimental project. No affiliation with DeepSeek.

---

<div align="center">

**OMNIREASON · Omnezis Labs**

[Русский](README.ru.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT](LICENSE)

</div>
