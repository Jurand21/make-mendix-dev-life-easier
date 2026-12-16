import { check, getPreview, getProperties, Properties } from "../EnhancedComboBox.editorConfig";

const ALL_KEYS = [
    "source",
    "reference",
    "optionsSource",
    "itemSelection",
    "enumAttribute",
    "booleanAttribute",
    "staticAttribute",
    "staticValues",
    "captionType",
    "optionCaptionAttribute",
    "optionCaption",
    "customContentType",
    "customContent",
    "targetAttribute",
    "valueAttribute",
    "clearable",
    "customEditability",
    "customEditabilityExpression",
    "filterType",
    "fuzziness",
    "optionSearchText",
    "highlightMatches",
    "maxResults",
    "searchAttributes",
    "serverTokenLength",
    "diacriticVariants",
    "filterDebounce",
    "onFilterInputAction",
    "loadingMode",
    "maxLoaded",
    "pageSize",
    "loadingType",
    "loadingText",
    "moreResultsText",
    "selectionMethod",
    "selectedItemsStyle",
    "selectAllButton",
    "selectedItemsSorting",
    "onSelectionAction"
];

/** Mimics what Studio Pro passes: flat properties plus an object list whose rows carry their own groups. */
function groups(): Properties {
    return [
        {
            caption: "All",
            properties: ALL_KEYS.map(key =>
                key === "staticValues"
                    ? {
                          key,
                          caption: key,
                          objectHeaders: ["Value"],
                          objects: [
                              {
                                  properties: [
                                      {
                                          caption: "Static value",
                                          properties: ["staticValue", "staticCaption", "staticCustomContent"].map(
                                              k => ({
                                                  key: k,
                                                  caption: k
                                              })
                                          )
                                      }
                                  ]
                              }
                          ]
                      }
                    : { key, caption: key }
            )
        }
    ];
}

function visible(props: Properties): string[] {
    return (props[0].properties ?? []).map(p => p.key);
}

function rowKeys(props: Properties): string[] {
    const staticValues = (props[0].properties ?? []).find(p => p.key === "staticValues");
    return (staticValues?.objects ?? []).flatMap(o => o.properties.flatMap(g => (g.properties ?? []).map(p => p.key)));
}

const base = {
    source: "association",
    itemSelection: "None",
    captionType: "expression",
    optionCaption: "x",
    loadingMode: "auto",
    filterType: "fuzzy",
    customContentType: "no",
    selectionMethod: "checkbox",
    selectAllButton: false,
    pageSize: 100,
    serverTokenLength: 3,
    filterDebounce: 200,
    maxResults: 50,
    maxLoaded: 1000
};

const SERVER = ["searchAttributes", "serverTokenLength", "diacriticVariants", "pageSize", "moreResultsText"];
const LIST_ONLY = [
    "optionsSource",
    "captionType",
    "optionCaption",
    "optionCaptionAttribute",
    "optionSearchText",
    "customContent",
    "loadingMode",
    "maxLoaded",
    ...SERVER,
    "loadingType",
    "loadingText",
    "selectionMethod",
    "selectedItemsStyle",
    "selectAllButton",
    "selectedItemsSorting",
    "targetAttribute",
    "valueAttribute"
];

describe("editorConfig boolean source", () => {
    const keys = visible(getProperties({ ...base, source: "boolean" } as never, groups()));

    it("shows the Boolean attribute and hides the other value attributes", () => {
        expect(keys).toContain("booleanAttribute");
        expect(keys).not.toEqual(expect.arrayContaining(["enumAttribute"]));
        expect(keys).not.toContain("staticAttribute");
        expect(keys).not.toContain("staticValues");
        expect(keys).not.toContain("reference");
    });

    it("hides everything about data sources, custom content, multiple selection and clearing", () => {
        for (const key of [...LIST_ONLY, "customContentType", "clearable", "itemSelection"]) {
            expect(keys).not.toContain(key);
        }
    });

    it("keeps the matching and event properties", () => {
        expect(keys).toEqual(
            expect.arrayContaining(["filterType", "fuzziness", "highlightMatches", "maxResults", "onFilterInputAction"])
        );
    });

    it("only needs the Boolean attribute", () => {
        expect(check({ ...base, source: "boolean" } as never).map(e => e.property)).toEqual(["booleanAttribute"]);
        expect(check({ ...base, source: "boolean", booleanAttribute: "a" } as never)).toEqual([]);
    });
});

describe("editorConfig static source", () => {
    const staticBase = { ...base, source: "static", staticAttribute: "a" };

    it("shows the static attribute, values and the custom content type", () => {
        const keys = visible(getProperties(staticBase as never, groups()));
        expect(keys).toEqual(
            expect.arrayContaining(["staticAttribute", "staticValues", "customContentType", "clearable"])
        );
        expect(keys).not.toContain("enumAttribute");
        expect(keys).not.toContain("booleanAttribute");
        for (const key of LIST_ONLY) {
            expect(keys).not.toContain(key);
        }
    });

    it("hides the content of the rows (inside the object list) when custom content is No", () => {
        const hidden = getProperties(staticBase as never, groups());
        expect(rowKeys(hidden)).toEqual(["staticValue", "staticCaption"]);
        const shown = getProperties({ ...staticBase, customContentType: "yes" } as never, groups());
        expect(rowKeys(shown)).toEqual(["staticValue", "staticCaption", "staticCustomContent"]);
    });

    it("reports a missing attribute, an empty list, empty and duplicate values and empty captions", () => {
        const widgets = { widgetCount: 0, renderer: () => null };
        expect(check({ ...base, source: "static", staticValues: [] } as never).map(e => e.property)).toEqual([
            "staticAttribute",
            "staticValues"
        ]);
        const messages = check({
            ...staticBase,
            staticValues: [
                { staticValue: "'a'", staticCaption: "A", staticCustomContent: widgets },
                { staticValue: "'a'", staticCaption: "A again", staticCustomContent: widgets },
                { staticValue: "", staticCaption: "", staticCustomContent: widgets }
            ]
        } as never).map(e => e.message);
        expect(messages).toEqual([
            "Static value 2 repeats the value 'a'. Every value must be unique.",
            "Static value 3 has no value expression.",
            "Static value 3 has no caption."
        ]);
    });

    it("accepts a valid list and asks for custom content only when it is turned on", () => {
        const rows = [
            { staticValue: "'a'", staticCaption: "A", staticCustomContent: { widgetCount: 0, renderer: () => null } }
        ];
        expect(check({ ...staticBase, staticValues: rows } as never)).toEqual([]);
        expect(check({ ...staticBase, staticValues: rows, customContentType: "listItem" } as never)).toHaveLength(1);
        const withWidgets = [{ ...rows[0], staticCustomContent: { widgetCount: 2, renderer: () => null } }];
        expect(check({ ...staticBase, staticValues: withWidgets, customContentType: "yes" } as never)).toEqual([]);
    });
});

describe("editorConfig custom content", () => {
    it("shows the widgets for association and database only when custom content is on", () => {
        for (const source of ["association", "database"]) {
            const off = visible(getProperties({ ...base, source, itemSelection: "Single" } as never, groups()));
            expect(off).toContain("customContentType");
            expect(off).not.toContain("customContent");
            const on = visible(
                getProperties(
                    { ...base, source, itemSelection: "Single", customContentType: "listItem" } as never,
                    groups()
                )
            );
            expect(on).toContain("customContent");
        }
    });

    it("is not available for enumeration", () => {
        const keys = visible(
            getProperties({ ...base, source: "enumeration", customContentType: "yes" } as never, groups())
        );
        expect(keys).not.toContain("customContentType");
        expect(keys).not.toContain("customContent");
    });

    it("requires widgets in the custom content of a list source", () => {
        const withoutWidgets = check({
            ...base,
            optionsSource: "ds",
            reference: "r",
            customContentType: "yes",
            customContent: { widgetCount: 0, renderer: () => null }
        } as never);
        expect(withoutWidgets.map(e => e.property)).toEqual(["customContent"]);
        expect(
            check({
                ...base,
                optionsSource: "ds",
                reference: "r",
                customContentType: "yes",
                customContent: { widgetCount: 1, renderer: () => null }
            } as never)
        ).toEqual([]);
    });
});

describe("editorConfig filter type", () => {
    const dbBase = { ...base, source: "association", loadingMode: "server", onFilterInputAction: null };

    it("fuzzy shows the fuzziness and the server search settings", () => {
        const keys = visible(getProperties(dbBase as never, groups()));
        expect(keys).toEqual(
            expect.arrayContaining(["fuzziness", "searchAttributes", "filterDebounce", "highlightMatches"])
        );
    });

    it("contains and starts with hide only the fuzziness", () => {
        for (const filterType of ["contains", "startsWith"]) {
            const keys = visible(getProperties({ ...dbBase, filterType } as never, groups()));
            expect(keys).not.toContain("fuzziness");
            expect(keys).toEqual(expect.arrayContaining(["searchAttributes", "serverTokenLength", "highlightMatches"]));
        }
    });

    it("none hides everything about typing and searching but keeps paging", () => {
        const keys = visible(getProperties({ ...dbBase, filterType: "none" } as never, groups()));
        for (const key of [
            "fuzziness",
            "optionSearchText",
            "highlightMatches",
            "searchAttributes",
            "serverTokenLength",
            "diacriticVariants",
            "filterDebounce",
            "onFilterInputAction",
            "moreResultsText"
        ]) {
            expect(keys).not.toContain(key);
        }
        expect(keys).toEqual(expect.arrayContaining(["pageSize", "loadingMode", "maxResults", "loadingType"]));
    });

    it("shows the search delay in client mode only when the filter input action is used", () => {
        const client = { ...base, loadingMode: "client" };
        expect(visible(getProperties(client as never, groups()))).not.toContain("filterDebounce");
        expect(visible(getProperties({ ...client, onFilterInputAction: {} } as never, groups()))).toContain(
            "filterDebounce"
        );
    });

    it("does not demand search attributes or a server word length for filter type none", () => {
        const none = {
            ...base,
            optionsSource: "ds",
            reference: "r",
            loadingMode: "server",
            serverTokenLength: -1,
            searchAttributes: []
        };
        expect(check(none as never).map(e => e.property)).toEqual(["searchAttributes", "serverTokenLength"]);
        expect(check({ ...none, filterType: "none" } as never)).toEqual([]);
    });
});

describe("editorConfig preview", () => {
    it("shows the static captions and the Boolean hint", () => {
        const text = (values: object): string[] =>
            (
                (getPreview({ placeholder: "", ...values } as never) as { children: Array<{ content: string }> })
                    .children ?? []
            ).map(c => c.content);
        expect(text({ source: "boolean" })).toEqual(["Search...", "Boolean: true / false"]);
        expect(
            text({
                source: "static",
                staticValues: ["A", "B", "C", "D", "E"].map(c => ({ staticCaption: c }))
            })
        ).toEqual(["Search...", "Static: A, B, C, D, ..."]);
        expect(text({ source: "association" })).toEqual(["Search..."]);
    });
});
