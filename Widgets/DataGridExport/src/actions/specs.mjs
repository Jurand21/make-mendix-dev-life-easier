// Single source of truth for the Mendix JavaScript action signatures.
// type: "String" | "Boolean" | "Integer" (Integer arrives in the action as Big).

export const ACTIONS = [
    {
        name: "Export_Grid_To_CSV",
        core: "exportGridToCsv",
        modules: ["util", "grid", "download", "csv", "action-common", "action-csv"],
        description: "Exports the current content of a Data Grid 2 (filters, sort, visible columns) to a CSV file download.",
        params: [
            { name: "datagridName", type: "String", doc: "Name property of the Data Grid 2 widget (required)." },
            { name: "fileName", type: "String", doc: "File name without or with .csv extension. Empty = export.csv." },
            { name: "separator", type: "String", doc: 'Field separator: ";" (default when empty), ",", "tab" or "|".' },
            { name: "includeHeader", type: "Boolean", doc: "Write the column captions as the first line." },
            { name: "encoding", type: "String", doc: '"utf-8-bom" (default when empty, Excel shows Polish characters correctly), "utf-8" or "utf-16le".' },
            { name: "quoteMode", type: "String", doc: '"minimal" (default when empty; quote only when needed) or "all" (quote every field).' },
            { name: "dateFormat", type: "String", doc: "Date pattern, e.g. yyyy-MM-dd HH:mm. Empty = yyyy-MM-dd, or yyyy-MM-dd HH:mm:ss when the value has a time." },
            { name: "decimalSeparator", type: "String", doc: '"." or ",". Empty = "," when separator is ; or tab, otherwise ".".' },
            { name: "includeColumns", type: "String", doc: "Comma-separated column captions to export (empty = all visible columns)." },
            { name: "excludeColumns", type: "String", doc: "Comma-separated column captions to skip." },
            { name: "maxRows", type: "Integer", doc: "Maximum number of data rows (0 or empty = all)." }
        ]
    },
    {
        name: "Export_Grid_To_Excel",
        core: "exportGridToExcel",
        modules: ["util", "grid", "download", "zip", "xlsx", "action-common", "action-xlsx"],
        description: "Exports the current content of a Data Grid 2 (filters, sort, visible columns) to a formatted .xlsx file download.",
        params: [
            { name: "datagridName", type: "String", doc: "Name property of the Data Grid 2 widget (required)." },
            { name: "fileName", type: "String", doc: "File name without or with .xlsx extension. Empty = export.xlsx." },
            { name: "sheetName", type: "String", doc: "Worksheet name (max 31 chars, forbidden characters removed). Empty = Data." },
            { name: "title", type: "String", doc: "Optional title in the first row (merged over all columns, bold). Empty = no title row." },
            { name: "boldHeader", type: "Boolean", doc: "Bold header row." },
            { name: "headerFillColor", type: "String", doc: 'Header background as hex (1F4E78 or #1F4E78). Empty = dark blue 1F4E78, "none" = no fill. Text color is chosen automatically for contrast.' },
            { name: "freezeHeader", type: "Boolean", doc: "Freeze the header row (and title) so it stays visible while scrolling." },
            { name: "autoFilter", type: "Boolean", doc: "Show filter drop-downs on the header row." },
            { name: "autoColumnWidth", type: "Boolean", doc: "Size columns to their content (clamped by min/max)." },
            { name: "minColumnWidth", type: "Integer", doc: "Minimum column width in characters (0 or empty = 8)." },
            { name: "maxColumnWidth", type: "Integer", doc: "Maximum column width in characters (0 or empty = 60)." },
            { name: "zebraRows", type: "Boolean", doc: "Light gray fill on every second data row." },
            { name: "dateFormat", type: "String", doc: "Excel date format forced on all date cells, e.g. dd.mm.yyyy or yyyy-mm-dd hh:mm. Empty = format from the grid column." },
            { name: "numberFormat", type: "String", doc: "Excel number format forced on all numeric cells, e.g. #,##0.00. Empty = format from the grid column." },
            { name: "includeColumns", type: "String", doc: "Comma-separated column captions to export (empty = all visible columns)." },
            { name: "excludeColumns", type: "String", doc: "Comma-separated column captions to skip." },
            { name: "maxRows", type: "Integer", doc: "Maximum number of data rows (0 or empty = all; Excel limit 1,048,575)." }
        ]
    }
];

export const JS_TYPE = { String: "string", Boolean: "boolean", Integer: "Big" };
