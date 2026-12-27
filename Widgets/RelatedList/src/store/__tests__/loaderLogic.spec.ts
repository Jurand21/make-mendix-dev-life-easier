import { fakeBuilders } from "../../__tests__/helpers";
import { buildKeyFilter, groupChildren, normalizeKeys, ParentLink, sameFilter } from "../loaderLogic";

const reference: ParentLink = { mode: "association", id: "M.Delivery_City", kind: "Reference" };
const referenceSet: ParentLink = { mode: "association", id: "M.City_Delivery_Stops", kind: "ReferenceSet" };
const attribute: ParentLink = { mode: "attribute", id: "M.Delivery.CityName", numeric: false };
const toNumber = (key: string): unknown => Number(key);

describe("buildKeyFilter", () => {
    it("gives no filter for no keys", () => {
        expect(buildKeyFilter(fakeBuilders, reference, [], toNumber)).toBeUndefined();
    });

    it("gives the term itself for one key, because or needs two or more arguments", () => {
        expect(buildKeyFilter(fakeBuilders, reference, ["10"], toNumber)).toEqual({
            equals: [{ assoc: "M.Delivery_City" }, { lit: { id: "10" } }]
        });
    });

    it("gives one or for many keys, sorted and without duplicates", () => {
        const filter = buildKeyFilter(fakeBuilders, reference, ["30", "10", "20", "10"], toNumber);
        expect(filter).toEqual({
            or: [
                { equals: [{ assoc: "M.Delivery_City" }, { lit: { id: "10" } }] },
                { equals: [{ assoc: "M.Delivery_City" }, { lit: { id: "20" } }] },
                { equals: [{ assoc: "M.Delivery_City" }, { lit: { id: "30" } }] }
            ]
        });
    });

    it("uses contains for a reference set", () => {
        expect(buildKeyFilter(fakeBuilders, referenceSet, ["1", "2"], toNumber)).toEqual({
            or: [
                { contains: [{ assoc: "M.City_Delivery_Stops" }, { lit: { id: "1" } }] },
                { contains: [{ assoc: "M.City_Delivery_Stops" }, { lit: { id: "2" } }] }
            ]
        });
    });

    it("compares a key attribute with a string literal, or a number for numeric attributes", () => {
        expect(buildKeyFilter(fakeBuilders, attribute, ["Rome"], toNumber)).toEqual({
            equals: [{ attr: "M.Delivery.CityName" }, { lit: "Rome" }]
        });
        expect(buildKeyFilter(fakeBuilders, { ...attribute, numeric: true }, ["7"], toNumber)).toEqual({
            equals: [{ attr: "M.Delivery.CityName" }, { lit: 7 }]
        });
    });

    it("builds one filter for 100 keys (not 100 filters)", () => {
        const keys = Array.from({ length: 100 }, (_, i) => `k${i}`);
        const filter = buildKeyFilter(fakeBuilders, reference, keys, toNumber) as unknown as { or: unknown[] };
        expect(filter.or).toHaveLength(100);
    });
});

describe("normalizeKeys and sameFilter", () => {
    it("sorts and removes duplicates", () => {
        expect(normalizeKeys(["b", "a", "b"])).toEqual(["a", "b"]);
    });

    it("compares filter trees structurally", () => {
        expect(sameFilter({ or: [1, 2] }, { or: [1, 2] })).toBe(true);
        expect(sameFilter({ or: [1, 2] }, { or: [2, 1] })).toBe(false);
        expect(sameFilter(undefined, undefined)).toBe(true);
    });
});

describe("groupChildren", () => {
    const reads = [
        { id: "c1", parents: ["p1"], caption: "One" },
        { id: "c2", parents: ["p1"], caption: "Two" },
        { id: "c3", parents: ["p2"], caption: "Three" }
    ];

    it("groups children by parent key and keeps the order of the data source", () => {
        const groups = groupChildren(reads, undefined)!;
        expect(groups.get("p1")).toEqual([
            { id: "c1", caption: "One" },
            { id: "c2", caption: "Two" }
        ]);
        expect(groups.get("p2")).toEqual([{ id: "c3", caption: "Three" }]);
    });

    it("puts a child of a many-to-many relation in the group of every parent", () => {
        const groups = groupChildren([{ id: "c1", parents: ["p1", "p2"], caption: "Shared" }], undefined)!;
        expect(groups.get("p1")).toEqual([{ id: "c1", caption: "Shared" }]);
        expect(groups.get("p2")).toEqual([{ id: "c1", caption: "Shared" }]);
    });

    it("drops groups of parents that were not asked for", () => {
        const groups = groupChildren(reads, new Set(["p1"]))!;
        expect(Array.from(groups.keys())).toEqual(["p1"]);
    });

    it("does not list a child twice in one group", () => {
        const groups = groupChildren([{ id: "c1", parents: ["p1", "p1"], caption: "One" }], undefined)!;
        expect(groups.get("p1")).toHaveLength(1);
    });

    it("waits (returns undefined) while a value is still loading", () => {
        expect(groupChildren([{ id: "c1", parents: undefined, caption: "x" }], undefined)).toBeUndefined();
        expect(groupChildren([{ id: "c1", parents: ["p"], caption: undefined }], undefined)).toBeUndefined();
    });
});

describe("buildKeyFilter with real row objects", () => {
    const reference: ParentLink = { mode: "association", id: "assoc", kind: "Reference" };
    it("uses the row object the cell handed over, not a made-up {id}", () => {
        const item = { id: "10", marker: true };
        const filter = buildKeyFilter(
            fakeBuilders,
            reference,
            ["10"],
            k => k,
            key => (key === "10" ? (item as never) : undefined)
        ) as unknown as { equals: [unknown, { lit: unknown }] };
        expect(JSON.stringify(filter)).toContain('"marker":true');
    });
    it("leaves out keys without a row object and gives no filter when none is left", () => {
        expect(
            buildKeyFilter(
                fakeBuilders,
                reference,
                ["1", "2"],
                k => k,
                () => undefined
            )
        ).toBeUndefined();
    });
});

describe("row keys that cannot be used", () => {
    const numeric: ParentLink = { mode: "attribute", id: "M.Stop.Number", numeric: true };
    const strict = (key: string): unknown => {
        if (!/^\d+$/.test(key)) {
            throw new Error("not a number");
        }
        return Number(key);
    };

    it("leaves out a key that is not a number and keeps the other keys", () => {
        expect(buildKeyFilter(fakeBuilders, numeric, ["7", "abc"], strict)).toEqual({
            equals: [{ attr: "M.Stop.Number" }, { lit: 7 }]
        });
        expect(buildKeyFilter(fakeBuilders, numeric, ["abc"], strict)).toBeUndefined();
    });
});

describe("groupChildren with empty captions", () => {
    it("leaves out children with an empty caption, so no separator or label stands alone", () => {
        const groups = groupChildren(
            [
                { id: "c1", parents: ["p1"], caption: "" },
                { id: "c2", parents: ["p1"], caption: "Test parcel" },
                { id: "c3", parents: ["p1"], caption: "   " },
                { id: "c4", parents: ["p2"], caption: "" }
            ],
            undefined
        )!;
        expect(groups.get("p1")).toEqual([{ id: "c2", caption: "Test parcel" }]);
        // Only empty captions: no group, so the cell shows the empty text.
        expect(groups.has("p2")).toBe(false);
    });

    it("still waits while a caption is loading", () => {
        expect(groupChildren([{ id: "c1", parents: ["p1"], caption: undefined }], undefined)).toBeUndefined();
    });
});
