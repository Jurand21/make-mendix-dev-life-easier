# make-mendix-dev-life-easier

Pluggable widgets and helpers that make everyday Mendix development easier. Built for Mendix 11 (React client) and tested with Studio Pro 11.12.6. 

Project will be updated till en of 2028 ( or maybe longer if ai wont take our jobs ) 

G' day legends.

## What is inside

| Folder | What it does |
|---|---|
| [`Widgets/FuzzyComboBox`](Widgets/FuzzyComboBox) | **Enhanced Combo Box**: a combo box with fuzzy search that tolerates typos, missing diacritics and abbreviations (`warszwa`, `lodz`, `wrclw`). Works on associations, enumerations and database lists, with a server mode for large tables. |
| [`Widgets/RelatedList`](Widgets/RelatedList) | **Related List**: shows a one-to-many or many-to-many relation inside a Data Grid 2 column as comma separated text or labels. One invisible loader fetches the related objects for the whole grid page in one request, not one per row. |
| [`Widgets/GridExportButton`](Widgets/GridExportButton) | **Grid Export Button**: exports a Data Grid 2 to CSV or to a clean, formatted Excel file (bold coloured header, frozen header row, auto filter, column widths, zebra rows, title). Everything is configured in Studio Pro. |
| [`Widgets/DataGridExport`](Widgets/DataGridExport) | The same CSV / Excel export as JavaScript actions for nanoflows, plus the shared export library. |
| [`TestApps/FuzzyComboBoxDemo`](TestApps/FuzzyComboBoxDemo) | A Mendix 11 demo app with a page per widget, and a **file lookup by UUID** tool (Java action `FindFilesByUuids`) for the runtime log message "Prevented deletion of one or more files that are still in use (UUIDs: ...)". |

## Build a widget

```bash
cd Widgets/RelatedList
npm install
npm test
npm run build        # writes dist/1.0.0/*.mpk
```

Copy the `.mpk` into the `widgets` folder of your app and press F4 (Synchronize App Directory) in Studio Pro.

## Run the demo app

Open `TestApps/FuzzyComboBoxDemo/FuzzyComboBoxDemo.mpr` in Studio Pro 11.12.6 or later and press Run. The home page links to every example.

## Notes

- The widget namespace `fuzzy` and the author field are placeholders.
- Each widget folder has its own README with the properties and design notes.

## License

[MIT](LICENSE)
