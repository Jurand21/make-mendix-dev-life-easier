import type { GridExportButtonPreviewProps } from "../typings/GridExportButtonProps";

// Shapes that Studio Pro uses for the properties dialog and for error messages.
export type Properties = PropertyGroup[];

type PropertyGroup = {
    caption: string;
    propertyGroups?: PropertyGroup[];
    properties?: Property[];
};

type Property = {
    key: string;
    caption: string;
    description?: string;
    objectHeaders?: string[];
    objects?: ObjectProperties[];
    properties?: Properties[];
};

type ObjectProperties = {
    properties: PropertyGroup[];
    captions?: string[];
};

export type Problem = {
    property?: string;
    severity?: "error" | "warning" | "deprecation";
    message: string;
    studioMessage?: string;
    url?: string;
    studioUrl?: string;
};

// Settings that belong to one file format only.
const CSV_KEYS = ["separator", "includeHeader", "encoding", "quoteMode", "csvDateFormat", "decimalSeparator"];
const XLSX_KEYS = [
    "sheetName",
    "title",
    "boldHeader",
    "headerFillColor",
    "freezeHeader",
    "autoFilter",
    "autoColumnWidth",
    "minColumnWidth",
    "maxColumnWidth",
    "zebraRows",
    "xlsxDateFormat",
    "numberFormat"
];

/** Removes the properties with these keys, then the groups and tabs that are left empty. */
function hideProperties(groups: Properties, keys: string[]): void {
    const visit = (group: PropertyGroup): boolean => {
        if (group.properties) {
            group.properties = group.properties.filter(p => !keys.includes(p.key));
        }
        if (group.propertyGroups) {
            group.propertyGroups = group.propertyGroups.filter(visit);
        }
        return (group.properties?.length ?? 0) > 0 || (group.propertyGroups?.length ?? 0) > 0;
    };
    for (let i = groups.length - 1; i >= 0; i--) {
        if (!visit(groups[i])) {
            groups.splice(i, 1);
        }
    }
}

/** Shows only the settings of the chosen file format. Studio Pro calls this when the dialog changes. */
export function getProperties(values: GridExportButtonPreviewProps, defaultProperties: Properties): Properties {
    if (values.format === "xlsx") {
        hideProperties(defaultProperties, CSV_KEYS);
        if (!values.autoColumnWidth) {
            hideProperties(defaultProperties, ["minColumnWidth", "maxColumnWidth"]);
        }
    } else {
        hideProperties(defaultProperties, XLSX_KEYS);
    }
    return defaultProperties;
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Finds wrong settings. Studio Pro shows them in the Errors pane. */
export function check(values: GridExportButtonPreviewProps): Problem[] {
    const problems: Problem[] = [];
    if (!values.datagridName || values.datagridName.trim() === "") {
        problems.push({
            property: "datagridName",
            severity: "error",
            message: "Enter the Name of the Data Grid 2 on this page."
        });
    }
    if ((values.maxRows ?? 0) < 0) {
        problems.push({ property: "maxRows", severity: "error", message: "Maximum rows cannot be negative." });
    }
    if (values.format === "xlsx") {
        const colour = (values.headerFillColor ?? "").trim();
        if (colour !== "" && colour.toLowerCase() !== "none" && !HEX.test(colour)) {
            problems.push({
                property: "headerFillColor",
                severity: "error",
                message: "Enter a hex colour such as 1F4E78, or none for no fill."
            });
        }
        if ((values.minColumnWidth ?? 0) < 0 || (values.maxColumnWidth ?? 0) < 0) {
            problems.push({
                property: "minColumnWidth",
                severity: "error",
                message: "Column widths cannot be negative."
            });
        } else if ((values.minColumnWidth ?? 0) > (values.maxColumnWidth ?? 0)) {
            problems.push({
                property: "minColumnWidth",
                severity: "error",
                message: "Minimum width cannot be larger than maximum width."
            });
        }
    } else {
        // The same character for decimals and fields would break the CSV file.
        const sep = { semicolon: ";", comma: ",", tab: "\t", pipe: "|" }[values.separator];
        const dec = { dot: ".", comma: "," }[values.decimalSeparator as "dot" | "comma"];
        if (dec && dec === sep) {
            problems.push({
                property: "decimalSeparator",
                severity: "error",
                message: "The decimal separator and the field separator are the same. Change one of them."
            });
        }
    }
    return problems;
}
