# make-mendix-dev-life-easier

Pluggable widgets and helpers that make everyday Mendix development easier. Built for Mendix 11 (React client). See [Tested Mendix versions](#tested-mendix-versions).

The project will be updated at least until the end of 2028. G'day legends.

## Why this project

**To make everyday Mendix work a bit easier.** Some small things take more time than they should, and we build them again in every new app. I prefer to make them once, make them well and share them with everyone.

If this saves you some time too, great. **Take it, use it and tell me what to improve.**

## What is inside

| Folder | What it does |
|---|---|
| [`Widgets/FuzzyComboBox`](Widgets/FuzzyComboBox) | **Enhanced Combo Box**: a combo box with fuzzy search that tolerates typos, missing diacritics and abbreviations (`warszwa`, `lodz`, `wrclw`). Works on associations, enumerations and database lists, with a server mode for large tables. |
| [`Widgets/RelatedList`](Widgets/RelatedList) | **Related List**: shows a one-to-many or many-to-many relation inside a Data Grid 2 column as comma separated text or labels. One invisible loader fetches the related objects for the whole grid page in one request, not one per row. |
| [`Widgets/GridExportButton`](Widgets/GridExportButton) | **Grid Export Button**: exports a Data Grid 2 to CSV or to a clean, formatted Excel file (bold coloured header, frozen header row, auto filter, column widths, zebra rows, title). Everything is configured in Studio Pro. |
| [`Widgets/NotificationCenter`](Widgets/NotificationCenter) | **Notification Center**: a bell with the number of unread notifications, a list and pop-up messages. It looks for new notifications on an interval and pauses in a hidden tab. |
| [`Widgets/DataGridExport`](Widgets/DataGridExport) | The same CSV / Excel export as JavaScript actions for nanoflows, plus the shared export library. |
| [`TestApps/DevToolkitDemo`](TestApps/DevToolkitDemo) | A Mendix 11 demo app with a page per widget, and a **file lookup by UUID** tool (Java action `FindFilesByUuids`) for the runtime log message "Prevented deletion of one or more files that are still in use (UUIDs: ...)". |

## Install

Download the `mxdevease.*.mpk` file you need from [Releases](https://github.com/Jurand21/make-mendix-dev-life-easier/releases), copy it into the `widgets` folder of your app and **press F4** (Synchronize App Directory) in Studio Pro. When you replace an older version, right-click the widget on the page and choose **Update widget**.

## Tested Mendix versions

Each widget was built into the demo app and tried in a browser on these versions, with the React client:

| Widget | 10.24.30 | 11.1.0 | 11.5.0 | 11.6.14 | 11.12.6 | 11.12.9 | 11.18.0 |
|---|---|---|---|---|---|---|---|
| Enhanced Combo Box | works | works | works | works | works | works | works |
| Grid Export Button | works | works | works | works | works | works | works |
| Notification Center | works | works | works | works | works | works | works |
| Related List | no | no | no | no | works | works | works |

- **Related List needs Mendix 11.11 or later.** It uses a data source for a single object, which older versions do not have.
- The JavaScript export actions and the file lookup by UUID were tested only on 11.12.6.
- Not tested: offline apps and native mobile.

## Build a widget

```bash
cd Widgets/RelatedList
npm install
npm test
npm run release      # writes the production package to dist/1.0.0/*.mpk
```

`npm run build` makes a development package with source maps. **Do not ship that one.**

## Run the demo app

Open `TestApps/DevToolkitDemo/DevToolkitDemo.mpr` in Studio Pro 11.12.6 or later and press Run. The Java libraries (`vendorlib`) are not in the repository: Studio Pro downloads them. If you see missing Java libraries, choose **App > Synchronize dependencies** first. The home page links to every example. **The app requires signing in**: use one of the demo users listed in Studio Pro under App > Security > Demo users. `demo_user` sees the widget pages; the UUID file lookup is only for `demo_administrator`.

## Notes

- Widget IDs start with `mxdevease`, for example `mxdevease.relatedlist.RelatedList`.
- Each widget folder has its own README with the properties and design notes.

## Support

| | |
|---|---|
| Mendix versions | **Mendix 11 with the React client.** Related List needs 11.11 or later. Three widgets also worked in our test on 10.24.30, but fixes are made for Mendix 11 only. The Dojo client and native mobile are not supported. See [Tested Mendix versions](#tested-mendix-versions). |
| Maintenance | Bug fixes, security fixes and updates for new Mendix 11 versions **at least until the end of 2028**. |
| Bugs, questions and ideas | See [Report a bug or share an idea](#report-a-bug-or-share-an-idea). |
| Security | See [SECURITY.md](SECURITY.md). |
| Changes | See [CHANGELOG.md](CHANGELOG.md). |

This is a community project, without a service level agreement. It is not made or supported by Mendix or Siemens.

## Report a bug or share an idea

This project can have bugs. Reports and ideas are welcome: **open a [new issue](https://github.com/Jurand21/make-mendix-dev-life-easier/issues/new) and start the title with a tag.**

| Tag | Use it for | Example title |
|---|---|---|
| `[Bug]` | Something works wrong. **Add:** the widget and its version, Studio Pro version, browser, steps to reproduce, what you expected and what happened, and the **errors from the browser console (DevTools)** or the runtime log. | `[Bug] Related List: labels are empty after sorting` |
| `[Incident]` | A production app is blocked. **Add** the same information as for a bug. | `[Incident] Combo Box: page does not open after the update` |
| `[Idea]` | An improvement or a new feature. **Add** what you want to do and an example of how it could work. | `[Idea] Export Button: add PDF export` |
| `[Question]` | You need help. **Add** what you want to build and what you already tried. | `[Question] Notification Center: how to change the interval?` |

**Copy a template into your issue and fill it in.**

`[Bug]` or `[Incident]`:

```text
Widget and version:
Studio Pro version:
Browser:
Steps to reproduce:
Expected result:
Actual result:
Console errors (DevTools):
Runtime log errors:
```

`[Idea]` or `[Question]`:

```text
Widget:
What I want to do:
What I tried or how it works today:
Example:
```

**Issues are public: remove passwords, tokens and customer data**, also from logs and screenshots.

**Security problem? Do not describe it in an issue.** Report it as described in [SECURITY.md](SECURITY.md).

## Contribute

**Everyone can contribute.**

1. For a bigger change, **open an `[Idea]` issue first**.
2. Fork the repository and make your change on a branch.
3. **Run `npm test`** in the widget folder.
4. Open a pull request with the same kind of title, for example `[Bug] Related List: fix empty labels`.

**I review every issue and every pull request myself, and nothing is merged without my review.** I may ask for changes or say no to an idea that does not fit the project, and I will explain why. I do this in my free time, so an answer can take a few days.

By contributing you agree that your work is published under the [MIT](LICENSE) license.

## License

The widgets and helpers are **free for commercial use** under the [MIT](LICENSE) license. Libraries in the packages and the Mendix modules in the demo app have their own licenses: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Mendix and Siemens are trademarks of their owners.
