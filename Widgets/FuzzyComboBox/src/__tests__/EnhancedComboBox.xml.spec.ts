import * as fs from "fs";
import * as path from "path";

// eslint-disable-next-line no-undef
const root = path.resolve(__dirname, "../..");
const xmlPath = path.join(root, "src", "EnhancedComboBox.xml");
const layoutPath = path.join(root, "docs", "PROPERTIES-LAYOUT.md");
const distPath = path.join(root, "dist", "tmp", "widgets", "EnhancedComboBox.xml");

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

/** The "Target layout" of docs/PROPERTIES-LAYOUT.md: `**Tab** (...)` lines followed by `- Group: `key`, ...` lines. */
function readLayout(): Tab[] {
    const text = fs.readFileSync(layoutPath, "utf8");
    const section = text.slice(text.indexOf("## Target layout"), text.indexOf("## Text rules"));
    const tabs: Tab[] = [];
    for (const line of section.split(/\r?\n/)) {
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

describe("EnhancedComboBox.xml", () => {
    const doc = parse(xmlPath);

    it("is well-formed XML", () => {
        expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
        expect(doc.documentElement.localName).toBe("widget");
    });

    it("has the tabs, groups and property order of docs/PROPERTIES-LAYOUT.md", () => {
        const layout = readLayout();
        expect(layout.map(t => t.caption)).toEqual(["General", "Search", "Events", "Accessibility", "Advanced"]);
        expect(readTabs(doc)).toEqual(layout);
    });

    it("has no tab of its own for Name, Tab index or other system properties", () => {
        const tabs = readTabs(doc);
        expect(tabs.map(t => t.caption)).not.toContain("Common");
        const system = Array.from(doc.getElementsByTagName("systemProperty")).map(e => e.getAttribute("key"));
        expect(system).toEqual(["Label", "Visibility", "Editability"]);
    });

    it("uses every property key exactly once (nested object list keys excluded)", () => {
        const keys = readTabs(doc).flatMap(t => t.groups.flatMap(g => g.keys));
        expect(new Set(keys).size).toBe(keys.length);
    });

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
            // sentence case: no word after the first starts with a capital letter, except the acronyms we use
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

    it("declares the filterInput action variable", () => {
        const action = Array.from(doc.getElementsByTagName("property")).find(
            p => p.getAttribute("key") === "onFilterInputAction"
        );
        const variable = action?.getElementsByTagName("actionVariable")[0];
        expect(variable?.getAttribute("key")).toBe("filterInput");
        expect(variable?.getAttribute("type")).toBe("String");
    });

    const built = fs.existsSync(distPath) ? it : it.skip;
    built("the built dist/tmp/widgets/EnhancedComboBox.xml has no line break in any text either", () => {
        const dist = parse(distPath);
        expect(texts(dist).filter(t => /[\r\n]/.test(t.text))).toEqual([]);
    });
});
