import Big from "big.js";
import { buildStaticOptions, staticKey, staticSelectedId } from "../staticValues";

describe("staticKey", () => {
    it("separates types", () => {
        expect(staticKey("1")).not.toBe(staticKey(Big(1)));
        expect(staticKey(true)).toBe("b:true");
        expect(staticKey(undefined)).toBeUndefined();
        expect(staticKey(null)).toBeUndefined();
    });

    it("compares Decimal values by number, not by their written form", () => {
        expect(staticKey(Big("1.50"))).toBe(staticKey(Big("1.5")));
        expect(staticKey(Big("1.5"))).not.toBe(staticKey(Big("1.6")));
    });

    it("compares dates by time stamp, milliseconds included", () => {
        expect(staticKey(new Date(1700000000123))).toBe(staticKey(new Date(1700000000123)));
        expect(staticKey(new Date(1700000000123))).not.toBe(staticKey(new Date(1700000000456)));
    });
});

describe("buildStaticOptions", () => {
    it("derives the id from the value, so reordering keeps the ids", () => {
        const a = buildStaticOptions([
            { value: "r", caption: "Red" },
            { value: "g", caption: "Green" }
        ]);
        const b = buildStaticOptions([
            { value: "g", caption: "Green" },
            { value: "r", caption: "Red" }
        ]);
        expect(a.map(o => o.id).sort()).toEqual(b.map(o => o.id).sort());
        expect(a[0].id).toBe("static:s:r");
    });

    it("leaves out rows without a value", () => {
        expect(
            buildStaticOptions([
                { value: undefined, caption: "x" },
                { value: "a", caption: "A" }
            ])
        ).toHaveLength(1);
    });

    it("suffixes only a value that is configured twice", () => {
        const options = buildStaticOptions([
            { value: "a", caption: "A" },
            { value: "a", caption: "A again" },
            { value: "b", caption: "B" }
        ]);
        expect(options.map(o => o.id)).toEqual(["static:s:a", "static:s:a#2", "static:s:b"]);
    });
});

describe("staticSelectedId", () => {
    const options = buildStaticOptions([
        { value: Big("1.5"), caption: "One and a half" },
        { value: Big("2"), caption: "Two" }
    ]);
    it("finds the option for an equal value, also a different instance", () => {
        expect(staticSelectedId(options, Big("1.50"))).toBe(options[0].id);
    });
    it("is undefined for no value or an unknown value", () => {
        expect(staticSelectedId(options, undefined)).toBeUndefined();
        expect(staticSelectedId(options, Big("3"))).toBeUndefined();
    });
});
