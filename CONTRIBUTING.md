# Contributing

Start with Node.js 20.20+ or 24, Python 3.10+ and a clean checkout. The plugin uses native ES modules. No dependency installation is required for the standard checks.

1. Reproduce the problem with a small synthetic example.
2. Add a regression test in test/ and include the file in the npm test script and release allowlist.
3. Run `npm test`, `npm run bench` and `python scripts/release.py`. Use `npm run demo` to inspect the local example.
4. For changes to diagnosis.js, demo.js, icon.svg or the demo template, run `node scripts/demo.mjs --build` and commit demo.html. Refresh docs/preview.png if the visual result changes.
5. For Harness integration, run `pwsh -NoProfile -File scripts/smoke.ps1` on Windows with Desktop installed. It creates a temporary profile, loads the plugin twice, tests persistent state and removes both bundles.
6. Explain what changed, how you tested it, and any limits in your pull request.

Keep paid calls out of CI. Never submit API keys, local profiles, real user prompts or raw provider logs. Keep development examples separate from held-out tests. Report failures and total resources together with successes.

The runtime bundle is built from a fixed file list in scripts/release.py. The source archive includes tests, the offline demo, CI and documentation. Both should include the MIT license. To verify an extracted release, run the tests from the directory containing package.json.
