import type { GridExportButtonContainerProps } from "../typings/GridExportButtonProps";
import { exportGridToCsv } from "./lib/action-csv";
import { exportGridToExcel } from "./lib/action-xlsx";

// Widget option names on the left, export library values on the right.
const ENCODINGS = { utf8bom: "utf-8-bom", utf8: "utf-8", utf16le: "utf-16le" } as const;
const DECIMALS = { auto: "", dot: ".", comma: "," } as const;

type ExportProps = Pick<
    GridExportButtonContainerProps,
    | "datagridName"
    | "format"
    | "fileName"
    | "separator"
    | "includeHeader"
    | "encoding"
    | "quoteMode"
    | "csvDateFormat"
    | "decimalSeparator"
    | "sheetName"
    | "title"
    | "boldHeader"
    | "headerFillColor"
    | "freezeHeader"
    | "autoFilter"
    | "autoColumnWidth"
    | "minColumnWidth"
    | "maxColumnWidth"
    | "zebraRows"
    | "xlsxDateFormat"
    | "numberFormat"
    | "includeColumns"
    | "excludeColumns"
    | "maxRows"
>;

/** Maps the widget properties to the parameters of the export library. */
export function buildParams(
    props: ExportProps,
    texts: { fileName: string; sheetName: string; title: string }
): Record<string, unknown> {
    const common = {
        datagridName: props.datagridName,
        fileName: texts.fileName,
        includeColumns: props.includeColumns ?? "",
        excludeColumns: props.excludeColumns ?? "",
        maxRows: props.maxRows ?? 0
    };
    if (props.format === "xlsx") {
        return {
            ...common,
            sheetName: texts.sheetName,
            title: texts.title,
            boldHeader: props.boldHeader,
            headerFillColor: props.headerFillColor,
            freezeHeader: props.freezeHeader,
            autoFilter: props.autoFilter,
            autoColumnWidth: props.autoColumnWidth,
            minColumnWidth: props.minColumnWidth,
            maxColumnWidth: props.maxColumnWidth,
            zebraRows: props.zebraRows,
            dateFormat: props.xlsxDateFormat ?? "",
            numberFormat: props.numberFormat ?? ""
        };
    }
    return {
        ...common,
        separator: props.separator,
        includeHeader: props.includeHeader,
        encoding: ENCODINGS[props.encoding],
        quoteMode: props.quoteMode,
        dateFormat: props.csvDateFormat ?? "",
        decimalSeparator: DECIMALS[props.decimalSeparator]
    };
}

/** Runs the export. Resolves true when a file was created, false when the grid export was cancelled. */
export function runExport(
    props: ExportProps,
    texts: { fileName: string; sheetName: string; title: string }
): Promise<boolean> {
    const params = buildParams(props, texts);
    return props.format === "xlsx" ? exportGridToExcel(params) : exportGridToCsv(params);
}
