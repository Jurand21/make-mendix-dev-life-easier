# GridExport – configurable CSV and Excel export for Mendix Data Grid 2

Two Mendix JavaScript actions for the **Data Grid 2** widget (Data Widgets module 3.11.x, Mendix 11, React client):

| Action | Output |
|---|---|
| `Export_Grid_To_CSV` | `.csv` with configurable separator, encoding/BOM, quoting, date and decimal format, column include/exclude, row limit |
| `Export_Grid_To_Excel` | real `.xlsx`: typed cells, bold colored header, frozen header, autofilter, auto column widths, zebra rows, title row, date/number formats, document properties, print setup |

Both reuse the grid's own export mechanism (the same one `Export_To_Excel` from Data Widgets uses), so the file contains **exactly what the grid shows**: current filters, search, sort and the currently visible columns in their current order. No extra dependencies; the xlsx writer is about 400 lines of plain JavaScript (SpreadsheetML + a store-only ZIP writer with CRC-32).

## Setup in Studio Pro

1. Make sure the **Data Widgets** module (3.x) is in the app and the page has a Data Grid 2 with a **Name** (Properties > Common > Name), e.g. `dgOrders`.
2. Create a module named `GridExport` (or use any module; the files below are placed under `javascriptsource/gridexport/actions`).
3. In `GridExport` create two **JavaScript actions** with these exact names, parameter names, types and return type `Boolean`. Parameter order matters. Tick "Expose as nanoflow action" (so they show in the toolbox).

   **Export_Grid_To_CSV** (11 parameters)

   | # | Name | Type |
   |---|---|---|
   | 1 | datagridName | String |
   | 2 | fileName | String |
   | 3 | separator | String |
   | 4 | includeHeader | Boolean |
   | 5 | encoding | String |
   | 6 | quoteMode | String |
   | 7 | dateFormat | String |
   | 8 | decimalSeparator | String |
   | 9 | includeColumns | String |
   | 10 | excludeColumns | String |
   | 11 | maxRows | Integer/Long |

   **Export_Grid_To_Excel** (17 parameters)

   | # | Name | Type |
   |---|---|---|
   | 1 | datagridName | String |
   | 2 | fileName | String |
   | 3 | sheetName | String |
   | 4 | title | String |
   | 5 | boldHeader | Boolean |
   | 6 | headerFillColor | String |
   | 7 | freezeHeader | Boolean |
   | 8 | autoFilter | Boolean |
   | 9 | autoColumnWidth | Boolean |
   | 10 | minColumnWidth | Integer/Long |
   | 11 | maxColumnWidth | Integer/Long |
   | 12 | zebraRows | Boolean |
   | 13 | dateFormat | String |
   | 14 | numberFormat | String |
   | 15 | includeColumns | String |
   | 16 | excludeColumns | String |
   | 17 | maxRows | Integer/Long |

4. Close Studio Pro's editor tab for the action and paste the content of `dist/javascriptsource/gridexport/actions/<Action>.js` over the generated file in `<app>/javascriptsource/gridexport/actions/` (or copy the files in with Studio Pro closed on that action, then Synchronize). Studio Pro keeps the import list, the `BEGIN/END EXTRA CODE` block (all helpers live there) and the `BEGIN/END USER CODE` block, and regenerates the JSDoc header from your model, so the model parameters must match the table above.
5. Build a **nanoflow** (client side) for the button next to the grid, drop the action from the toolbox (Data Widgets/GridExport), and fill the parameters (see below). Call it from an action button's "Call a nanoflow".

Example call for a Polish-Excel friendly CSV:

```
datagridName     'dgOrders'
fileName         'zamowienia'
separator        ';'
includeHeader    true
encoding         'utf-8-bom'
quoteMode        'minimal'
dateFormat       'dd.MM.yyyy'
decimalSeparator ','
includeColumns   ''
excludeColumns   'Akcje'
maxRows          0
```

and for Excel:

```
datagridName 'dgOrders', fileName 'zamowienia', sheetName 'Zamówienia', title 'Zamówienia – ' + formatted date,
boldHeader true, headerFillColor '1F4E78', freezeHeader true, autoFilter true, autoColumnWidth true,
minColumnWidth 8, maxColumnWidth 60, zebraRows true, dateFormat '', numberFormat '',
includeColumns '', excludeColumns 'Akcje', maxRows 0
```

The actions return `true` when a file was downloaded and `false` when the grid cancelled the export (user pressed Cancel in the progress dialog). They show no dialogs. Problems (grid not found, invalid option, no columns left, ...) **throw an error with a descriptive message**; handle it in the nanoflow with an error handler on the action (custom error handling, then Show message with `$latestError/Message` or `$latestError`). Always pass all parameters; empty strings, `0` and empty Integer mean "default".

## Parameters

### Common

| Parameter | Meaning |
|---|---|
| datagridName | Name property of the Data Grid 2 widget on the current page. Required. The error message lists the grid names found on the page. |
| fileName | Name without or with the extension. Characters not allowed in file names are replaced by `_`. Empty = `export`. The extension (`.csv` / `.xlsx`) is added. |
| includeColumns | Comma-separated **column captions** (as shown in the grid header, case-insensitive). Empty = all visible columns. The order of columns always follows the grid. Captions that match nothing are ignored; if nothing is left the action throws and lists the available captions. Captions containing a comma cannot be selected by name. |
| excludeColumns | Comma-separated captions to leave out (applied after includeColumns). Handy for an "Actions" column. |
| maxRows | Maximum number of data rows. `0`/empty = all. Reading stops early, so large grids are not fetched in full. |

Only columns the grid itself can export are present: attribute and dynamic text columns, plus custom content columns that have **Export value** set (same rules as the built-in export).

### CSV

| Parameter | Values / default |
|---|---|
| separator | `;` (default for empty; opens correctly in Polish/EU Excel), `,`, `tab` (or `\t`), `\|` |
| includeHeader | `true` writes the column captions as the first line |
| encoding | `utf-8-bom` (default for empty; UTF-8 with BOM so Excel shows Polish letters), `utf-8` (no BOM), `utf-16le` (with BOM) |
| quoteMode | `minimal` (default; quote a field only if it contains the separator, a quote, or a line break) or `all` (quote every field) |
| dateFormat | Pattern, case-sensitive: `yyyy yy MM M dd d HH H mm m ss s`, literal text in single quotes, e.g. `dd.MM.yyyy HH:mm`. Empty = `yyyy-MM-dd` (or `yyyy-MM-dd HH:mm:ss` if the value has a time) |
| decimalSeparator | `.` or `,`. Empty = `,` when the separator is `;` or tab, otherwise `.`. The action throws if it equals the field separator |

Numbers are written as plain digits (no thousands separators, no exponent). Booleans are `TRUE`/`FALSE`. Line breaks are CRLF. Two safety details: text cells and column captions starting with `=`, `@`, `+`, `-` or a tab get a leading `'` so Excel does not execute them as formulas (a number or a phone number such as `-12,5` or `+48 600 100 200` stays unchanged: a sign followed only by digits, spaces, dots, commas, brackets, hyphens and slashes); and if the very first field of the file starts with `ID`, it is quoted (Excel otherwise mistakes such a file for SYLK).

### Excel

| Parameter | Values / default |
|---|---|
| sheetName | Worksheet name; `[ ] : * ? / \` removed, no apostrophe at the start or the end, max 31 chars. Empty = `Data` (never "Sheet1") |
| title | Optional title in row 1 (bold 14 pt, merged over the table width). A blank row follows, the header is in row 3. Empty = no title row |
| boldHeader | Bold header text |
| headerFillColor | Hex such as `1F4E78` or `#1F4E78`. Empty = dark blue `1F4E78`. `none` = no fill (a thin bottom border is used instead). Header text becomes white or black automatically for contrast |
| freezeHeader | Freezes the header (and title) so they stay visible while scrolling |
| autoFilter | Filter drop-downs on the header row |
| autoColumnWidth | Width from the content (header, numbers using their format, dates, longest text line), clamped by min/max. `false` leaves Excel's default width |
| minColumnWidth / maxColumnWidth | In characters. `0`/empty = 8 / 60 |
| zebraRows | Light gray fill on every second data row (empty cells keep it) |
| dateFormat | Excel format code forced on **all** date cells, e.g. `dd.mm.yyyy`, `yyyy-mm-dd hh:mm`. Empty = the format the grid column defines (Export date format / attribute format), fallback `yyyy-mm-dd` |
| numberFormat | Excel format code forced on **all** numeric cells, e.g. `#,##0.00`. Empty = the grid column's format, otherwise General |
| maxRows | Row limit; Excel allows 1,048,576 rows in total (header and title row included), more throws a clear error |

Cell types: numbers are real numbers (right aligned, with number format), dates are real date serials with the number format (no timezone shift: the wall clock the grid shows is exported), booleans are real booleans (centered), everything else is text. Numbers with more than 15 significant digits are kept as text by the grid (to avoid losing digits). Multi-line text is wrapped. Other details: document title/author/created set, landscape A4 with fit-to-width and the header row repeated when printing, the sheet is opened on the first cell with the frozen header.

## Comparison with the built-in `Export_To_Excel` (Data Widgets 3.11.11)

| | Built-in | GridExport |
|---|---|---|
| CSV | no (only Excel; Marketplace idea #4436) | yes, configurable |
| Excel library | SheetJS (about 135 KB bundled in `xlsx-export-tools.js`) | own writer, no library |
| Header | plain text, not bold | bold, colored, frozen, filter, print title |
| Column widths | caption length + 10 | by content, min/max |
| Column choice | only via grid column visibility | plus include/exclude by caption |
| Row limit | no | `maxRows`, stops fetching early |
| Empty grid | returns `false` | still creates header-only file |
| Problems | return `false` (silent) | throw descriptive error |
| Fetch chunk size | parameter `chunkSize` | fixed 200 (Data Grid 2 enforces at least 10) |
| Dates/number formats | from grid column | from grid column or forced override |

Both can live side by side.

## Limitations

- Needs a Data Grid 2 with the export registry (Datagrid widget 3.x as shipped in Data Widgets 3.11.11). Data Grid 1, Gallery, Tree and List views are not supported.
- Browser only (downloads via a Blob link). Does not work in native mobile.
- The export includes what the grid can export: custom-content columns without **Export value** are skipped. Checkbox/selection columns are not exported.
- Everything is built in browser memory before the download; very large grids (hundreds of thousands of rows) can be slow. Use `maxRows` or CSV for those.
- No cell/row styling beyond the options above (no per-column colors, no conditional formatting, no formulas, no multiple sheets). Excel text is stored uncompressed (store-only ZIP), so xlsx files are larger than Excel's own (they compress well in transit).
- **Times in dates:** the grid itself strips the time from DateTime values unless the column's *Export date format* (or a custom attribute format) contains a time part (e.g. `dd.mm.yyyy hh:mm`). A DateTime column with default settings therefore arrives at midnight, and the `dateFormat` override of either action will show `00:00`. To export times, set the Export type/format of that grid column accordingly.
- **`maxRows` and the grid's export events:** when the limit is reached the action stops the grid's export request early using the grid's own abort. The grid's optional *On after export* action (Data Grid 2 property) then reports `status = "aborted"` with the number of rows read, exactly as if the user had pressed Cancel. The action still returns `true` and still downloads the file. If you rely on that event, leave `maxRows` at 0 (all rows are read, status "success").
- The grid's own progress/cancel overlay is shown while rows are read, as with the built-in export. The actions themselves show no alert.
- Include/exclude work on captions, which are language dependent; if the grid caption is translated, the list must match the displayed caption.
- Windows-1250 / ISO-8859-2 CSV encodings are not provided (UTF-8 with BOM covers current Excel).
- Verified with unit tests, a fake grid and openpyxl; the same library was run in a real Mendix app through the Grid Export Button. The JavaScript actions themselves were not run in an app yet and no file was opened in Microsoft Excel.

## Development

```
npm test          # builds dist/ and runs all tests (node --test, no dependencies, Node 20+)
npm run build     # src/lib -> dist/javascriptsource/gridexport/actions/*.js
npm run sample    # writes samples/sample.csv and samples/sample.xlsx
```

- `src/lib/*.js` is the source (ES modules), also for the Grid Export Button widget. After a change run `npm run sync:lib` in `../GridExportButton`; its tests and build fail when the copies differ. `scripts/build.mjs` inlines the needed modules into the `EXTRA CODE` block of each action. `src/actions/specs.mjs` is the single source of the action signatures (also exported to `docs/action-specs.json`).
- Data flow: `controller.exportData(handler, {withHeaders: true, limit: 200})` from `window["com.mendix.widgets.web.datagrid.export"].get(name)`; events `headers` (`{name, type}`), `data` (rows of cells `{t, v, z}`), `end`, `abort`.
- Dates arrive with the wall clock in the **UTC** fields of the `Date` (the grid re-anchors them), so all date handling uses UTC getters.

## Licence

MIT, see [LICENSE](../../LICENSE). No third-party code is included.
