# Security and privacy

OMNIREASON 0.5 is experimental. Review the bundle before installing it into a Harness profile. Keep backups of important work and use the smallest necessary permissions.

## Trust boundaries

- The runtime uses the host's command, context, tool, event and optional storage interfaces. It has no provider client and requires no API key. Model turns may send tool arguments, context and results to the configured provider through Harness.
- Generated source is untrusted. The plugin assembles source as text and does not run it. Never paste an unreviewed artifact into a privileged terminal. Use a disposable environment without credentials or network access for execution tests.
- The optional benchmark runners execute supplied JavaScript fixtures in QuickJS. Resource limits do not constitute a complete security boundary. These runners are excluded from the runtime bundle.
- The board lives in memory. Explicit learning records a category, strategy ID, truncated task digest and user-reported outcome in Harness storage when available. Digests can be matched against known text. Use `/omni forget` to clear the shared history before uninstalling.
- Saved board snapshots include identifiers, dependency structure and counters. Checksums detect corruption. They provide no encryption or proof of authorship. Restore only your own snapshots.
- Never put secrets into commands, test names, traces or exported files. Clearing the plugin state does not erase Harness history or provider records.
- Request caps apply to one live session hook. They cannot guarantee monetary limits.

## Reporting a concern

If the repository offers private vulnerability reporting, use it. Otherwise ask the maintainer for a private channel without sharing sensitive details publicly. Include the affected release and a minimal sanitized description. Do not attach API keys, real session logs or credentials.
