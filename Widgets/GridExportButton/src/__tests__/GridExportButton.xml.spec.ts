import * as fs from "fs";
import * as path from "path";

// eslint-disable-next-line no-undef
const root = path.resolve(__dirname, "../..");

function parse(file: string): Document {
    return new DOMParser().parseFromString(fs.readFileSync(file, "utf8"), "application/xml");
}

function children(el: Element, name: string): Element[] {
    return Array.from(el.children).filter(c => c.localName === name);
}

const doc = parse(path.join(root, "src", "GridExportButton.xml"));
const all = Array.from(doc.getElementsByTagName("property"));

function tabs(): Array<{ caption: string; groups: Array<{ caption: string; keys: string[] }> }> {
    const properties = children(doc.documentElement, "properties")[0];
    return children(properties, "propertyGroup").map(tab => ({
        caption: tab.getAttribute("caption") ?? "",
        groups: children(tab, "propertyGroup").map(g => ({
            caption: g.getAttribute("caption") ?? "",
            keys: Array.from(g.children)
                .filter(c => c.localName === "property" || c.localName === "systemProperty")
                .map(c => c.getAttribute("key") ?? "")
        }))
    }));
}

describe("GridExportButton.xml", () => {
    it("is well-formed with the expected widget id", () => {
        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        expect(doc.documentElement.getAttribute("id")).toBe("mxdevease.gridexportbutton.GridExportButton");
    });

    it("validates against mendix/custom_widget.xsd structure: known property types only", () => {
        const xsd = fs.readFileSync(path.join(root, "node_modules", "mendix", "custom_widget.xsd"), "utf8");
        for (const type of new Set(all.map(p => p.getAttribute("type")))) {
            expect(xsd).toContain(`"${type}"`);
        }
        expect(doc.documentElement.getAttribute("xsi:schemaLocation")).toContain("custom_widget.xsd");
    });

    it("has the tabs General, CSV, Excel, Columns, Events and Accessibility", () => {
        expect(tabs().map(t => t.caption)).toEqual(["General", "CSV", "Excel", "Columns", "Events", "Accessibility"]);
        expect(tabs().every(t => t.groups.length > 0)).toBe(true);
    });

    it("uses every property key exactly once", () => {
        const keys = tabs().flatMap(t => t.groups.flatMap(g => g.keys));
        expect(new Set(keys).size).toBe(keys.length);
        expect(keys).toContain("Visibility");
    });

    it("has the enumeration keys and defaults the page JSON relies on", () => {
        const enums = Object.fromEntries(
            all
                .filter(p => p.getAttribute("type") === "enumeration")
                .map(p => [
                    p.getAttribute("key"),
                    {
                        def: p.getAttribute("defaultValue"),
                        values: Array.from(p.getElementsByTagName("enumerationValue")).map(e => e.getAttribute("key"))
                    }
                ])
        );
        expect(enums).toEqual({
            format: { def: "csv", values: ["csv", "xlsx"] },
            buttonStyle: { def: "default", values: ["default", "primary", "success", "info", "warning", "danger"] },
            separator: { def: "semicolon", values: ["semicolon", "comma", "tab", "pipe"] },
            encoding: { def: "utf8bom", values: ["utf8bom", "utf8", "utf16le"] },
            quoteMode: { def: "minimal", values: ["minimal", "all"] },
            decimalSeparator: { def: "auto", values: ["auto", "dot", "comma"] }
        });
    });

    it("has one-line texts and a description ending in a full stop on every property", () => {
        for (const tag of ["description", "caption", "translation", "enumerationValue"]) {
            for (const el of Array.from(doc.getElementsByTagName(tag))) {
                const t = el.textContent ?? "";
                expect(/[\r\n\t]/.test(t) || t !== t.trim()).toBe(false);
            }
        }
        for (const p of all) {
            expect(children(p, "description")[0]?.textContent ?? "").toMatch(/[.)]$/);
        }
    });

    it("only makes an expression with assignableTo required when its target attribute is required (Studio Pro rule)", () => {
        const byKey = new Map(all.map(p => [p.getAttribute("key"), p]));
        const required = (p: Element | undefined): boolean => p?.getAttribute("required") !== "false";
        const problems: string[] = [];
        for (const prop of all) {
            const target = children(prop, "returnType")[0]?.getAttribute("assignableTo");
            if (target && required(prop) && !required(byKey.get(target.replace(/^(\.\.\/)+/, "")))) {
                problems.push(`${prop.getAttribute("key")} -> ${target}`);
            }
        }
        expect(problems).toEqual([]);
        // the widget has no expression with assignableTo today; the rule is checked on a sample document too
        const sample = new DOMParser().parseFromString(
            `<properties><property key="a" type="attribute"><caption>a</caption><description>d.</description></property>` +
                `<property key="b" type="expression" required="false"><returnType assignableTo="a"/></property>` +
                `<property key="c" type="attribute" required="false"/>` +
                `<property key="d" type="expression"><returnType assignableTo="c"/></property></properties>`,
            "application/xml"
        );
        const props = Array.from(sample.getElementsByTagName("property"));
        const map = new Map(props.map(p => [p.getAttribute("key"), p]));
        const bad = props.filter(p => {
            const t = p.getElementsByTagName("returnType")[0]?.getAttribute("assignableTo");
            return t && required(p) && !required(map.get(t));
        });
        expect(bad.map(p => p.getAttribute("key"))).toEqual(["d"]);
    });

    it("package.xml lists the widget and the output folder", () => {
        const pkg = parse(path.join(root, "src", "package.xml"));
        expect(Array.from(pkg.getElementsByTagName("widgetFile")).map(e => e.getAttribute("path"))).toEqual([
            "GridExportButton.xml"
        ]);
        expect(Array.from(pkg.getElementsByTagName("file")).map(e => e.getAttribute("path"))).toEqual([
            "mxdevease/gridexportbutton"
        ]);
    });
});
