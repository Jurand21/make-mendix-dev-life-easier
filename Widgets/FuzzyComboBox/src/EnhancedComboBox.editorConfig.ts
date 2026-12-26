import { EnhancedComboBoxPreviewProps } from "../typings/EnhancedComboBoxProps";

export type Platform = "web" | "desktop";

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

type BaseProps = {
    type: "Image" | "Container" | "RowLayout" | "Text" | "DropZone" | "Selectable" | "Datasource";
    grow?: number;
};

type ContainerProps = BaseProps & {
    type: "Container" | "RowLayout";
    children: PreviewProps[];
    borders?: boolean;
    borderRadius?: number;
    backgroundColor?: string;
    borderWidth?: number;
    padding?: number;
};

type TextProps = BaseProps & {
    type: "Text";
    content: string;
    fontSize?: number;
    fontColor?: string;
    bold?: boolean;
    italic?: boolean;
};

export type PreviewProps = ContainerProps | TextProps;

/** Removes the properties with these keys from the dialog, also in nested groups. */
function hideProperties(groups: Properties, keys: string[]): void {
    const visit = (group: PropertyGroup): void => {
        if (group.properties) {
            group.properties = group.properties.filter(p => !keys.includes(p.key));
            // Object lists (static values): the rows carry their own property groups.
            group.properties.forEach(p => {
                p.objects?.forEach(o => o.properties?.forEach(visit));
                (p.properties as unknown as PropertyGroup[][] | undefined)?.forEach(list =>
                    Array.isArray(list) ? list.forEach(visit) : undefined
                );
            });
        }
        group.propertyGroups?.forEach(visit);
    };
    groups.forEach(visit);
}

const MULTI_KEYS = [
    "selectionMethod",
    "selectedItemsStyle",
    "selectAllButton",
    "selectAllButtonCaption",
    "selectedItemsSorting",
    "removeValueAriaLabel",
    "a11yNoOptionsSelected"
];

/** Properties that only make sense with a list data source (association and database). */
const LIST_KEYS = [
    "reference",
    "optionsSource",
    "itemSelection",
    "captionType",
    "optionCaptionAttribute",
    "optionCaption",
    "customContent",
    "optionSearchText",
    "targetAttribute",
    "valueAttribute",
    "customEditability",
    "customEditabilityExpression",
    "loadingMode",
    "searchAttributes",
    "serverTokenLength",
    "diacriticVariants",
    "pageSize",
    "maxLoaded",
    "moreResultsText",
    "loadingText",
    "loadingType",
    "onSelectionAction"
];

/** Server search settings: they apply to list sources in server or auto mode, and never to filter type None. */
const SERVER_SEARCH_KEYS = ["searchAttributes", "serverTokenLength", "diacriticVariants", "moreResultsText"];

/** Hides the settings that do nothing with the current choices. */
export function getProperties(values: EnhancedComboBoxPreviewProps, defaultProperties: Properties): Properties {
    const hide = new Set<string>();
    const add = (...keys: string[]): void => keys.forEach(k => hide.add(k));
    const source = values.source;
    const isList = source === "association" || source === "database";
    const filterType = values.filterType ?? "fuzzy";
    const customContentType = values.customContentType ?? "no";

    // Value attribute per source.
    if (source !== "enumeration") {
        add("enumAttribute");
    }
    if (source !== "boolean") {
        add("booleanAttribute");
    }
    if (source !== "static") {
        add("staticAttribute", "staticValues");
    }

    if (!isList) {
        // Enumeration, Boolean and static values have no data source: single selection, nothing to load or search.
        add(...LIST_KEYS, ...MULTI_KEYS);
        if (source !== "static") {
            add("customContentType");
        }
        if (source === "boolean") {
            add("clearable");
        }
    } else if (source === "association") {
        add("itemSelection", "targetAttribute", "valueAttribute", "customEditability", "customEditabilityExpression");
        add("onSelectionAction");
    } else {
        // Database
        add("reference");
        const isMulti = values.itemSelection === "Multi";
        if (isMulti) {
            // A Multi selection has no target: the selection is the value.
            add("targetAttribute", "valueAttribute");
        } else {
            add(...MULTI_KEYS);
        }
        const hasTarget = !isMulti && !!values.targetAttribute;
        if (hasTarget) {
            add("customEditability", "customEditabilityExpression");
        } else if (values.customEditability !== "conditionally") {
            add("customEditabilityExpression");
        }
    }

    if (isList) {
        add(values.captionType === "attribute" ? "optionCaption" : "optionCaptionAttribute");
        if (values.loadingMode === "client") {
            add("pageSize", ...SERVER_SEARCH_KEYS);
        }
    }

    // Custom content: the widgets are only needed when it is turned on. Static rows carry their own content.
    if (customContentType === "no") {
        add("customContent", "staticCustomContent");
    }

    // Filter type: None is a plain dropdown without typing, Contains and Starts with are not fuzzy.
    if (filterType === "none") {
        add("fuzziness", "optionSearchText", "highlightMatches", "onFilterInputAction", "filterDebounce");
        add(...SERVER_SEARCH_KEYS);
    } else {
        if (filterType !== "fuzzy") {
            add("fuzziness");
        }
        // The search delay is used by the server search and by the filter input action.
        const serverSearch = isList && values.loadingMode !== "client";
        if (!serverSearch && !values.onFilterInputAction) {
            add("filterDebounce");
        }
    }

    hideProperties(defaultProperties, [...hide]);
    return finishCommon(values, defaultProperties);
}

function finishCommon(values: EnhancedComboBoxPreviewProps, defaultProperties: Properties): Properties {
    // The editor cannot see whether the association is a reference set, so the group stays visible for the
    // association source (the descriptions say it applies to reference sets only).
    if (values.selectionMethod === "rowclick") {
        hideProperties(defaultProperties, ["selectedItemsStyle"]);
    }
    if (!values.selectAllButton) {
        hideProperties(defaultProperties, ["selectAllButtonCaption"]);
    }
    if (!values.showFooter) {
        hideProperties(defaultProperties, ["menuFooterContent"]);
    }
    return defaultProperties;
}

/** Finds missing or wrong settings. Studio Pro shows them in the Errors pane. */
export function check(values: EnhancedComboBoxPreviewProps): Problem[] {
    const errors: Problem[] = [];
    const filterType = values.filterType ?? "fuzzy";
    const customContentType = values.customContentType ?? "no";
    const isList = values.source === "association" || values.source === "database";
    const captionMissing = (): void => {
        if (values.captionType === "attribute") {
            if (!values.optionCaptionAttribute) {
                errors.push({
                    property: "optionCaptionAttribute",
                    message: "Select the attribute that is shown as the option caption."
                });
            }
        } else if (!values.optionCaption) {
            errors.push({ property: "optionCaption", message: "Provide an expression for the option caption." });
        }
    };
    const customContentMissing = (): void => {
        if (customContentType !== "no" && (!values.customContent || values.customContent.widgetCount === 0)) {
            errors.push({
                property: "customContent",
                message: "Place at least one widget in the custom content, or set custom content to No."
            });
        }
    };
    if (values.source === "association") {
        if (!values.reference) {
            errors.push({ property: "reference", message: "Select the association that stores the selected object." });
        }
        if (!values.optionsSource) {
            errors.push({ property: "optionsSource", message: "Select the data source with the selectable objects." });
        }
        captionMissing();
        customContentMissing();
    } else if (values.source === "database") {
        if (!values.optionsSource) {
            errors.push({ property: "optionsSource", message: "Select the data source with the selectable objects." });
        }
        captionMissing();
        customContentMissing();
        if (values.itemSelection === "Multi" && (values.targetAttribute || values.valueAttribute)) {
            errors.push({
                property: values.targetAttribute ? "targetAttribute" : "valueAttribute",
                message:
                    "A Multi selection cannot be combined with a target or value attribute. Clear both, or use a Single selection."
            });
        }
        const multi = values.itemSelection === "Multi";
        if (!multi && values.targetAttribute && !values.valueAttribute) {
            errors.push({
                property: "valueAttribute",
                message: "Select the value attribute that is written to the target attribute."
            });
        }
        if (!multi && values.valueAttribute && !values.targetAttribute) {
            errors.push({
                property: "targetAttribute",
                message: "Select the target attribute, or clear the value attribute to use the selection only."
            });
        }
        if (!values.targetAttribute && !values.valueAttribute && values.itemSelection === "None") {
            errors.push({
                property: "itemSelection",
                message: "Select a selection (listen to widget), or set the value and target attributes."
            });
        }
        // The attribute types are not part of the preview values, so a type mismatch is reported at runtime.
    } else if (values.source === "boolean") {
        if (!values.booleanAttribute) {
            errors.push({ property: "booleanAttribute", message: "Select the Boolean attribute." });
        }
    } else if (values.source === "static") {
        if (!values.staticAttribute) {
            errors.push({ property: "staticAttribute", message: "Select the attribute that stores the static value." });
        }
        const rows = values.staticValues ?? [];
        if (rows.length === 0) {
            errors.push({ property: "staticValues", message: "Add at least one static value." });
        }
        const seen = new Set<string>();
        rows.forEach((row, index) => {
            const value = (row.staticValue ?? "").trim();
            if (value === "") {
                errors.push({
                    property: "staticValues",
                    message: `Static value ${index + 1} has no value expression.`
                });
            } else if (seen.has(value)) {
                errors.push({
                    property: "staticValues",
                    message: `Static value ${index + 1} repeats the value ${value}. Every value must be unique.`
                });
            }
            seen.add(value);
            if ((row.staticCaption ?? "").trim() === "") {
                errors.push({ property: "staticValues", message: `Static value ${index + 1} has no caption.` });
            }
        });
        if (
            customContentType !== "no" &&
            rows.length > 0 &&
            rows.every(r => !r.staticCustomContent || r.staticCustomContent.widgetCount === 0)
        ) {
            errors.push({
                property: "staticValues",
                message:
                    "Place widgets in the custom content of at least one static value, or set custom content to No."
            });
        }
    } else if (!values.enumAttribute) {
        errors.push({ property: "enumAttribute", message: "Select the enumeration attribute." });
    }
    if (isList && filterType !== "none") {
        if (
            values.loadingMode === "server" &&
            values.captionType === "expression" &&
            (!values.searchAttributes || values.searchAttributes.every(a => !a.attribute))
        ) {
            errors.push({
                property: "searchAttributes",
                message: "Server mode with an expression caption needs at least one search attribute."
            });
        }
        if (values.serverTokenLength === null || values.serverTokenLength < 0) {
            errors.push({ property: "serverTokenLength", message: "Server word length cannot be negative." });
        }
    }
    if (isList) {
        if (values.pageSize === null || values.pageSize < 1) {
            errors.push({ property: "pageSize", message: "Page size must be at least 1." });
        }
        if (values.maxLoaded === null || values.maxLoaded <= 0) {
            errors.push({ property: "maxLoaded", message: "Max loaded options must be greater than 0." });
        }
    }
    if (filterType !== "none" && (values.filterDebounce === null || values.filterDebounce < 0)) {
        errors.push({ property: "filterDebounce", message: "Search delay cannot be negative." });
    }
    if (values.maxResults === null || values.maxResults <= 0) {
        errors.push({ property: "maxResults", message: "Max results must be greater than 0." });
    }
    return errors;
}

/** One grey line under the placeholder that tells what the widget offers (static and Boolean sources). */
export function previewInfo(values: EnhancedComboBoxPreviewProps): string | undefined {
    if (values.source === "boolean") {
        return "Boolean: true / false";
    }
    if (values.source === "static") {
        const captions = (values.staticValues ?? []).map(r => r.staticCaption?.trim()).filter(Boolean);
        if (captions.length === 0) {
            return undefined;
        }
        const shown = captions.slice(0, 4).join(", ");
        return `Static: ${shown}${captions.length > 4 ? ", ..." : ""}`;
    }
    return undefined;
}

/** What Structure mode shows. */
export function getPreview(values: EnhancedComboBoxPreviewProps): PreviewProps {
    const placeholder = values.placeholder?.trim() || "Search...";
    const info = previewInfo(values);
    return {
        type: "Container",
        borders: true,
        borderRadius: 4,
        padding: 6,
        children: [
            { type: "Text", content: placeholder, fontColor: "#9a9a9a" },
            ...(info
                ? [{ type: "Text" as const, content: info, fontColor: "#9a9a9a", fontSize: 10, italic: true }]
                : [])
        ]
    };
}
