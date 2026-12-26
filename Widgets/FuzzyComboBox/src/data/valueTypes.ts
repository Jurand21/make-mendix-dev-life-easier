/** Kind of the target attribute, derived from what `EditableValue` exposes (it has no `type`). */
export type TargetKind = "String" | "Number" | "Enum";

export interface TargetLike {
    universe?: readonly unknown[];
    formatter?: { type?: string };
}

export function targetKind(target: TargetLike): TargetKind {
    if (target.universe !== undefined && target.universe !== null) {
        return "Enum";
    }
    if (target.formatter?.type === "number") {
        return "Number";
    }
    return "String";
}

const TARGET_LABEL: Record<TargetKind, string> = {
    String: "String",
    Number: "Integer or Long",
    Enum: "Enumeration"
};

/** String target takes String or Enum, Integer/Long target takes Integer or Long, Enum target takes Enum. */
export function isCompatible(valueType: string, kind: TargetKind): boolean {
    switch (kind) {
        case "String":
            return valueType === "String" || valueType === "Enum";
        case "Number":
            return valueType === "Integer" || valueType === "Long";
        case "Enum":
            return valueType === "Enum";
    }
}

/** Returns the message for the validation area, or undefined when the pair is fine. */
export function typeMismatchMessage(valueType: string, kind: TargetKind): string | undefined {
    if (isCompatible(valueType, kind)) {
        return undefined;
    }
    return `Enhanced Combo Box: value attribute type ${valueType} cannot be stored in target attribute type ${TARGET_LABEL[kind]}.`;
}

/** The value as text, so values of different types can be compared. */
export function valueKey(value: unknown): string | undefined {
    return value === undefined || value === null ? undefined : String(value);
}
