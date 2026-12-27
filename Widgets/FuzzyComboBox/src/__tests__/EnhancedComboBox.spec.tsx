import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Big from "big.js";
import * as builders from "mendix/filters/builders";
import { EnhancedComboBoxContainerProps } from "../../typings/EnhancedComboBoxProps";
import { fakeBuilders, mockList, MockList } from "../data/__tests__/helpers";
import { EnhancedComboBox } from "../EnhancedComboBox";

const DATA: Record<string, { name: string; code: string | Big }> = {
    i1: { name: "Poland", code: "PL" },
    i2: { name: "Germany", code: "DE" },
    i3: { name: "France", code: "FR" }
};

function items(...ids: string[]): Array<{ id: string }> {
    return ids.map(id => ({ id }));
}

function valueAttr(type: string, codes: Record<string, string | Big> = {}): never {
    return {
        id: "code-id",
        type,
        filterable: true,
        sortable: true,
        get: (item: { id: string }) => ({ value: codes[item.id] ?? DATA[item.id].code })
    } as never;
}

const captionAttr = {
    id: "name-id",
    type: "String",
    filterable: true,
    get: (item: { id: string }) => ({ value: DATA[item.id].name })
} as never;

function target(
    value: unknown,
    extra: Record<string, unknown> = {}
): { setValue: jest.Mock } & Record<string, unknown> {
    return {
        value,
        readOnly: false,
        status: "available",
        validation: undefined,
        displayValue: value === undefined ? "" : String(value),
        setValue: jest.fn(),
        formatter: {},
        ...extra
    } as never;
}

function dbProps(ds: MockList, over: Record<string, unknown> = {}): EnhancedComboBoxContainerProps {
    return {
        name: "cb",
        id: "cb",
        source: "database",
        optionsSource: ds as never,
        captionType: "attribute",
        optionCaptionAttribute: captionAttr,
        customContentType: "no",
        filterType: "fuzzy",
        loadingType: "spinner",
        staticValues: [],
        showFooter: false,
        customEditability: "default",
        customEditabilityExpression: { status: "available", value: false } as never,
        loadingMode: "client",
        searchAttributes: [],
        serverTokenLength: 3,
        diacriticVariants: true,
        pageSize: 100,
        filterDebounce: 200,
        fuzziness: "normal",
        maxResults: 50,
        maxLoaded: 1000,
        highlightMatches: true,
        clearable: true,
        readOnlyStyle: "bordered",
        selectionMethod: "checkbox",
        selectedItemsStyle: "text",
        selectAllButton: false,
        selectedItemsSorting: "none",
        ariaRequired: { status: "available", value: false } as never,
        ...over
    } as EnhancedComboBoxContainerProps;
}

const input = (): HTMLInputElement => document.querySelector("input") as HTMLInputElement;

beforeEach(() => {
    const real = fakeBuilders as unknown as typeof builders;
    (builders.attribute as jest.Mock).mockImplementation(real.attribute);
    (builders.literal as jest.Mock).mockImplementation(real.literal);
    (builders.equals as jest.Mock).mockImplementation(real.equals);
    (builders.contains as jest.Mock).mockImplementation(real.contains);
    (builders.and as jest.Mock).mockImplementation(real.and);
    (builders.or as jest.Mock).mockImplementation(real.or);
});

describe("EnhancedComboBox database source", () => {
    it("treats an empty String target as no value: no clear button, no lookup", () => {
        const ds = mockList({ items: [] });
        render(
            <EnhancedComboBox {...dbProps(ds, { targetAttribute: target(""), valueAttribute: valueAttr("String") })} />
        );
        expect(screen.queryByRole("button", { name: "Clear selection" })).not.toBeInTheDocument();
        expect(input().value).toBe("");
        expect(ds.setFilter).not.toHaveBeenCalled();
        expect(ds.limit).toBe(0);
    });

    it("treats an undefined String target as no value too, and still looks up a real value", () => {
        const none = mockList({ items: [] });
        render(
            <EnhancedComboBox
                {...dbProps(none, { targetAttribute: target(undefined), valueAttribute: valueAttr("String") })}
            />
        );
        expect(screen.queryByRole("button", { name: "Clear selection" })).not.toBeInTheDocument();
        expect(none.setFilter).not.toHaveBeenCalled();

        const some = mockList({ items: [] });
        render(
            <EnhancedComboBox
                {...dbProps(some, { targetAttribute: target("PL"), valueAttribute: valueAttr("String") })}
            />
        );
        expect(some.setFilter).toHaveBeenCalledWith({ equals: [{ attr: "code-id" }, { lit: "PL" }] });
    });

    it("writes a String target from a String value attribute", async () => {
        const user = userEvent.setup();
        const t = target("");
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("String") })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        expect(t.setValue).toHaveBeenCalledWith("DE");
    });

    it("writes a Big for an Integer target", async () => {
        const user = userEvent.setup();
        const t = target(undefined, { formatter: { type: "number" } });
        const codes = { i1: Big(10), i2: Big(20) };
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("Long", codes) })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        const written = t.setValue.mock.calls[0][0] as Big;
        expect(written).toBeInstanceOf(Big);
        expect(written.eq(20)).toBe(true);
    });

    it("writes an Enum target and clears with undefined", async () => {
        const user = userEvent.setup();
        const t = target("PL", { universe: ["PL", "DE"] });
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("Enum") })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        expect(t.setValue).toHaveBeenLastCalledWith("DE");
        await user.click(screen.getByRole("button", { name: "Clear selection" }));
        expect(t.setValue).toHaveBeenLastCalledWith(undefined);
    });

    it("refuses a value that is not in the target enumeration", async () => {
        const user = userEvent.setup();
        const t = target(undefined, { universe: ["PL"] });
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("Enum") })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        expect(t.setValue).not.toHaveBeenCalled();
        expect(screen.getByRole("alert")).toHaveTextContent("does not exist in the target enumeration");
    });

    it("shows a readable message and writes nothing on a type mismatch", async () => {
        const user = userEvent.setup();
        const t = target(undefined, { formatter: { type: "number" } });
        const ds = mockList({ items: items("i1") });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("String") })} />);
        expect(screen.getByRole("alert")).toHaveTextContent(
            "Enhanced Combo Box: value attribute type String cannot be stored in target attribute type Integer or Long."
        );
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Poland" }));
        expect(t.setValue).not.toHaveBeenCalled();
    });

    it("sets and clears the selection when there is no target", async () => {
        const user = userEvent.setup();
        const selection = {
            type: "Single",
            selection: undefined,
            setSelection: jest.fn(),
            setKeepSelection: jest.fn()
        };
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...dbProps(ds, { itemSelection: selection })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        expect(selection.setSelection).toHaveBeenCalledWith({ id: "i2" });
        expect(selection.setKeepSelection).toHaveBeenCalledTimes(1);
    });

    it("shows the caption of the current selection when there is no target", () => {
        const selection = {
            type: "Single",
            selection: { id: "i3" },
            setSelection: jest.fn(),
            setKeepSelection: jest.fn()
        };
        const ds = mockList({ items: [] });
        render(<EnhancedComboBox {...dbProps(ds, { itemSelection: selection })} />);
        expect(input().value).toBe("France");
    });

    it("applies the custom editability without a target", () => {
        const selection = {
            type: "Single",
            selection: undefined,
            setSelection: jest.fn(),
            setKeepSelection: jest.fn()
        };
        const expr = (value: boolean): never => ({ status: "available", value } as never);
        const { rerender } = render(
            <EnhancedComboBox {...dbProps(mockList(), { itemSelection: selection, customEditability: "never" })} />
        );
        expect(input()).toHaveAttribute("readonly");
        rerender(
            <EnhancedComboBox
                {...dbProps(mockList(), {
                    itemSelection: selection,
                    customEditability: "conditionally",
                    customEditabilityExpression: expr(false)
                })}
            />
        );
        expect(input()).toHaveAttribute("readonly");
        rerender(
            <EnhancedComboBox
                {...dbProps(mockList(), {
                    itemSelection: selection,
                    customEditability: "conditionally",
                    customEditabilityExpression: expr(true)
                })}
            />
        );
        expect(input()).not.toHaveAttribute("readonly");
    });

    it("loads nothing when read-only and without a value", () => {
        const t = target(undefined, { readOnly: true });
        const ds = mockList({ items: [] });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("String") })} />);
        expect(ds.limit).toBe(0);
        expect(ds.setFilter).not.toHaveBeenCalled();
    });

    it("read-only with a stored value: looks up the caption (limit 1) instead of showing the raw value", () => {
        const t = target("DE", { readOnly: true });
        const ds = mockList({ items: [] });
        const props = (): EnhancedComboBoxContainerProps =>
            dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("String") });
        const { rerender } = render(<EnhancedComboBox {...props()} />);
        expect(ds.limit).toBe(1);
        expect(ds.setFilter).toHaveBeenCalledTimes(1);
        ds.items = items("i2");
        ds.status = "available";
        rerender(<EnhancedComboBox {...props()} />);
        expect(screen.getByDisplayValue("Germany")).toBeInTheDocument();
        // The lookup is done: the filter is removed and nothing more is loaded.
        rerender(<EnhancedComboBox {...props()} />);
        expect(ds.limit).toBe(0);
        expect(screen.getByDisplayValue("Germany")).toBeInTheDocument();
    });

    it("looks up the current value by the value attribute (limit 1) and keeps the caption when the list is gone", () => {
        const t = target("DE");
        const ds = mockList({ items: [] });
        const props = dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("String") });
        const { rerender } = render(<EnhancedComboBox {...props} />);
        expect(builders.equals).toHaveBeenCalledWith({ attr: "code-id" }, { lit: "DE" });
        expect(ds.limit).toBe(1);
        // the lookup result arrives
        ds.items = items("i2");
        ds.status = "available";
        rerender(<EnhancedComboBox {...props} />);
        expect(input().value).toBe("Germany");
        // the datasource no longer holds the item (filter/limit changed): the cached caption stays
        ds.items = [];
        rerender(<EnhancedComboBox {...props} />);
        expect(input().value).toBe("Germany");
        // and the lookup is not repeated
        expect(ds.setFilter).toHaveBeenCalledTimes(2);
    });

    it("looks up an Integer value with a Big literal", () => {
        const t = target(Big(20), { formatter: { type: "number" } });
        const ds = mockList({ items: [] });
        render(<EnhancedComboBox {...dbProps(ds, { targetAttribute: t, valueAttribute: valueAttr("Integer") })} />);
        const literalArg = (builders.literal as jest.Mock).mock.calls[0][0];
        expect(literalArg).toBeInstanceOf(Big);
        expect(literalArg.eq(20)).toBe(true);
    });
});

describe("EnhancedComboBox association source (unchanged defaults)", () => {
    it("loads maxLoaded options in client mode with an expression caption", () => {
        const ds = mockList({ items: items("i1", "i2") });
        const ref = { type: "Reference", value: { id: "i1" }, readOnly: false, setValue: jest.fn() };
        render(
            <EnhancedComboBox
                {...dbProps(ds, {
                    source: "association",
                    reference: ref,
                    captionType: "expression",
                    optionCaptionAttribute: undefined,
                    optionCaption: { get: (item: { id: string }) => ({ value: DATA[item.id].name }) }
                })}
            />
        );
        expect(ds.limit).toBe(1000);
        expect(input().value).toBe("Poland");
    });
});

describe("EnhancedComboBox multiple selection", () => {
    const expression = {
        get: (item: { id: string }) => ({ value: DATA[item.id].name })
    };

    function setProps(ds: MockList, over: Record<string, unknown> = {}): EnhancedComboBoxContainerProps {
        return dbProps(ds, {
            source: "association",
            captionType: "expression",
            optionCaptionAttribute: undefined,
            optionCaption: expression,
            ...over
        });
    }

    function refSet(selected: Array<{ id: string }>, extra: Record<string, unknown> = {}): never {
        return { type: "ReferenceSet", value: selected, readOnly: false, setValue: jest.fn(), ...extra } as never;
    }

    it("shows the captions of a reference set and detects it by its type", () => {
        const ds = mockList({ items: items("i1", "i2", "i3") });
        render(<EnhancedComboBox {...setProps(ds, { reference: refSet([{ id: "i1" }, { id: "i3" }]) })} />);
        expect(input().value).toBe("Poland, France");
    });

    it("writes an ObjectItem[] to the reference set when toggling", async () => {
        const user = userEvent.setup();
        const ref = refSet([{ id: "i1" }]);
        const ds = mockList({ items: items("i1", "i2", "i3") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        const setValue = (ref as unknown as { setValue: jest.Mock }).setValue;
        expect(setValue).toHaveBeenCalledWith([{ id: "i1" }, { id: "i2" }]);
        // the list stays open
        expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    it("keeps selected objects that are not in the loaded rows", async () => {
        const user = userEvent.setup();
        const outside = { id: "i3" };
        const ref = refSet([outside]);
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref })} />);
        // the caption of the unloaded selected object is still shown
        expect(input().value).toBe("France");
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Poland" }));
        const setValue = (ref as unknown as { setValue: jest.Mock }).setValue;
        expect(setValue).toHaveBeenCalledTimes(1);
        const written = setValue.mock.calls[0][0] as Array<{ id: string }>;
        expect(written.map(i => i.id)).toEqual(["i3", "i1"]);
        // the very same object is kept
        expect(written[0]).toBe(outside);
    });

    it("removes a label of an unloaded selected object", async () => {
        const user = userEvent.setup();
        const ref = refSet([{ id: "i3" }, { id: "i1" }]);
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref, selectedItemsStyle: "boxes" })} />);
        await user.click(screen.getByRole("button", { name: "Remove value France" }));
        const setValue = (ref as unknown as { setValue: jest.Mock }).setValue;
        expect(setValue).toHaveBeenCalledWith([{ id: "i1" }]);
    });

    it("clears the reference set with an empty array", async () => {
        const user = userEvent.setup();
        const ref = refSet([{ id: "i1" }, { id: "i2" }]);
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref })} />);
        await user.click(screen.getByRole("button", { name: "Clear selection" }));
        expect((ref as unknown as { setValue: jest.Mock }).setValue).toHaveBeenCalledWith([]);
    });

    it("select all writes all ranked matches together with the existing selection", async () => {
        const user = userEvent.setup();
        const ref = refSet([{ id: "i3" }]);
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref, selectAllButton: true })} />);
        await user.click(input());
        await user.click(screen.getByRole("button", { name: "Select all (2)" }));
        const written = (ref as unknown as { setValue: jest.Mock }).setValue.mock.calls[0][0] as Array<{ id: string }>;
        expect(written.map(i => i.id)).toEqual(["i3", "i1", "i2"]);
    });

    it("uses the translated texts of the properties", async () => {
        const user = userEvent.setup();
        const ds = mockList({ items: items("i1") });
        const text = (value: string): never => ({ status: "available", value } as never);
        render(
            <EnhancedComboBox
                {...setProps(ds, {
                    reference: refSet([{ id: "i1" }]),
                    selectedItemsStyle: "boxes",
                    selectAllButton: true,
                    selectAllButtonCaption: text("Wszystko"),
                    removeValueAriaLabel: text("Usuń"),
                    a11yNoOptionsSelected: text("Brak wyboru.")
                })}
            />
        );
        expect(screen.getByRole("button", { name: "Usuń Poland" })).toBeInTheDocument();
        await user.click(input());
        expect(screen.getByRole("button", { name: "Wszystko (1)" })).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent("Selected value: Poland.");
    });

    it("announces the no-options-selected text of the property", async () => {
        const user = userEvent.setup();
        const ds = mockList({ items: items("i1") });
        const text = (value: string): never => ({ status: "available", value } as never);
        render(
            <EnhancedComboBox
                {...setProps(ds, { reference: refSet([]), a11yNoOptionsSelected: text("Brak wyboru.") })}
            />
        );
        await user.click(input());
        expect(screen.getByRole("status")).toHaveTextContent("Brak wyboru.");
    });

    it("renders a read-only reference set as plain captions or as a read-only input", () => {
        const ds = mockList({ items: items("i1", "i2") });
        const ref = refSet([{ id: "i1" }, { id: "i2" }], { readOnly: true });
        const { unmount } = render(<EnhancedComboBox {...setProps(ds, { reference: ref, readOnlyStyle: "text" })} />);
        expect(document.querySelector(".enhanced-combobox__text")).toHaveTextContent("Poland, Germany");
        unmount();
        render(
            <EnhancedComboBox {...setProps(mockList({ items: [] }), { reference: ref, readOnlyStyle: "bordered" })} />
        );
        expect(input()).toHaveAttribute("readonly");
        expect(input().value).toBe("Poland, Germany");
        expect(ref).toBeDefined();
    });

    it("does not write to a read-only reference set", async () => {
        const ref = refSet([{ id: "i1" }], { readOnly: true });
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref })} />);
        expect(ds.limit).toBe(0);
        expect(document.querySelector("[role=listbox]")).toBeNull();
    });

    it("keeps the single reference unchanged (setValue with one object)", async () => {
        const user = userEvent.setup();
        const ref = { type: "Reference", value: undefined, readOnly: false, setValue: jest.fn() };
        const ds = mockList({ items: items("i1", "i2") });
        render(<EnhancedComboBox {...setProps(ds, { reference: ref })} />);
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Germany" }));
        expect(ref.setValue).toHaveBeenCalledWith({ id: "i2" });
    });

    describe("database source with a Multi selection", () => {
        function multiSelection(
            selection: Array<{ id: string }>
        ): { setSelection: jest.Mock } & Record<string, unknown> {
            return { type: "Multi", selection, setSelection: jest.fn(), setKeepSelection: jest.fn() };
        }

        it("shows the selection and writes the new array with setSelection", async () => {
            const user = userEvent.setup();
            const selection = multiSelection([{ id: "i1" }]);
            const ds = mockList({ items: items("i1", "i2", "i3") });
            render(<EnhancedComboBox {...dbProps(ds, { itemSelection: selection })} />);
            expect(input().value).toBe("Poland");
            expect(selection.setKeepSelection).toHaveBeenCalledTimes(1);
            await user.click(input());
            await user.click(screen.getByRole("option", { name: "France" }));
            expect(selection.setSelection).toHaveBeenCalledWith([{ id: "i1" }, { id: "i3" }]);
        });

        it("ignores a target attribute when the selection is Multi and keeps selected items outside the rows", async () => {
            const user = userEvent.setup();
            const selection = multiSelection([{ id: "i3" }]);
            const ds = mockList({ items: items("i1", "i2") });
            const t = target("PL");
            render(
                <EnhancedComboBox
                    {...dbProps(ds, {
                        itemSelection: selection,
                        targetAttribute: t,
                        valueAttribute: valueAttr("String")
                    })}
                />
            );
            expect(input().value).toBe("France");
            await user.click(input());
            await user.click(screen.getByRole("option", { name: "Germany" }));
            expect(selection.setSelection).toHaveBeenCalledWith([{ id: "i3" }, { id: "i2" }]);
            expect(t.setValue).not.toHaveBeenCalled();
        });

        it("is read-only with custom editability never", () => {
            const selection = multiSelection([{ id: "i1" }]);
            render(
                <EnhancedComboBox
                    {...dbProps(mockList({ items: [] }), { itemSelection: selection, customEditability: "never" })}
                />
            );
            expect(input()).toHaveAttribute("readonly");
            expect(input().value).toBe("Poland");
        });
    });
});
