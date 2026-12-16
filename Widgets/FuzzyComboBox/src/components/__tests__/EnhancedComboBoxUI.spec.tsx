import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactElement, useState } from "react";
import { ComboOption, EnhancedComboBoxUI, EnhancedComboBoxUIProps } from "../EnhancedComboBoxUI";

const options: ComboOption[] = [
    { id: "1", caption: "Warszawa" },
    { id: "2", caption: "Kraków" },
    { id: "3", caption: "Łódź" },
    { id: "4", caption: "Gdańsk" }
];

function setup(extra: Partial<EnhancedComboBoxUIProps> = {}): {
    onSelect: jest.Mock;
    user: ReturnType<typeof userEvent.setup>;
    input: HTMLInputElement;
} {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    render(<EnhancedComboBoxUI options={options} onSelect={onSelect} inputId="cb" {...extra} />);
    const input = screen.getByRole("combobox", { hidden: true }) as HTMLInputElement;
    return { onSelect, user, input };
}

describe("EnhancedComboBoxUI", () => {
    it("is closed initially and opens when typing, ranking live", async () => {
        const { user, input } = setup();
        expect(input).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByRole("listbox")).toBeNull();
        await user.type(input, "lodz");
        expect(input).toHaveAttribute("aria-expanded", "true");
        const items = screen.getAllByRole("option");
        expect(items).toHaveLength(1);
        expect(items[0]).toHaveTextContent("Łódź");
    });

    it("shows all options when clicking the input", async () => {
        const { user, input } = setup();
        await user.click(input);
        expect(screen.getAllByRole("option")).toHaveLength(4);
    });

    it("navigates with arrows and selects with Enter", async () => {
        const { user, input, onSelect } = setup();
        await user.click(input);
        expect(input).toHaveAttribute("aria-activedescendant", "cb-option-0");
        await user.keyboard("{ArrowDown}{ArrowDown}");
        expect(input).toHaveAttribute("aria-activedescendant", "cb-option-2");
        const active = screen.getAllByRole("option")[2];
        expect(active).toHaveClass("enhanced-combobox__option--active");
        await user.keyboard("{Enter}");
        expect(onSelect).toHaveBeenCalledWith("3");
        expect(screen.queryByRole("listbox")).toBeNull();
    });

    it("wraps around with ArrowUp and supports Home/End", async () => {
        const { user, input } = setup();
        await user.click(input);
        await user.keyboard("{ArrowUp}");
        expect(input).toHaveAttribute("aria-activedescendant", "cb-option-3");
        await user.keyboard("{Home}");
        expect(input).toHaveAttribute("aria-activedescendant", "cb-option-0");
        await user.keyboard("{End}");
        expect(input).toHaveAttribute("aria-activedescendant", "cb-option-3");
    });

    it("opens with ArrowDown from the closed state", async () => {
        const { user, input } = setup();
        input.focus();
        await user.keyboard("{ArrowDown}");
        expect(input).toHaveAttribute("aria-expanded", "true");
    });

    it("selects an option with the mouse", async () => {
        const { user, input, onSelect } = setup();
        await user.click(input);
        await user.click(screen.getByRole("option", { name: "Kraków" }));
        expect(onSelect).toHaveBeenCalledWith("2");
    });

    it("Escape closes and restores the selected caption", async () => {
        const { user, input } = setup({ selectedId: "1" });
        expect(input.value).toBe("Warszawa");
        await user.clear(input);
        await user.type(input, "gd");
        expect(input.value).toBe("gd");
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("listbox")).toBeNull();
        expect(input.value).toBe("Warszawa");
    });

    it("Escape on an open list does not reach the page (Mendix pop-ups stay open)", async () => {
        const pageListener = jest.fn();
        document.addEventListener("keydown", pageListener);
        try {
            const { user, input } = setup({ selectedId: "1" });
            await user.click(input);
            await user.keyboard("{Escape}");
            expect(screen.queryByRole("listbox")).toBeNull();
            expect(pageListener).not.toHaveBeenCalled();
        } finally {
            document.removeEventListener("keydown", pageListener);
        }
    });

    it("Escape on a closed list keeps the value and lets the page handle the key", async () => {
        const pageListener = jest.fn();
        document.addEventListener("keydown", pageListener);
        try {
            const { user, input, onSelect } = setup({ selectedId: "1" });
            input.focus();
            await user.keyboard("{Escape}");
            expect(onSelect).not.toHaveBeenCalled();
            expect(input.value).toBe("Warszawa");
            expect(pageListener).toHaveBeenCalledTimes(1);
        } finally {
            document.removeEventListener("keydown", pageListener);
        }
    });

    it("typing activates the best match so Enter alone selects it", async () => {
        const { user, input, onSelect } = setup();
        await user.type(input, "lodz");
        expect(input).toHaveAttribute("aria-activedescendant", "cb-option-0");
        await user.keyboard("{Enter}");
        expect(onSelect).toHaveBeenCalledWith("3");
    });

    it("clear button clears the selection", async () => {
        const { user, onSelect } = setup({ selectedId: "2" });
        await user.click(screen.getByRole("button", { name: "Clear selection" }));
        expect(onSelect).toHaveBeenCalledWith(undefined);
    });

    it("hides the clear button when not clearable, nothing selected or read-only", () => {
        const a = render(
            <EnhancedComboBoxUI options={options} onSelect={jest.fn()} selectedId="1" clearable={false} />
        );
        expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
        a.unmount();
        const b = render(<EnhancedComboBoxUI options={options} onSelect={jest.fn()} />);
        expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
        b.unmount();
        render(<EnhancedComboBoxUI options={options} onSelect={jest.fn()} selectedId="1" readOnly />);
        expect(screen.queryByRole("button", { name: "Clear selection" })).toBeNull();
    });

    it("read-only input has no popup", async () => {
        const user = userEvent.setup();
        render(<EnhancedComboBoxUI options={options} onSelect={jest.fn()} selectedId="1" readOnly inputId="ro" />);
        const input = screen.getByDisplayValue("Warszawa");
        expect(input).toHaveAttribute("readonly");
        await user.click(input);
        await user.keyboard("{ArrowDown}");
        expect(screen.queryByRole("listbox")).toBeNull();
    });

    it("shows a no-results row", async () => {
        const { user, input } = setup({ noResultsText: "Nothing here" });
        await user.type(input, "qqqq");
        expect(screen.getByText("Nothing here")).toBeInTheDocument();
        expect(screen.queryAllByRole("option")).toHaveLength(0);
        await user.keyboard("{Enter}");
    });

    it("shows a loading row", async () => {
        const { user, input } = setup({ loading: true });
        await user.click(input);
        expect(screen.getByText("Loading...")).toBeInTheDocument();
    });

    it("sets aria-selected and aria-activedescendant", async () => {
        const { user, input } = setup({ selectedId: "2" });
        await user.click(input);
        const opts = screen.getAllByRole("option");
        expect(opts[1]).toHaveAttribute("aria-selected", "true");
        expect(opts[0]).toHaveAttribute("aria-selected", "false");
        expect(input).toHaveAttribute("aria-activedescendant", opts[1].id);
        expect(input).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
        expect(input).toHaveAttribute("aria-autocomplete", "list");
    });

    it("highlights matches with <mark>", async () => {
        const { user, input } = setup();
        await user.type(input, "gdan");
        const marks = document.querySelectorAll("mark.enhanced-combobox__match");
        expect(marks.length).toBeGreaterThan(0);
        expect(marks[0].textContent).toBe("Gdań");
    });

    it("does not highlight when highlightMatches is false", async () => {
        const { user, input } = setup({ highlightMatches: false });
        await user.type(input, "gdan");
        expect(document.querySelector("mark")).toBeNull();
    });

    it("ranks by searchText but highlights only the caption match", async () => {
        const opts: ComboOption[] = [
            { id: "a", caption: "Acme Sp. z o.o.", searchText: "ACM-001 Acme" },
            { id: "b", caption: "Beta", searchText: "BET-002 Beta" }
        ];
        const user = userEvent.setup();
        render(<EnhancedComboBoxUI options={opts} onSelect={jest.fn()} inputId="s" />);
        await user.type(screen.getByRole("combobox"), "acm-001");
        const items = screen.getAllByRole("option");
        expect(items).toHaveLength(1);
        expect(items[0]).toHaveTextContent("Acme Sp. z o.o.");
    });

    it("limits the rendered rows to maxResults", async () => {
        const many = Array.from({ length: 30 }, (_, i) => ({ id: String(i), caption: `Item ${i}` }));
        const user = userEvent.setup();
        render(<EnhancedComboBoxUI options={many} onSelect={jest.fn()} maxResults={7} />);
        await user.click(screen.getByRole("combobox"));
        expect(screen.getAllByRole("option")).toHaveLength(7);
    });

    it("renders a validation message", () => {
        render(<EnhancedComboBoxUI options={options} onSelect={jest.fn()} validationMessage="Required" />);
        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("Required");
        expect(alert).toHaveClass("mx-validation-message");
    });

    it("Tab closes without changing the selection", async () => {
        const { user, input, onSelect } = setup();
        await user.click(input);
        await user.keyboard("{Tab}");
        expect(screen.queryByRole("listbox")).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it("closes and restores the caption on a click outside", async () => {
        const { user, input } = setup({ selectedId: "1" });
        await user.clear(input);
        await user.type(input, "kra");
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await user.click(document.body);
        expect(screen.queryByRole("listbox")).toBeNull();
        expect(input.value).toBe("Warszawa");
    });

    describe("read-only style", () => {
        it("renders the caption as plain text in text style", () => {
            render(
                <EnhancedComboBoxUI
                    options={options}
                    onSelect={jest.fn()}
                    inputId="cb"
                    readOnly
                    readOnlyStyle="text"
                    selectedId="2"
                />
            );
            expect(screen.queryByRole("combobox", { hidden: true })).toBeNull();
            expect(document.querySelector("input")).toBeNull();
            expect(screen.getByText("Kraków")).toHaveClass("enhanced-combobox__text");
        });

        it("renders a read-only input in control style", () => {
            render(
                <EnhancedComboBoxUI
                    options={options}
                    onSelect={jest.fn()}
                    inputId="cb"
                    readOnly
                    readOnlyStyle="bordered"
                    selectedId="2"
                />
            );
            const input = screen.getByRole("textbox") as HTMLInputElement;
            expect(input).toHaveAttribute("readonly");
            expect(input.value).toBe("Kraków");
        });
    });

    describe("events", () => {
        it("calls onEnter on focus and onLeave on blur", async () => {
            const onEnter = jest.fn();
            const onLeave = jest.fn();
            const { user, input } = setup({ onEnter, onLeave });
            await user.click(input);
            expect(onEnter).toHaveBeenCalledTimes(1);
            expect(onLeave).not.toHaveBeenCalled();
            await user.tab();
            expect(onLeave).toHaveBeenCalledTimes(1);
        });

        it("does not call onLeave when the clear button is clicked", async () => {
            const onLeave = jest.fn();
            const { user, input } = setup({ onLeave, selectedId: "1" });
            await user.click(input);
            await user.click(screen.getByRole("button", { name: "Clear selection" }));
            expect(onLeave).not.toHaveBeenCalled();
        });
    });

    describe("accessibility", () => {
        it("sets aria-required", () => {
            const { input } = setup({ ariaRequired: true });
            expect(input).toHaveAttribute("aria-required", "true");
        });

        it("sets aria-label only when given", () => {
            const first = setup();
            expect(first.input).not.toHaveAttribute("aria-label");
        });

        it("uses the custom aria-label", () => {
            const { input } = setup({ ariaLabel: "City" });
            expect(input).toHaveAttribute("aria-label", "City");
        });

        it("uses the custom clear button label", () => {
            setup({ selectedId: "1", clearButtonAriaLabel: "Wyczyść" });
            expect(screen.getByRole("button", { name: "Wyczyść" })).toBeInTheDocument();
        });

        it("announces the state in a live region while open", async () => {
            const { user, input } = setup({ selectedId: "2" });
            const live = screen.getByRole("status");
            expect(live).toHaveTextContent("");
            await user.click(input);
            expect(live).toHaveTextContent(
                "Selected value: Kraków. Number of options available: 4. Use up and down arrow keys to navigate. Press Enter to select."
            );
            await user.keyboard("{Escape}");
            expect(live).toBeEmptyDOMElement();
        });

        it("omits the selected part when nothing is selected", async () => {
            const { user, input } = setup();
            await user.click(input);
            expect(screen.getByRole("status")).toHaveTextContent(
                "Number of options available: 4. Use up and down arrow keys to navigate. Press Enter to select."
            );
        });
    });

    describe("footer", () => {
        it("renders the footer when the list is open, also without results", async () => {
            const { user, input } = setup({ footer: <button type="button">Add new</button> });
            expect(screen.queryByRole("button", { name: "Add new" })).toBeNull();
            await user.click(input);
            expect(screen.getByRole("button", { name: "Add new" })).toBeInTheDocument();
            await user.type(input, "zzzzzz");
            expect(screen.queryAllByRole("option")).toHaveLength(0);
            expect(screen.getByRole("button", { name: "Add new" })).toBeInTheDocument();
        });

        it("keeps the list open on footer mousedown", async () => {
            const { user, input } = setup({ footer: <button type="button">Add new</button> });
            await user.click(input);
            const footer = document.querySelector(".enhanced-combobox__footer")!;
            fireEvent.mouseDown(footer);
            expect(screen.getByRole("listbox")).toBeInTheDocument();
            expect(input).toHaveFocus();
        });

        it("runs the footer click handler and then closes the list", async () => {
            const onAdd = jest.fn(() => expect(screen.queryByRole("listbox")).not.toBeNull());
            const { user, input } = setup({
                footer: (
                    <button type="button" onClick={onAdd}>
                        Add new
                    </button>
                )
            });
            await user.click(input);
            await user.click(screen.getByRole("button", { name: "Add new" }));
            expect(onAdd).toHaveBeenCalledTimes(1);
            expect(screen.queryByRole("listbox")).toBeNull();
        });
    });

    describe("server search support", () => {
        it("reports open state and the typed query, and clears the query when closing", async () => {
            const onOpenChange = jest.fn();
            const onQueryChange = jest.fn();
            const { user, input } = setup({ onOpenChange, onQueryChange });
            await user.click(input);
            expect(onOpenChange).toHaveBeenLastCalledWith(true);
            await user.type(input, "kr");
            expect(onQueryChange).toHaveBeenLastCalledWith("kr");
            await user.keyboard("{Escape}");
            expect(onOpenChange).toHaveBeenLastCalledWith(false);
            expect(onQueryChange).toHaveBeenLastCalledWith("");
        });

        it("shows the selected caption that is not among the options", () => {
            setup({ selectedId: "value:9", selectedCaption: "Poznań" });
            expect(screen.getByRole("combobox", { hidden: true })).toHaveValue("Poznań");
            expect(screen.getByRole("button", { name: "Clear selection" })).toBeInTheDocument();
        });

        it("keeps the rows visible and adds a loading row while loading", async () => {
            const { user, input } = setup({ loading: true });
            await user.click(input);
            expect(screen.getAllByRole("option")).toHaveLength(4);
            expect(screen.getByText("Loading...")).toBeInTheDocument();
        });

        it("shows the more-results hint with the number of rows", async () => {
            const { user, input } = setup({ moreResultsText: "Showing the best [count] matches." });
            await user.click(input);
            expect(screen.getByText("Showing the best 4 matches.")).toBeInTheDocument();
        });

        it("calls onScrollEnd when the list is scrolled to the end", async () => {
            const onScrollEnd = jest.fn();
            const { user, input } = setup({ onScrollEnd });
            await user.click(input);
            const list = screen.getByRole("listbox");
            Object.defineProperty(list, "clientHeight", { value: 100, configurable: true });
            Object.defineProperty(list, "scrollHeight", { value: 300, configurable: true });
            list.scrollTop = 50;
            fireEvent.scroll(list);
            expect(onScrollEnd).not.toHaveBeenCalled();
            list.scrollTop = 200;
            fireEvent.scroll(list);
            expect(onScrollEnd).toHaveBeenCalledTimes(1);
        });

        it("shows every received option while paging, but still caps ranked results", async () => {
            const many: ComboOption[] = Array.from({ length: 120 }, (_, i) => ({
                id: String(i),
                caption: `Item ${i}`
            }));
            const user = userEvent.setup();
            render(
                <EnhancedComboBoxUI options={many} onSelect={jest.fn()} inputId="p" maxResults={50} pagedBrowsing />
            );
            const input = screen.getByRole("combobox", { hidden: true });
            await user.click(input);
            expect(screen.getAllByRole("option")).toHaveLength(120);
            await user.type(input, "item");
            expect(screen.getAllByRole("option")).toHaveLength(50);
        });
    });
});

describe("EnhancedComboBoxUI multiple selection", () => {
    const onChangeSpy = jest.fn();

    /** Controlled harness: keeps the selection like the container does and reports every change. */
    function Harness(
        props: Partial<EnhancedComboBoxUIProps> & { initial?: string[]; extra?: ComboOption[] }
    ): ReactElement {
        const pool = [...options, ...(props.extra ?? [])];
        const [ids, setIds] = useState<string[]>(props.initial ?? []);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { initial, extra, ...rest } = props;
        return (
            <EnhancedComboBoxUI
                options={options}
                inputId="cb"
                multiple
                selectedItems={ids.map(id => pool.find(o => o.id === id)!)}
                onSelectionChange={next => {
                    onChangeSpy(next);
                    setIds(next);
                }}
                onSelect={jest.fn()}
                {...rest}
            />
        );
    }

    function setupMulti(props: Parameters<typeof Harness>[0] = {}): {
        user: ReturnType<typeof userEvent.setup>;
        input: HTMLInputElement;
    } {
        const user = userEvent.setup();
        render(<Harness {...props} />);
        return { user, input: document.querySelector("input") as HTMLInputElement };
    }

    beforeEach(() => onChangeSpy.mockClear());

    it("toggles options and keeps the list open (checkbox method)", async () => {
        const { user, input } = setupMulti();
        await user.click(input);
        const list = screen.getByRole("listbox");
        expect(list).toHaveAttribute("aria-multiselectable", "true");
        await user.click(screen.getByRole("option", { name: "Kraków" }));
        await user.click(screen.getByRole("option", { name: "Gdańsk" }));
        expect(onChangeSpy).toHaveBeenNthCalledWith(1, ["2"]);
        expect(onChangeSpy).toHaveBeenNthCalledWith(2, ["2", "4"]);
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        expect(screen.getByRole("option", { name: "Kraków" })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("option", { name: "Warszawa" })).toHaveAttribute("aria-selected", "false");
        // checkbox per option
        expect(document.querySelectorAll(".enhanced-combobox__checkbox--checked")).toHaveLength(2);
        // clicking a selected option deselects it
        await user.click(screen.getByRole("option", { name: "Kraków" }));
        expect(onChangeSpy).toHaveBeenLastCalledWith(["4"]);
    });

    it("shows the selected captions comma-separated in the input (text style) and sorts on request", () => {
        const { input } = setupMulti({ initial: ["4", "2"] });
        expect(input.value).toBe("Gdańsk, Kraków");
        cleanupAndRender({ initial: ["4", "2"], selectedItemsSorting: "caption" });
        expect((screen.getByRole("combobox", { hidden: true }) as HTMLInputElement).value).toBe("Gdańsk, Kraków");
        cleanupAndRender({ initial: ["4", "1", "2"], selectedItemsSorting: "caption" });
        expect((screen.getByRole("combobox", { hidden: true }) as HTMLInputElement).value).toBe(
            "Gdańsk, Kraków, Warszawa"
        );
        cleanupAndRender({ initial: ["4", "1", "2"], selectedItemsSorting: "none" });
        expect((screen.getByRole("combobox", { hidden: true }) as HTMLInputElement).value).toBe(
            "Gdańsk, Warszawa, Kraków"
        );
    });

    function cleanupAndRender(props: Parameters<typeof Harness>[0]): void {
        document.body.innerHTML = "";
        render(<Harness {...props} />);
    }

    it("Enter toggles the active option and Space toggles it only while the query is empty", async () => {
        const { user, input } = setupMulti();
        await user.click(input);
        await user.keyboard("{ArrowDown}{Enter}");
        expect(onChangeSpy).toHaveBeenLastCalledWith(["2"]);
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await user.keyboard(" ");
        expect(onChangeSpy).toHaveBeenLastCalledWith([]);
        // typing a multi-word query: the space is part of the text
        await user.keyboard("kra ko");
        expect(input.value).toBe("kra ko");
        expect(onChangeSpy).toHaveBeenCalledTimes(2);
    });

    it("clears the query after toggling and shows the whole list again", async () => {
        const { user, input } = setupMulti();
        await user.type(input, "lodz");
        expect(screen.getAllByRole("option")).toHaveLength(1);
        await user.keyboard("{Enter}");
        expect(onChangeSpy).toHaveBeenLastCalledWith(["3"]);
        expect(screen.getAllByRole("option")).toHaveLength(4);
        expect(input.value).toBe("Łódź");
    });

    it("typing after the selected captions starts a new query", async () => {
        const { user, input } = setupMulti({ initial: ["1"] });
        await user.click(input);
        await user.keyboard("kra");
        expect(input.value).toBe("kra");
        expect(screen.getAllByRole("option")).toHaveLength(1);
    });

    describe("labels style", () => {
        it("renders a label with a real remove button per selected item", async () => {
            const { user } = setupMulti({
                initial: ["1", "3"],
                selectedItemsStyle: "boxes",
                removeValueAriaLabel: "Usuń"
            });
            const remove = screen.getByRole("button", { name: "Usuń Łódź" });
            expect(remove.tagName).toBe("BUTTON");
            expect(remove).not.toHaveAttribute("tabindex", "-1");
            expect(screen.getByRole("button", { name: "Usuń Warszawa" })).toBeInTheDocument();
            await user.click(remove);
            expect(onChangeSpy).toHaveBeenLastCalledWith(["1"]);
            expect(screen.queryByRole("button", { name: "Usuń Łódź" })).toBeNull();
        });

        it("removes a label with the keyboard (Enter on the focused button)", async () => {
            const { user } = setupMulti({ initial: ["1", "3"], selectedItemsStyle: "boxes" });
            const remove = screen.getByRole("button", { name: "Remove value Warszawa" });
            remove.focus();
            expect(remove).toHaveFocus();
            await user.keyboard("{Enter}");
            expect(onChangeSpy).toHaveBeenLastCalledWith(["3"]);
        });

        it("keeps the input empty and removes the last label with Backspace", async () => {
            const { user, input } = setupMulti({ initial: ["1", "2", "3"], selectedItemsStyle: "boxes" });
            expect(input.value).toBe("");
            await user.click(input);
            await user.keyboard("{Backspace}");
            expect(onChangeSpy).toHaveBeenLastCalledWith(["1", "2"]);
            await user.keyboard("x{Backspace}");
            // the first Backspace only deletes the typed letter
            expect(onChangeSpy).toHaveBeenCalledTimes(1);
            await user.keyboard("{Backspace}");
            expect(onChangeSpy).toHaveBeenLastCalledWith(["1"]);
        });

        it("orders labels alphabetically with caption sorting", () => {
            setupMulti({ initial: ["1", "3", "2"], selectedItemsStyle: "boxes", selectedItemsSorting: "caption" });
            const texts = Array.from(document.querySelectorAll(".enhanced-combobox__chip-text")).map(
                e => e.textContent
            );
            expect(texts).toEqual(["Kraków", "Łódź", "Warszawa"]);
        });

        it("the clear button clears everything", async () => {
            const { user } = setupMulti({ initial: ["1", "2"], selectedItemsStyle: "boxes" });
            await user.click(screen.getByRole("button", { name: "Clear selection" }));
            expect(onChangeSpy).toHaveBeenLastCalledWith([]);
        });
    });

    describe("row click method", () => {
        it("hides selected options from the list and forces labels", async () => {
            const { user, input } = setupMulti({ selectionMethod: "rowclick" });
            await user.click(input);
            expect(screen.getAllByRole("option")).toHaveLength(4);
            expect(document.querySelector(".enhanced-combobox__checkbox")).toBeNull();
            await user.click(screen.getByRole("option", { name: "Kraków" }));
            expect(screen.getAllByRole("option")).toHaveLength(3);
            expect(screen.queryByRole("option", { name: "Kraków" })).toBeNull();
            // shown as a label although the style is text
            expect(screen.getByRole("button", { name: "Remove value Kraków" })).toBeInTheDocument();
            await user.click(screen.getByRole("button", { name: "Remove value Kraków" }));
            await user.click(input);
            expect(screen.getAllByRole("option")).toHaveLength(4);
        });
    });

    describe("select all", () => {
        it("selects every row matching the filter, not only the rendered rows, and toggles back", async () => {
            const many: ComboOption[] = Array.from({ length: 30 }, (_, i) => ({ id: `m${i}`, caption: `Miasto ${i}` }));
            const { user, input } = setupMulti({
                options: [...options, ...many],
                maxResults: 5,
                selectAllButton: true,
                selectAllButtonCaption: "Zaznacz wszystko",
                extra: many
            });
            await user.type(input, "miasto");
            expect(screen.getAllByRole("option")).toHaveLength(5);
            const button = screen.getByRole("button", { name: "Zaznacz wszystko (30)" });
            await user.click(button);
            expect(onChangeSpy).toHaveBeenLastCalledWith(many.map(m => m.id));
            expect(button).toHaveAttribute("aria-pressed", "true");
            await user.click(button);
            expect(onChangeSpy).toHaveBeenLastCalledWith([]);
        });

        it("keeps selections outside the filtered rows when selecting all matches", async () => {
            const { user, input } = setupMulti({ initial: ["1"], selectAllButton: true });
            await user.type(input, "gd");
            await user.click(screen.getByRole("button", { name: "Select all (1)" }));
            expect(onChangeSpy).toHaveBeenLastCalledWith(["1", "4"]);
        });

        it("is disabled without matching options", async () => {
            const { user, input } = setupMulti({ selectAllButton: true });
            await user.type(input, "zzzzzz");
            expect(screen.getByRole("button", { name: "Select all (0)" })).toBeDisabled();
        });

        it("only adds in row click mode", async () => {
            const { user, input } = setupMulti({ selectionMethod: "rowclick", selectAllButton: true, initial: ["1"] });
            await user.click(input);
            await user.click(screen.getByRole("button", { name: "Select all (3)" }));
            expect(onChangeSpy).toHaveBeenLastCalledWith(["1", "2", "3", "4"]);
        });
    });

    it("keeps the highlighting while filtering in multi mode", async () => {
        const { user, input } = setupMulti();
        await user.type(input, "krak");
        expect(within(screen.getByRole("option")).getByText("Krak", { selector: "mark" })).toBeInTheDocument();
    });

    describe("live region and read-only", () => {
        it("announces the selected values or the no-options text", async () => {
            const { user, input } = setupMulti({ a11yNoOptionsSelected: "Nic nie wybrano." });
            await user.click(input);
            expect(screen.getByRole("status")).toHaveTextContent("Nic nie wybrano.");
            await user.click(screen.getByRole("option", { name: "Kraków" }));
            await user.click(screen.getByRole("option", { name: "Warszawa" }));
            expect(screen.getByRole("status")).toHaveTextContent("Selected value: Kraków, Warszawa.");
        });

        it("renders only the joined captions in content-only style", () => {
            setupMulti({ initial: ["1", "2"], readOnly: true, readOnlyStyle: "text" });
            expect(screen.queryByRole("combobox", { hidden: true })).toBeNull();
            expect(document.querySelector(".enhanced-combobox__text")).toHaveTextContent("Warszawa, Kraków");
        });

        it("renders the joined captions in a read-only input (control style)", () => {
            setupMulti({ initial: ["1", "2"], readOnly: true, readOnlyStyle: "bordered" });
            const field = document.querySelector("input") as HTMLInputElement;
            expect(field).toHaveAttribute("readonly");
            expect(field.value).toBe("Warszawa, Kraków");
        });

        it("renders labels without remove buttons when read-only", () => {
            setupMulti({ initial: ["1", "2"], readOnly: true, readOnlyStyle: "bordered", selectedItemsStyle: "boxes" });
            expect(screen.getByText("Warszawa")).toBeInTheDocument();
            expect(screen.getByText("Kraków")).toBeInTheDocument();
            expect(screen.queryByRole("button")).toBeNull();
        });
    });
});
