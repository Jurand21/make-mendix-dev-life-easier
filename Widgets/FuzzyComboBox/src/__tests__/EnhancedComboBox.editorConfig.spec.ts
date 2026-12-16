import { check, getProperties, Properties } from "../EnhancedComboBox.editorConfig";

const MULTI = [
    "selectionMethod",
    "selectedItemsStyle",
    "selectAllButton",
    "selectAllButtonCaption",
    "selectedItemsSorting"
];

function groups(): Properties {
    const keys = [
        ...MULTI,
        "removeValueAriaLabel",
        "a11yNoOptionsSelected",
        "reference",
        "targetAttribute",
        "valueAttribute",
        "itemSelection"
    ];
    return [{ caption: "All", properties: keys.map(key => ({ key, caption: key })) }];
}

function visible(props: Properties): string[] {
    return (props[0].properties ?? []).map(p => p.key);
}

const base = {
    source: "association",
    itemSelection: "None",
    captionType: "expression",
    optionCaption: "x",
    loadingMode: "client",
    selectionMethod: "checkbox",
    selectAllButton: true,
    pageSize: 100,
    serverTokenLength: 3,
    filterDebounce: 200,
    maxResults: 50,
    maxLoaded: 1000
};

describe("editorConfig multiple selection", () => {
    it("shows the multiple selection properties for the association source", () => {
        const keys = visible(getProperties(base as never, groups()));
        expect(keys).toEqual(expect.arrayContaining([...MULTI, "removeValueAriaLabel", "a11yNoOptionsSelected"]));
    });

    it("hides them for an enumeration", () => {
        const keys = visible(getProperties({ ...base, source: "enumeration" } as never, groups()));
        expect(keys.filter(k => MULTI.includes(k) || k === "removeValueAriaLabel")).toEqual([]);
    });

    it("shows them for a database Multi selection and hides target and value", () => {
        const keys = visible(getProperties({ ...base, source: "database", itemSelection: "Multi" } as never, groups()));
        expect(keys).toContain("selectedItemsStyle");
        expect(keys).not.toContain("targetAttribute");
        expect(keys).not.toContain("valueAttribute");
    });

    it("hides them for a database Single selection", () => {
        const keys = visible(
            getProperties({ ...base, source: "database", itemSelection: "Single" } as never, groups())
        );
        expect(keys).not.toContain("selectAllButton");
    });

    it("hides the style for row click and the caption without select all", () => {
        const keys = visible(
            getProperties({ ...base, selectionMethod: "rowclick", selectAllButton: false } as never, groups())
        );
        expect(keys).not.toContain("selectedItemsStyle");
        expect(keys).not.toContain("selectAllButtonCaption");
    });

    it("reports a target or value attribute combined with a Multi selection", () => {
        const errors = check({
            ...base,
            source: "database",
            optionsSource: "ds",
            itemSelection: "Multi",
            targetAttribute: "t",
            valueAttribute: "v"
        } as never);
        expect(errors.map(e => e.message).join(" ")).toContain("Multi selection cannot be combined");
        expect(errors).toHaveLength(1);
    });

    it("accepts a database Multi selection without target", () => {
        expect(check({ ...base, source: "database", optionsSource: "ds", itemSelection: "Multi" } as never)).toEqual(
            []
        );
    });
});
