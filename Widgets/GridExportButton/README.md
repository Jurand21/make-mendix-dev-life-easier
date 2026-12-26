# Grid Export Button

A pluggable widget for Mendix 11 (React client): a button that exports a Data Grid 2 on the same page to **CSV** or to a formatted **Excel** file. The file has what the grid shows: the current filters, search, sort order and visible columns.

Widget ID: `mxdevease.gridexportbutton.GridExportButton`.

## Use it

1. Copy [`mxdevease.GridExportButton.mpk`](../../TestApps/FuzzyComboBoxDemo/widgets/mxdevease.GridExportButton.mpk) into the `widgets` folder of your app and press F4 in Studio Pro.
2. Put the button on the page that has the grid.
3. Set **Data grid name** to the Name property of the Data Grid 2, for example `dgOrders`.
4. Choose the **Format**: CSV or Excel. For both, use two buttons.

A column with custom content is only exported when its **Export value** is set in the Data Grid 2 column.

## Properties

| Tab | Property | Default | What it does |
|---|---|---|---|
| General | Data grid name | required | Name of the Data Grid 2 on this page |
| | Caption, Icon, Style | `Export`, none, Default | The look of the button (Atlas button styles) |
| | Format | CSV | CSV or Excel (xlsx) |
| | File name | `export` | Without extension |
| CSV | Separator | Semicolon | Semicolon, comma, tab or pipe |
| | Include header | Yes | Column captions as the first line |
| | Encoding | UTF-8 with BOM | UTF-8 with BOM, UTF-8 or UTF-16 LE |
| | Quoting | Minimal | Only fields that need quotes, or all fields |
| | Date format | empty (ISO) | For example `dd.MM.yyyy` |
| | Decimal separator | Auto | Auto: comma with semicolon or tab, otherwise dot |
| Excel | Sheet name, Title | `Sheet1`, none | The title is a row above the table |
| | Freeze header, Auto filter, Zebra rows, Bold header | Yes | |
| | Header colour | `1F4E78` | Six digit hex colour |
| | Auto column width, Minimum width, Maximum width | Yes, 8, 60 | Widths in characters |
| | Date format, Number format | empty (as in the grid) | Excel formats such as `dd.mm.yyyy` or `#,##0.00` |
| Columns | Include columns, Exclude columns | empty (all) | Comma separated column captions |
| | Maximum rows | 0 (no limit) | |
| Events | On success, On error | none | Actions after the export |
| Accessibility | Aria label, Busy text | caption, `Exporting…` | |

## Limitations

- Works with Data Grid 2 only, in the browser. No Gallery, Tree or native mobile.
- The file is built in browser memory. Use CSV or Maximum rows for very large grids.
- The time part of a DateTime column is only exported when the grid column's export format has a time part.
- Include and exclude use column captions, so they depend on the language of the user.

More details about the export: [DataGridExport](../DataGridExport/README.md). That folder has the same export as JavaScript actions for nanoflows.

## Development

```
npm install
npm test            # widget tests and export library tests
npm run lint
npm run release     # dist/1.0.0/mxdevease.GridExportButton.mpk
```

The export library in `src/lib/*.js` and its tests in `libtests` are copies. The source is `../DataGridExport`. Change it there and run `npm run sync:lib`; `npm test` and `npm run release` stop when a copy differs.

Author: Jurand21. Licence: MIT, see [LICENSE](LICENSE).
