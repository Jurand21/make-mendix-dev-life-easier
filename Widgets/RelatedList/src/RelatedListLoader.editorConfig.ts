import { RelatedListLoaderPreviewProps } from "../typings/RelatedListLoaderProps";
import type { PreviewProps, Problem, Properties } from "./RelatedList.editorConfig";

export type { PreviewProps, Problem, Properties };

type Group = { properties?: Array<{ key: string }>; propertyGroups?: Group[] };

/** Removes the properties with these keys from the dialog. */
function hideProperties(groups: Properties, keys: string[]): void {
    const visit = (group: Group): void => {
        if (group.properties) {
            group.properties = group.properties.filter(p => !keys.includes(p.key));
        }
        group.propertyGroups?.forEach(visit);
    };
    (groups as Group[]).forEach(visit);
}

/** Shows only the settings of the chosen link type and caption type. */
export function getProperties(values: RelatedListLoaderPreviewProps, defaultProperties: Properties): Properties {
    if (values.linkType === "attribute") {
        hideProperties(defaultProperties, ["parentAssociation", "parentOptions"]);
    } else {
        hideProperties(defaultProperties, ["parentKey"]);
    }
    if (values.captionType === "expression") {
        hideProperties(defaultProperties, ["captionAttribute"]);
    } else {
        hideProperties(defaultProperties, ["captionExpression"]);
    }
    if (!values.sortAttribute) {
        hideProperties(defaultProperties, ["sortDirection"]);
    }
    return defaultProperties;
}

/** Finds missing or wrong settings. Studio Pro shows them in the Errors pane. */
export function check(values: RelatedListLoaderPreviewProps): Problem[] {
    const problems: Problem[] = [];
    if (!values.loaderName || values.loaderName.trim() === "") {
        problems.push({
            property: "loaderName",
            severity: "error",
            message: "Enter a loader name. The Related List widgets use it to find this loader."
        });
    }
    if (values.linkType === "attribute") {
        if (!values.parentKey) {
            problems.push({
                property: "parentKey",
                severity: "error",
                message: "Select the Key attribute that holds the value of the row."
            });
        }
    } else {
        if (!values.parentAssociation) {
            problems.push({
                property: "parentAssociation",
                severity: "error",
                message: "Select the Association from a related object to its row."
            });
        }
        if (!values.parentOptions) {
            problems.push({
                property: "parentOptions",
                severity: "error",
                message:
                    "Select Row options: the same entity and XPath as the grid rows. The loader reads them once (Maximum rows)."
            });
        }
    }
    if (values.captionType === "expression") {
        if (!values.captionExpression) {
            problems.push({
                property: "captionExpression",
                severity: "error",
                message: "Enter the Caption expression."
            });
        }
    } else if (!values.captionAttribute) {
        problems.push({
            property: "captionAttribute",
            severity: "error",
            message: "Select the Caption attribute."
        });
    }
    if ((values.maxChildren ?? 1) < 1) {
        problems.push({ property: "maxChildren", severity: "error", message: "Maximum objects must be at least 1." });
    }
    if ((values.debounce ?? 0) < 0) {
        problems.push({ property: "debounce", severity: "error", message: "Debounce cannot be negative." });
    }
    return problems;
}

export function previewLabel(values: RelatedListLoaderPreviewProps): string {
    return `Related List Loader "${values.loaderName || "?"}" (shows nothing at runtime)`;
}

/** What Structure mode shows. */
export function getPreview(values: RelatedListLoaderPreviewProps): PreviewProps {
    return {
        type: "Container",
        padding: 4,
        borders: true,
        children: [{ type: "Text", content: previewLabel(values), fontColor: "#5b6270" }]
    };
}
