import { check, getPreview, getProperties, previewText, Properties } from "../RelatedList.editorConfig";
import {
    check as checkLoader,
    getPreview as getLoaderPreview,
    getProperties as getLoaderProperties,
    previewLabel
} from "../RelatedListLoader.editorConfig";

function groups(keys: string[]): Properties {
    return [{ caption: "All", properties: keys.map(key => ({ key, caption: key })) }];
}
const visible = (props: Properties): string[] => (props[0].properties ?? []).map(p => p.key);

const cell = {
    loaderName: "default",
    rowObject: { type: "context" },
    rowKey: "",
    display: "text",
    separator: ", ",
    maxItems: 0,
    loaderWait: 1500
} as never;

const loader = {
    loaderName: "default",
    linkType: "association",
    parentAssociation: "Mod.Child_Parent",
    parentOptions: {},
    parentKey: "",
    captionType: "attribute",
    captionAttribute: "Mod.Child.Name",
    captionExpression: "",
    sortAttribute: "",
    maxChildren: 2000,
    debounce: 50
} as never;

const over = <T = never>(base: unknown, change: Record<string, unknown>): T =>
    ({ ...(base as object), ...change } as T);

describe("Related List editor config", () => {
    it("has no problem for a complete setup", () => {
        expect(check(cell)).toEqual([]);
    });

    it("reports an empty loader name", () => {
        expect(check(over(cell, { loaderName: "  " })).map(p => p.property)).toEqual(["loaderName"]);
    });

    it("reports a cell without Row object and Row key, and warns when both are set", () => {
        expect(check(over(cell, { rowObject: null })).map(p => p.property)).toEqual(["rowKey"]);
        const both = check(over(cell, { rowKey: "$currentObject/Code" }));
        expect(both).toHaveLength(1);
        expect(both[0].severity).toBe("warning");
    });

    it("rejects negative numbers", () => {
        expect(check(over(cell, { maxItems: -1, loaderWait: -5 })).map(p => p.property)).toEqual([
            "maxItems",
            "loaderWait"
        ]);
    });

    it("hides what the display does not use", () => {
        const keys = ["separator", "labelStyle", "ariaLabel", "moreText"];
        expect(visible(getProperties(over(cell, { display: "text" }), groups(keys)))).toEqual(["separator"]);
        expect(visible(getProperties(over(cell, { display: "labels", maxItems: 3 }), groups(keys)))).toEqual([
            "labelStyle",
            "ariaLabel",
            "moreText"
        ]);
    });

    it("previews sample captions", () => {
        expect(previewText(over(cell, { display: "text", separator: " / " }))).toBe("Item one / Item two / Item three");
        expect(previewText(over(cell, { display: "labels" }))).toContain("|");
        expect(getPreview(cell).type).toBe("Container");
    });
});

describe("Related List Loader editor config", () => {
    it("has no problem for a complete setup", () => {
        expect(checkLoader(loader)).toEqual([]);
    });

    it("reports an empty loader name, missing link and missing caption", () => {
        const bad = over(loader, { loaderName: "", parentAssociation: "", captionAttribute: "" });
        expect(checkLoader(bad).map(p => p.property)).toEqual(["loaderName", "parentAssociation", "captionAttribute"]);
    });

    it("asks for the key attribute in attribute mode and the expression in expression mode", () => {
        const bad = over(loader, { linkType: "attribute", captionType: "expression" });
        expect(checkLoader(bad).map(p => p.property)).toEqual(["parentKey", "captionExpression"]);
    });

    it("asks for Row options in association mode, because Studio Pro requires it", () => {
        const problems = checkLoader(over(loader, { parentOptions: null }));
        expect(problems).toHaveLength(1);
        expect(problems[0]).toMatchObject({ property: "parentOptions", severity: "error" });
    });

    it("rejects an impossible limit and a negative debounce", () => {
        expect(checkLoader(over(loader, { maxChildren: 0, debounce: -1 })).map(p => p.property)).toEqual([
            "maxChildren",
            "debounce"
        ]);
    });

    it("hides the properties of the other link and caption type", () => {
        const keys = [
            "parentAssociation",
            "parentOptions",
            "parentKey",
            "captionAttribute",
            "captionExpression",
            "sortDirection"
        ];
        expect(visible(getLoaderProperties(loader, groups(keys)))).toEqual([
            "parentAssociation",
            "parentOptions",
            "captionAttribute"
        ]);
        const other = over(loader, {
            linkType: "attribute",
            captionType: "expression",
            sortAttribute: "Mod.Child.Name"
        });
        expect(visible(getLoaderProperties(other, groups(keys)))).toEqual([
            "parentKey",
            "captionExpression",
            "sortDirection"
        ]);
    });

    it("has a preview that says it shows nothing at runtime", () => {
        expect(previewLabel(loader)).toContain("shows nothing at runtime");
        expect(getLoaderPreview(loader).type).toBe("Container");
    });
});
