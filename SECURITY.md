# Security

## Report a problem

Open a [GitHub issue](https://github.com/Jurand21/make-mendix-dev-life-easier/issues) with the title "Security: private contact needed" and the name of the widget. Do not write any details in the issue. You will get a private channel for them.

Only the latest version of each widget gets security fixes.

## What the widgets do

- They send no data to other servers and have no telemetry. They only use the Mendix client API of your app.
- They show text through React, never as HTML.
- They do not replace entity access. Set access rules in your app: a widget shows what the user may read.
- The CSV export puts an apostrophe before text that a spreadsheet would run as a formula.
- `FindFilesByUuids` in the demo app reads file data without entity access. Give its microflow to administrators only.

## Dependencies

The widget packages contain only two small MIT libraries: `classnames`, and `style-inject` in the widgets with their own CSS. They are listed in `dependencies.txt` inside the `.mpk`.

Checked on 2026-12-26:

| What | Result |
|---|---|
| Libraries in the widget packages (`npm audit --omit=dev`) | 0 known vulnerabilities |
| Java libraries of the demo app (45, checked with OSV) | 0 known vulnerabilities |
| Build and test tools (`npm audit`) | 33 reports (8 high, 25 moderate), all through `@mendix/pluggable-widgets-tools`. They are used only on a developer computer and are not in the packages. |

`npm audit fix` cannot solve the last group: the versions come from the Mendix build tool, and 11.16.2 is its latest version.
