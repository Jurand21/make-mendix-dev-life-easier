import * as fs from "fs";
import * as path from "path";

// eslint-disable-next-line no-undef
const root = path.resolve(__dirname, "../..");
const layoutPath = path.join(root, "docs", "PROPERTIES-LAYOUT.md");

function parse(file: string): Document {
    return new DOMParser().parseFromString(fs.readFileSync(file, "utf8"), "application/xml");
}

function children(el: Element, name: string): Element[] {
    return Array.from(el.children).filter(c => c.localName === name);
}

interface Group {
    caption: string;
    keys: string[];
}
interface Tab {
    caption: string;
    groups: Group[];
}

/** Tabs (top-level groups) with their nested groups and the keys in XML order. */
function readTabs(doc: Document): Tab[] {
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

/** The "Target layout" of one widget section of docs/PROPERTIES-LAYOUT.md. */
function readLayout(widgetHeading: string): Tab[] {
    const text = fs.readFileSync(layoutPath, "utf8");
    const start = text.indexOf(`\n## ${widgetHeading}\n`);
    expect(start).toBeGreaterThan(-1);
    const rest = text.slice(start + 1);
    const end = rest.indexOf("\n## ", 3);
    const section = rest.slice(0, end === -1 ? undefined : end);
    const layout = section.slice(section.indexOf("### Target layout"), section.indexOf("### One-line descriptions"));
    const tabs: Tab[] = [];
    for (const line of layout.split(/\r?\n/)) {
        const tab = /^\*\*(.+?)\*\*\s*\(tab/.exec(line);
        if (tab) {
            tabs.push({ caption: tab[1], groups: [] });
            continue;
        }
        const group = /^- ([^:]+):(.*)$/.exec(line);
        if (group && tabs.length > 0) {
            const keys = Array.from(group[2].matchAll(/`([A-Za-z0-9]+)`/g)).map(m => m[1]);
            tabs[tabs.length - 1].groups.push({ caption: group[1].trim(), keys });
        }
    }
    return tabs;
}

function texts(document: Document): Array<{ where: string; text: string }> {
    const result: Array<{ where: string; text: string }> = [];
    for (const tag of ["description", "caption", "translation", "enumerationValue", "name"]) {
        for (const el of Array.from(document.getElementsByTagName(tag))) {
            const owner =
                el.parentElement?.getAttribute("key") ?? el.parentElement?.getAttribute("caption") ?? "widget";
            result.push({ where: `${tag} of ${owner}`, text: el.textContent ?? "" });
        }
    }
    return result;
}

const widgets = [
    {
        file: "RelatedListLoader",
        id: "mxdevease.relatedlist.RelatedListLoader",
        heading: "Related List Loader",
        tabs: ["General", "Events", "Advanced"],
        system: []
    },
    {
        file: "RelatedList",
        id: "mxdevease.relatedlist.RelatedList",
        heading: "Related List",
        tabs: ["General", "Display", "Accessibility", "Advanced"],
        system: ["Visibility"]
    }
];

describe("package.xml", () => {
    const doc = parse(path.join(root, "src", "package.xml"));

    it("lists both widgets and the output folder", () => {
        const files = Array.from(doc.getElementsByTagName("widgetFile")).map(e => e.getAttribute("path"));
        expect(files).toEqual(["RelatedList.xml", "RelatedListLoader.xml"]);
        expect(Array.from(doc.getElementsByTagName("file")).map(e => e.getAttribute("path"))).toEqual([
            "mxdevease/relatedlist"
        ]);
    });
});

describe.each(widgets)("$file.xml", ({ file, id, heading, tabs, system }) => {
    const xmlPath = path.join(root, "src", `${file}.xml`);
    const doc = parse(xmlPath);
    const distPath = path.join(root, "dist", "tmp", "widgets", `${file}.xml`);

    it("is well-formed XML with the expected widget id", () => {
        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        expect(doc.documentElement.localName).toBe("widget");
        expect(doc.documentElement.getAttribute("id")).toBe(id);
        // the id ends with the file name of the bundle: mxdevease/relatedlist/<file>.mjs
        expect(id.split(".").pop()).toBe(file);
    });

    it("has the tabs, groups and property order of docs/PROPERTIES-LAYOUT.md", () => {
        const layout = readLayout(heading);
        expect(layout.map(t => t.caption)).toEqual(tabs);
        expect(readTabs(doc)).toEqual(layout);
    });

    it("has no tab of its own for Name, Tab index or other system properties", () => {
        expect(readTabs(doc).map(t => t.caption)).not.toContain("Common");
        const found = Array.from(doc.getElementsByTagName("systemProperty")).map(e => e.getAttribute("key"));
        expect(found).toEqual(system);
    });

    it("uses every property key exactly once", () => {
        const keys = readTabs(doc).flatMap(t => t.groups.flatMap(g => g.keys));
        expect(new Set(keys).size).toBe(keys.length);
    });

    it("has one-line texts: no line breaks, tabs or edge spaces in any description, caption or translation", () => {
        const bad = texts(doc).filter(
            t => /[\r\n\t]/.test(t.text) || t.text !== t.text.trim() || /\s{2,}/.test(t.text)
        );
        expect(bad).toEqual([]);
    });

    it("has a description that ends with a full stop on every property", () => {
        const missing = Array.from(doc.getElementsByTagName("property"))
            .map(p => ({ key: p.getAttribute("key"), d: children(p, "description")[0]?.textContent ?? "" }))
            .filter(p => p.d === "" || !/[.)]$/.test(p.d));
        expect(missing).toEqual([]);
    });

    it("has a short sentence case caption on every property", () => {
        for (const p of Array.from(doc.getElementsByTagName("property"))) {
            const caption = children(p, "caption")[0]?.textContent ?? "";
            const key = p.getAttribute("key");
            expect({ key, caption: caption !== "" }).toEqual({ key, caption: true });
            const words = caption.split(" ").slice(1);
            expect({ key, caps: words.filter(w => /^[A-Z][a-z]/.test(w)) }).toEqual({ key, caps: [] });
            expect({ key, words: caption.split(" ").length <= 5 }).toEqual({ key, words: true });
        }
    });

    it("only makes an expression with assignableTo required when its target attribute is required (Studio Pro rule)", () => {
        const all = Array.from(doc.getElementsByTagName("property"));
        const byKey = new Map(all.map(p => [p.getAttribute("key"), p]));
        const problems: string[] = [];
        for (const prop of all) {
            const target = Array.from(prop.children)
                .find(c => c.localName === "returnType")
                ?.getAttribute("assignableTo");
            if (!target) {
                continue;
            }
            const targetProp = byKey.get(target.replace(/^(\.\.\/)+/, ""));
            const required = (p: Element | undefined): boolean => p?.getAttribute("required") !== "false";
            if (required(prop) && !required(targetProp)) {
                problems.push(`${prop.getAttribute("key")} -> ${target}`);
            }
        }
        expect(problems).toEqual([]);
    });

    it("links dataSource, selectableObjects and defaults to properties that exist", () => {
        const all = Array.from(doc.getElementsByTagName("property"));
        const keys = new Set(all.map(p => p.getAttribute("key")));
        const problems: string[] = [];
        for (const p of all) {
            for (const attr of ["dataSource", "selectableObjects", "onChange"]) {
                const target = p.getAttribute(attr);
                if (target && !keys.has(target)) {
                    problems.push(`${p.getAttribute("key")}.${attr} -> ${target}`);
                }
            }
            if (p.getAttribute("type") === "enumeration") {
                const values = Array.from(p.getElementsByTagName("enumerationValue")).map(e => e.getAttribute("key"));
                if (!values.includes(p.getAttribute("defaultValue"))) {
                    problems.push(`${p.getAttribute("key")} default`);
                }
            }
        }
        expect(problems).toEqual([]);
    });

    const built = fs.existsSync(distPath) ? it : it.skip;
    built("the built dist/tmp/widgets xml has no line break in any text either", () => {
        expect(texts(parse(distPath)).filter(t => /[\r\n]/.test(t.text))).toEqual([]);
    });
});

describe("the two widgets together", () => {
    it("have a data source linked expression, attribute and action only where a list data source exists", () => {
        const loader = parse(path.join(root, "src", "RelatedListLoader.xml"));
        const linked = Array.from(loader.getElementsByTagName("property")).filter(p => p.getAttribute("dataSource"));
        expect(linked.map(p => p.getAttribute("key"))).toEqual([
            "parentAssociation",
            "parentKey",
            "captionAttribute",
            "captionExpression",
            "onItemClick",
            "sortAttribute"
        ]);
        expect(new Set(linked.map(p => p.getAttribute("dataSource")))).toEqual(new Set(["childSource"]));
    });

    it("keep every data request out of the cell widget: it has no list data source", () => {
        const cell = parse(path.join(root, "src", "RelatedList.xml"));
        const lists = Array.from(cell.getElementsByTagName("property")).filter(
            p => p.getAttribute("type") === "datasource" && p.getAttribute("isList") === "true"
        );
        expect(lists).toEqual([]);
    });
});
