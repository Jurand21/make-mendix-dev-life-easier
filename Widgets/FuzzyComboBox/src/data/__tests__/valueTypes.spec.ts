import { isCompatible, targetKind, typeMismatchMessage, valueKey } from "../valueTypes";

describe("valueTypes", () => {
    it("derives the target kind from universe and formatter", () => {
        expect(targetKind({ universe: ["a"] })).toBe("Enum");
        expect(targetKind({ formatter: { type: "number" } })).toBe("Number");
        expect(targetKind({ formatter: {} })).toBe("String");
    });
    it("checks compatibility", () => {
        expect(isCompatible("String", "String")).toBe(true);
        expect(isCompatible("Enum", "String")).toBe(true);
        expect(isCompatible("Integer", "Number")).toBe(true);
        expect(isCompatible("Long", "Number")).toBe(true);
        expect(isCompatible("Enum", "Enum")).toBe(true);
        expect(isCompatible("String", "Enum")).toBe(false);
        expect(isCompatible("String", "Number")).toBe(false);
        expect(isCompatible("Integer", "String")).toBe(false);
    });
    it("builds a readable message", () => {
        expect(typeMismatchMessage("Integer", "String")).toBe(
            "Enhanced Combo Box: value attribute type Integer cannot be stored in target attribute type String."
        );
        expect(typeMismatchMessage("String", "String")).toBeUndefined();
    });
    it("makes a key from a value", () => {
        expect(valueKey(undefined)).toBeUndefined();
        expect(valueKey("a")).toBe("a");
        expect(valueKey(12)).toBe("12");
    });
});
