import "@testing-library/jest-dom";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Big from "big.js";
import * as builders from "mendix/filters/builders";
import { ReactElement } from "react";
import { EnhancedComboBoxContainerProps } from "../../typings/EnhancedComboBoxProps";
import { fakeBuilders, mockList } from "../data/__tests__/helpers";
import { EnhancedComboBox } from "../EnhancedComboBox";

const dyn = <T,>(value: T): { status: "available"; value: T } => ({ status: "available", value });

function baseProps(over: Record<string, unknown> = {}): EnhancedComboBoxContainerProps {
    return {
        name: "cb",
        id: "cb",
        source: "static",
        captionType: "attribute",
        customContentType: "no",
        filterType: "fuzzy",
        loadingType: "spinner",
        staticValues: [],
        showFooter: false,
        customEditability: "default",
        customEditabilityExpression: dyn(false) as never,
        loadingMode: "client",
        searchAttributes: [],
        serverTokenLength: 3,
        diacriticVariants: false,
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
        ariaRequired: dyn(false) as never,
        ...over
    } as EnhancedComboBoxContainerProps;
}

function editable(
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
        formatter: { format: (v: unknown) => String(v) },
        ...extra
    };
}

function row(value: unknown, caption: string, content?: ReactElement): Record<string, unknown> {
    return { staticValue: dyn(value), staticCaption: dyn(caption), staticCustomContent: content };
}

const input = (): HTMLInputElement => document.querySelector("input") as HTMLInputElement;
const optionTexts = (): string[] => screen.getAllByRole("option").map(o => o.textContent ?? "");

beforeEach(() => {
    const real = fakeBuilders as unknown as typeof builders;
    for (const name of ["attribute", "literal", "equals", "contains", "startsWith", "and", "or"] as const) {
        (builders[name] as jest.Mock).mockImplementation(real[name]);
    }
});

describe("boolean source", () => {
    const formatter = { format: (v: boolean) => (v ? "Yes" : "No") };

    it("offers true and false with the captions of the attribute formatter", async () => {
        const user = userEvent.setup();
        const attr = editable(undefined, { universe: [true, false], formatter });
        render(<EnhancedComboBox {...baseProps({ source: "boolean", booleanAttribute: attr })} />);
        await user.click(input());
        expect(optionTexts()).toEqual(["Yes", "No"]);
    });

    it("writes true and false, and shows the current value", async () => {
        const user = userEvent.setup();
        const attr = editable(true, { universe: [true, false], formatter });
        render(<EnhancedComboBox {...baseProps({ source: "boolean", booleanAttribute: attr })} />);
        expect(input().value).toBe("Yes");
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "No" }));
        expect(attr.setValue).toHaveBeenCalledWith(false);
    });

    it("falls back to true/false without a universe and never shows a clear button", () => {
        const attr = editable(false, { formatter });
        render(<EnhancedComboBox {...baseProps({ source: "boolean", booleanAttribute: attr })} />);
        expect(input().value).toBe("No");
        expect(screen.queryByRole("button", { name: "Clear selection" })).not.toBeInTheDocument();
    });

    it("searches the captions fuzzily", async () => {
        const user = userEvent.setup();
        const attr = editable(undefined, {
            universe: [true, false],
            formatter: { format: (v: boolean) => (v ? "Tak, zgadzam się" : "Nie") }
        });
        render(<EnhancedComboBox {...baseProps({ source: "boolean", booleanAttribute: attr })} />);
        await user.type(input(), "zgdzam");
        expect(optionTexts()).toEqual(["Tak, zgadzam się"]);
    });

    it("is read-only when the attribute is", () => {
        const attr = editable(true, { readOnly: true, universe: [true, false], formatter });
        render(<EnhancedComboBox {...baseProps({ source: "boolean", booleanAttribute: attr })} />);
        expect(input()).toHaveAttribute("readonly");
    });
});

describe("static source", () => {
    const colors = [row("r", "Red"), row("g", "Green"), row("b", "Blue")];

    it("lists the captions, writes the chosen value and clears with undefined", async () => {
        const user = userEvent.setup();
        const attr = editable("g");
        render(<EnhancedComboBox {...baseProps({ staticAttribute: attr, staticValues: colors })} />);
        expect(input().value).toBe("Green");
        await user.click(input());
        expect(optionTexts()).toEqual(["Red", "Green", "Blue"]);
        await user.click(screen.getByRole("option", { name: "Blue" }));
        expect(attr.setValue).toHaveBeenLastCalledWith("b");
        await user.click(screen.getByRole("button", { name: "Clear selection" }));
        expect(attr.setValue).toHaveBeenLastCalledWith(undefined);
    });

    it("ranks static values fuzzily", async () => {
        const user = userEvent.setup();
        render(
            <EnhancedComboBox
                {...baseProps({
                    staticAttribute: editable(undefined),
                    staticValues: [row("1", "Greenish"), row("2", "Green"), row("3", "Red")]
                })}
            />
        );
        await user.type(input(), "gren");
        // the shorter caption ranks first (the official widget never re-ranks static values)
        expect(optionTexts()).toEqual(["Green", "Greenish"]);
    });

    it("follows an external change and an external clear of the attribute", () => {
        const first = editable("g");
        const { rerender } = render(
            <EnhancedComboBox {...baseProps({ staticAttribute: first, staticValues: colors })} />
        );
        expect(input().value).toBe("Green");
        rerender(<EnhancedComboBox {...baseProps({ staticAttribute: editable("r"), staticValues: colors })} />);
        expect(input().value).toBe("Red");
        rerender(<EnhancedComboBox {...baseProps({ staticAttribute: editable(undefined), staticValues: colors })} />);
        expect(input().value).toBe("");
        expect(screen.queryByRole("button", { name: "Clear selection" })).not.toBeInTheDocument();
        // a value that is not configured shows nothing
        rerender(<EnhancedComboBox {...baseProps({ staticAttribute: editable("zzz"), staticValues: colors })} />);
        expect(input().value).toBe("");
    });

    it("does not select anything for an empty String value", () => {
        render(<EnhancedComboBox {...baseProps({ staticAttribute: editable(""), staticValues: colors })} />);
        expect(input().value).toBe("");
    });

    it("works with Decimal values: equal numbers match, a Big is written", async () => {
        const user = userEvent.setup();
        const attr = editable(Big("1.5"));
        render(
            <EnhancedComboBox
                {...baseProps({
                    staticAttribute: attr,
                    staticValues: [row(Big("1.50"), "One and a half"), row(Big("2.25"), "Two and a quarter")]
                })}
            />
        );
        expect(input().value).toBe("One and a half");
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Two and a quarter" }));
        const written = attr.setValue.mock.calls[0][0] as Big;
        expect(written).toBeInstanceOf(Big);
        expect(written.eq("2.25")).toBe(true);
    });

    it("works with DateTime values: equal moments match, a Date is written", async () => {
        const user = userEvent.setup();
        const attr = editable(new Date(1700000000123));
        render(
            <EnhancedComboBox
                {...baseProps({
                    staticAttribute: attr,
                    staticValues: [row(new Date(1700000000123), "Today"), row(new Date(1700086400000), "Tomorrow")]
                })}
            />
        );
        expect(input().value).toBe("Today");
        await user.click(input());
        await user.click(screen.getByRole("option", { name: "Tomorrow" }));
        const written = attr.setValue.mock.calls[0][0] as Date;
        expect(written).toBeInstanceOf(Date);
        expect(written.getTime()).toBe(1700086400000);
    });

    it("works with Boolean values and never shows a clear button then", () => {
        const attr = editable(false, { universe: [true, false] });
        render(
            <EnhancedComboBox
                {...baseProps({
                    staticAttribute: attr,
                    staticValues: [row(true, "Active"), row(false, "Inactive")]
                })}
            />
        );
        expect(input().value).toBe("Inactive");
        expect(screen.queryByRole("button", { name: "Clear selection" })).not.toBeInTheDocument();
    });

    it("skips rows without a value and survives an empty list", async () => {
        const user = userEvent.setup();
        const attr = editable(undefined);
        render(
            <EnhancedComboBox
                {...baseProps({ staticAttribute: attr, staticValues: [row(undefined, "Broken"), row("a", "A")] })}
            />
        );
        await user.click(input());
        expect(optionTexts()).toEqual(["A"]);
    });

    it("is read-only when the attribute is read-only", () => {
        render(
            <EnhancedComboBox
                {...baseProps({ staticAttribute: editable("g", { readOnly: true }), staticValues: colors })}
            />
        );
        expect(input()).toHaveAttribute("readonly");
    });

    it("custom content yes: content in the list and in the control for the selected value", async () => {
        const user = userEvent.setup();
        const content = (text: string): ReactElement => <b data-testid={`c-${text}`}>{text}!</b>;
        render(
            <EnhancedComboBox
                {...baseProps({
                    customContentType: "yes",
                    staticAttribute: editable("g"),
                    staticValues: [row("r", "Red", content("red")), row("g", "Green", content("green"))]
                })}
            />
        );
        expect(document.querySelector(".enhanced-combobox__selected-content")).toHaveTextContent("green!");
        expect(input().value).toBe("Green");
        await user.click(input());
        expect(screen.getAllByTestId("c-red")).toHaveLength(1);
        expect(screen.getByRole("option", { name: "Red" })).toHaveTextContent("red!");
    });

    it("custom content list items only: the control shows the caption", async () => {
        const user = userEvent.setup();
        render(
            <EnhancedComboBox
                {...baseProps({
                    customContentType: "listItem",
                    staticAttribute: editable("g"),
                    staticValues: [row("g", "Green", <b>green!</b>)]
                })}
            />
        );
        expect(document.querySelector(".enhanced-combobox__selected-content")).toBeNull();
        await user.click(input());
        expect(screen.getByRole("option", { name: "Green" })).toHaveTextContent("green!");
    });

    it("custom content no: the content of the rows is ignored", async () => {
        const user = userEvent.setup();
        render(
            <EnhancedComboBox
                {...baseProps({
                    customContentType: "no",
                    staticAttribute: editable(undefined),
                    staticValues: [row("g", "Green", <b>ignored</b>)]
                })}
            />
        );
        await user.click(input());
        expect(screen.getByRole("option")).toHaveTextContent("Green");
        expect(screen.queryByText("ignored")).not.toBeInTheDocument();
    });
});

describe("custom content for list sources", () => {
    const DATA: Record<string, string> = { i1: "Poland", i2: "Germany" };
    const captionAttr = {
        id: "name",
        type: "String",
        filterable: true,
        get: (i: { id: string }) => ({ value: DATA[i.id] })
    };
    const customContent = { get: (i: { id: string }) => <i data-testid={`cc-${i.id}`}>{`*${DATA[i.id]}*`}</i> };
    const ref = (value?: { id: string }): Record<string, unknown> => ({
        type: "Reference",
        value,
        readOnly: false,
        validation: undefined,
        setValue: jest.fn()
    });

    function props(type: string, selected?: { id: string }): EnhancedComboBoxContainerProps {
        return baseProps({
            source: "association",
            reference: ref(selected),
            optionsSource: mockList({ items: [{ id: "i1" }, { id: "i2" }] }),
            optionCaptionAttribute: captionAttr,
            customContentType: type,
            customContent
        });
    }

    it("yes: content in the list and for the selected value", async () => {
        const user = userEvent.setup();
        render(<EnhancedComboBox {...props("yes", { id: "i2" })} />);
        expect(document.querySelector(".enhanced-combobox__selected-content")).toHaveTextContent("*Germany*");
        await user.click(input());
        expect(screen.getByTestId("cc-i1")).toHaveTextContent("*Poland*");
    });

    it("listItem: content in the list only", async () => {
        const user = userEvent.setup();
        render(<EnhancedComboBox {...props("listItem", { id: "i2" })} />);
        expect(document.querySelector(".enhanced-combobox__selected-content")).toBeNull();
        expect(input().value).toBe("Germany");
        await user.click(input());
        expect(screen.getByTestId("cc-i1")).toBeInTheDocument();
    });

    it("no: plain captions, the widgets are not rendered", async () => {
        const user = userEvent.setup();
        render(<EnhancedComboBox {...props("no")} />);
        await user.click(input());
        expect(screen.queryByTestId("cc-i1")).not.toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Poland" })).toBeInTheDocument();
    });

    it("keeps working when the content widgets throw", async () => {
        const user = userEvent.setup();
        const broken = {
            ...props("yes"),
            customContent: {
                get: () => {
                    throw new Error("boom");
                }
            }
        } as unknown as EnhancedComboBoxContainerProps;
        render(<EnhancedComboBox {...broken} />);
        await user.click(input());
        expect(screen.getByRole("option", { name: "Poland" })).toBeInTheDocument();
    });
});

describe("filter type with a server data source", () => {
    const captionAttr = {
        id: "name-id",
        type: "String",
        filterable: true,
        get: (i: { id: string }) => ({ value: i.id })
    };

    function open(filterType: string): ReturnType<typeof mockList> {
        const ds = mockList({ items: [{ id: "Warszawa" }], hasMoreItems: true });
        render(
            <EnhancedComboBox
                {...baseProps({
                    source: "association",
                    reference: { type: "Reference", value: undefined, readOnly: false, setValue: jest.fn() },
                    optionsSource: ds,
                    optionCaptionAttribute: captionAttr,
                    searchAttributes: [{ attribute: captionAttr }],
                    loadingMode: "server",
                    filterType
                })}
            />
        );
        return ds;
    }

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("starts with: the first word is filtered with the server startsWith", async () => {
        const ds = open("startsWith");
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        await user.click(input());
        await user.type(input(), "war");
        act(() => {
            jest.advanceTimersByTime(300);
        });
        expect(ds.setFilter).toHaveBeenLastCalledWith({ startsWith: [{ attr: "name-id" }, { lit: "war" }] });
    });

    it("contains: the server filter uses contains", async () => {
        const ds = open("contains");
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        await user.click(input());
        await user.type(input(), "war");
        act(() => {
            jest.advanceTimersByTime(300);
        });
        expect(ds.setFilter).toHaveBeenLastCalledWith({ contains: [{ attr: "name-id" }, { lit: "war" }] });
    });

    it("none: the input is read-only and the server is never searched", async () => {
        const ds = open("none");
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        expect(input()).toHaveAttribute("readonly");
        await user.click(input());
        await user.keyboard("war");
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(ds.setFilter).not.toHaveBeenCalled();
    });
});

describe("filter input action", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    function setup(
        action: { canExecute: boolean; execute: jest.Mock },
        extra: Record<string, unknown> = {}
    ): ReturnType<typeof userEvent.setup> {
        render(
            <EnhancedComboBox
                {...baseProps({
                    staticAttribute: editable(undefined),
                    staticValues: [row("g", "Green"), row("r", "Red")],
                    onFilterInputAction: action,
                    ...extra
                })}
            />
        );
        return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    }

    it("does not run on mount or when the list opens", async () => {
        const action = { canExecute: true, execute: jest.fn() };
        const user = setup(action);
        await user.click(input());
        act(() => {
            jest.advanceTimersByTime(1000);
        });
        expect(action.execute).not.toHaveBeenCalled();
    });

    it("runs once with the typed text after the debounce", async () => {
        const action = { canExecute: true, execute: jest.fn() };
        const user = setup(action);
        await user.click(input());
        await user.keyboard("gr");
        act(() => {
            jest.advanceTimersByTime(199);
        });
        expect(action.execute).not.toHaveBeenCalled();
        await user.keyboard("e");
        act(() => {
            jest.advanceTimersByTime(199);
        });
        expect(action.execute).not.toHaveBeenCalled();
        act(() => {
            jest.advanceTimersByTime(2);
        });
        expect(action.execute).toHaveBeenCalledTimes(1);
        expect(action.execute).toHaveBeenCalledWith({ filterInput: "gre" });
    });

    it("runs with an empty text when the list closes after typing", async () => {
        const action = { canExecute: true, execute: jest.fn() };
        const user = setup(action);
        await user.click(input());
        await user.keyboard("gr");
        act(() => {
            jest.advanceTimersByTime(250);
        });
        await user.keyboard("{Escape}");
        act(() => {
            jest.advanceTimersByTime(250);
        });
        expect(action.execute.mock.calls.map(c => c[0])).toEqual([{ filterInput: "gr" }, { filterInput: "" }]);
    });

    it("uses filterDebounce 0 as no delay and respects canExecute", async () => {
        const action = { canExecute: false, execute: jest.fn() };
        const user = setup(action, { filterDebounce: 0 });
        await user.click(input());
        await user.keyboard("g");
        expect(action.execute).not.toHaveBeenCalled();
        const ok = { canExecute: true, execute: jest.fn() };
        document.body.innerHTML = "";
        const user2 = setup(ok, { filterDebounce: 0 });
        await user2.click(input());
        await user2.keyboard("g");
        expect(ok.execute).toHaveBeenCalledWith({ filterInput: "g" });
    });

    it("does not run for the filter type None (nothing can be typed)", async () => {
        const action = { canExecute: true, execute: jest.fn() };
        const user = setup(action, { filterType: "none" });
        await user.click(input());
        await user.keyboard("gr");
        act(() => {
            jest.advanceTimersByTime(1000);
        });
        expect(action.execute).not.toHaveBeenCalled();
    });
});

describe("loading type and no options announcement through the widget", () => {
    it("shows skeleton rows while a list source is loading", async () => {
        const user = userEvent.setup();
        const ds = mockList({ items: undefined, status: "loading" });
        render(
            <EnhancedComboBox
                {...baseProps({
                    source: "association",
                    reference: { type: "Reference", value: undefined, readOnly: false, setValue: jest.fn() },
                    optionsSource: ds,
                    optionCaptionAttribute: { id: "n", type: "String", filterable: true, get: () => ({ value: "x" }) },
                    loadingType: "skeleton"
                })}
            />
        );
        await user.click(input());
        expect(document.querySelectorAll(".enhanced-combobox__skeleton").length).toBeGreaterThan(0);
        expect(document.querySelectorAll(".enhanced-combobox__skeleton").length).toBeLessThanOrEqual(5);
    });

    it("announces the configured no options text for an empty static list", async () => {
        const user = userEvent.setup();
        render(
            <EnhancedComboBox
                {...baseProps({
                    staticAttribute: editable(undefined),
                    staticValues: [],
                    a11yNoOptions: dyn("Brak opcji.")
                })}
            />
        );
        await user.click(input());
        expect(screen.getByRole("status")).toHaveTextContent("Brak opcji.");
    });
});
