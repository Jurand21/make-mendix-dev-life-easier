import { RelatedListPreviewProps } from "../typings/RelatedListProps";

// Shapes that Studio Pro uses for the properties dialog, the error messages and the preview.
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

/** Removes the properties with these keys from the dialog. */
function hideProperties(groups: Properties, keys: string[]): void {
    const visit = (group: PropertyGroup): void => {
        if (group.properties) {
            group.properties = group.properties.filter(p => !keys.includes(p.key));
        }
        group.propertyGroups?.forEach(visit);
    };
    groups.forEach(visit);
}

/** Hides the settings that do nothing with the current choices. */
export function getProperties(values: RelatedListPreviewProps, defaultProperties: Properties): Properties {
    if (values.display === "labels") {
        hideProperties(defaultProperties, ["separator"]);
    } else {
        hideProperties(defaultProperties, ["labelStyle", "ariaLabel"]);
    }
    if (!values.maxItems || values.maxItems <= 0) {
        hideProperties(defaultProperties, ["moreText"]);
    }
    return defaultProperties;
}

/** Finds wrong settings. Studio Pro shows them in the Errors pane. */
export function check(values: RelatedListPreviewProps): Problem[] {
    const problems: Problem[] = [];
    if (!values.loaderName || values.loaderName.trim() === "") {
        problems.push({
            property: "loaderName",
            severity: "error",
            message: "Enter the name of the Related List Loader on this page."
        });
    }
    if (!values.rowObject && !values.rowKey) {
        problems.push({
            property: "rowKey",
            severity: "error",
            message:
                "Set the Row object (loader links over an association) or the Row key (loader links over an attribute)."
        });
    }
    if (values.rowObject && values.rowKey) {
        problems.push({
            property: "rowKey",
            severity: "warning",
            message:
                "Row object and Row key are both set. The Row key is used. Clear the one the loader does not link over."
        });
    }
    if ((values.maxItems ?? 0) < 0) {
        problems.push({ property: "maxItems", severity: "error", message: "Maximum items cannot be negative." });
    }
    if ((values.loaderWait ?? 0) < 0) {
        problems.push({ property: "loaderWait", severity: "error", message: "Loader wait cannot be negative." });
    }
    return problems;
}

// Sample items: there is no real data in the page editor.
const SAMPLE = ["Item one", "Item two", "Item three"];

export function previewText(values: RelatedListPreviewProps): string {
    if (values.display === "labels") {
        return SAMPLE.join(" | ");
    }
    return SAMPLE.join(values.separator);
}

/** What Structure mode shows. */
export function getPreview(values: RelatedListPreviewProps): PreviewProps {
    return {
        type: "Container",
        padding: 2,
        children: [{ type: "Text", content: previewText(values), fontColor: "#5b6270" }]
    };
}
