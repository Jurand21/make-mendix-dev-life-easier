/**
 * This file was generated from GridExportButton.xml
 * WARNING: All changes made to this file will be overwritten
 * @author Mendix Widgets Framework Team
 */
import { ActionValue, DynamicValue, WebIcon } from "mendix";
import { CSSProperties } from "react";

export type FormatEnum = "csv" | "xlsx";

export type ButtonStyleEnum = "default" | "primary" | "success" | "info" | "warning" | "danger";

export type SeparatorEnum = "semicolon" | "comma" | "tab" | "pipe";

export type EncodingEnum = "utf8bom" | "utf8" | "utf16le";

export type QuoteModeEnum = "minimal" | "all";

export type DecimalSeparatorEnum = "auto" | "dot" | "comma";

export interface GridExportButtonContainerProps {
    name: string;
    class: string;
    style?: CSSProperties;
    tabIndex?: number;
    datagridName: string;
    caption?: DynamicValue<string>;
    format: FormatEnum;
    buttonStyle: ButtonStyleEnum;
    icon?: DynamicValue<WebIcon>;
    fileName?: DynamicValue<string>;
    separator: SeparatorEnum;
    includeHeader: boolean;
    encoding: EncodingEnum;
    quoteMode: QuoteModeEnum;
    csvDateFormat: string;
    decimalSeparator: DecimalSeparatorEnum;
    sheetName?: DynamicValue<string>;
    title?: DynamicValue<string>;
    freezeHeader: boolean;
    autoFilter: boolean;
    zebraRows: boolean;
    boldHeader: boolean;
    headerFillColor: string;
    autoColumnWidth: boolean;
    minColumnWidth: number;
    maxColumnWidth: number;
    xlsxDateFormat: string;
    numberFormat: string;
    includeColumns: string;
    excludeColumns: string;
    maxRows: number;
    onSuccess?: ActionValue;
    onError?: ActionValue;
    ariaLabel?: DynamicValue<string>;
    busyText?: DynamicValue<string>;
}

export interface GridExportButtonPreviewProps {
    /**
     * @deprecated Deprecated since version 9.18.0. Please use class property instead.
     */
    className: string;
    class: string;
    style: string;
    styleObject?: CSSProperties;
    readOnly: boolean;
    renderMode: "design" | "xray" | "structure";
    translate: (text: string) => string;
    datagridName: string;
    caption: string;
    format: FormatEnum;
    buttonStyle: ButtonStyleEnum;
    icon:
        | { type: "glyph"; iconClass: string }
        | { type: "image"; imageUrl: string; iconUrl: string }
        | { type: "icon"; iconClass: string }
        | undefined;
    fileName: string;
    separator: SeparatorEnum;
    includeHeader: boolean;
    encoding: EncodingEnum;
    quoteMode: QuoteModeEnum;
    csvDateFormat: string;
    decimalSeparator: DecimalSeparatorEnum;
    sheetName: string;
    title: string;
    freezeHeader: boolean;
    autoFilter: boolean;
    zebraRows: boolean;
    boldHeader: boolean;
    headerFillColor: string;
    autoColumnWidth: boolean;
    minColumnWidth: number | null;
    maxColumnWidth: number | null;
    xlsxDateFormat: string;
    numberFormat: string;
    includeColumns: string;
    excludeColumns: string;
    maxRows: number | null;
    onSuccess: {} | null;
    onError: {} | null;
    ariaLabel: string;
    busyText: string;
}
