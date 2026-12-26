# make-mendix-dev-life-easier

Pluggable widgets and helpers that make everyday Mendix development easier. Built for Mendix 11 (React client) and tested with Studio Pro 11.12.6.

The project will be updated at least until the end of 2028. G'day legends.

## What is inside

| Folder | What it does |
|---|---|
| [`Widgets/FuzzyComboBox`](Widgets/FuzzyComboBox) | **Enhanced Combo Box**: a combo box with fuzzy search that tolerates typos, missing diacritics and abbreviations (`warszwa`, `lodz`, `wrclw`). Works on associations, enumerations and database lists, with a server mode for large tables. |
| [`Widgets/RelatedList`](Widgets/RelatedList) | **Related List**: shows a one-to-many or many-to-many relation inside a Data Grid 2 column as comma separated text or labels. One invisible loader fetches the related objects for the whole grid page in one request, not one per row. |
| [`Widgets/GridExportButton`](Widgets/GridExportButton) | **Grid Export Button**: exports a Data Grid 2 to CSV or to a clean, formatted Excel file (bold coloured header, frozen header row, auto filter, column widths, zebra rows, title). Everything is configured in Studio Pro. |
| [`Widgets/NotificationCenter`](Widgets/NotificationCenter) | **Notification Center**: a bell with the number of unread notifications, a list and pop-up messages. It looks for new notifications on an interval and pauses in a hidden tab. |
| [`Widgets/DataGridExport`](Widgets/DataGridExport) | The same CSV / Excel export as JavaScript actions for nanoflows, plus the shared export library. |
| [`TestApps/FuzzyComboBoxDemo`](TestApps/FuzzyComboBoxDemo) | A Mendix 11 demo app with a page per widget, and a **file lookup by UUID** tool (Java action `FindFilesByUuids`) for the runtime log message "Prevented deletion of one or more files that are still in use (UUIDs: ...)". |

## Install

Take the `mxdevease.*.mpk` file you need from [`TestApps/FuzzyComboBoxDemo/widgets`](TestApps/FuzzyComboBoxDemo/widgets), copy it into the `widgets` folder of your app and press F4 (Synchronize App Directory) in Studio Pro. When you replace an older version, right-click the widget on the page and choose *Update widget*.

## Build a widget

```bash
cd Widgets/RelatedList
npm install
npm test
npm run release      # writes the production package to dist/1.0.0/*.mpk
```

`npm run build` makes a development package with source maps. Do not ship that one.

## Run the demo app

Open `TestApps/FuzzyComboBoxDemo/FuzzyComboBoxDemo.mpr` in Studio Pro 11.12.6 or later and press Run. The Java libraries (`vendorlib`) are not in the repository: Studio Pro downloads them. If you see missing Java libraries, choose **App > Synchronize dependencies** first. The home page links to every example. The app requires signing in: use one of the demo users listed in Studio Pro under App > Security > Demo users. `demo_user` sees the widget pages; the UUID file lookup is only for `demo_administrator`.

## Notes

- Widget IDs start with `mxdevease`, for example `mxdevease.relatedlist.RelatedList`.
- Each widget folder has its own README with the properties and design notes.

## Support

| | |
|---|---|
| Mendix versions | Mendix 11 with the React client. Tested with Studio Pro 11.12.6. Mendix 10 and earlier, the Dojo client and native mobile are not supported. |
| Maintenance | Bug fixes, security fixes and updates for new Mendix 11 versions at least until the end of 2028. |
| Questions and bugs | [GitHub issues](https://github.com/Jurand21/make-mendix-dev-life-easier/issues). Add your Studio Pro version, the widget version and the steps to reproduce. |
| Security | See [SECURITY.md](SECURITY.md). |
| Changes | See [CHANGELOG.md](CHANGELOG.md). |

This is a community project, without a service level agreement. It is not made or supported by Mendix or Siemens.

## License

The widgets and helpers are free for commercial use under the [MIT](LICENSE) license. Libraries in the packages and the Mendix modules in the demo app have their own licenses: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Mendix and Siemens are trademarks of their owners.
