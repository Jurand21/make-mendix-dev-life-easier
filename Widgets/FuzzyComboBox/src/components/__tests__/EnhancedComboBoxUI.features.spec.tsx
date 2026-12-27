import "@testing-library/jest-dom";
import { render, RenderResult, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ComboOption, EnhancedComboBoxUI, EnhancedComboBoxUIProps } from "../EnhancedComboBoxUI";

const options: ComboOption[] = [
    { id: "1", caption: "Warszawa" },
    { id: "2", caption: "Kraków" },
    { id: "3", caption: "New Poland" },
    { id: "4", caption: "Poland" }
];

interface Setup extends RenderResult {
    onSelect: jest.Mock;
    user: ReturnType<typeof userEvent.setup>;
    input: HTMLInputElement;
}

function setup(extra: Partial<EnhancedComboBoxUIProps> = {}, list: ComboOption[] = options): Setup {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    const utils = render(<EnhancedComboBoxUI options={list} onSelect={onSelect} inputId="cb" {...extra} />);
    const input = screen.getByRole("combobox", { hidden: true }) as HTMLInputElement;
    return { onSelect, user, input, ...utils };
}

const captions = (): string[] => screen.getAllByRole("option").map(o => o.textContent ?? "");

describe("custom content", () => {
    const withContent: ComboOption[] = options.map(o => ({
        ...o,
        content: <span data-testid={`content-${o.id}`}>{`<${o.caption}>`}</span>
    }));

    it("renders the custom content in the list instead of the caption, without highlighting", async () => {
        const { user, input } = setup({}, withContent);
        await user.click(input);
        expect(screen.getAllByRole("option")).toHaveLength(4);
        expect(screen.getByTestId("content-2")).toHaveTextContent("<Kraków>");
        await user.type(input, "krak");
        const row = screen.getByRole("option");
        expect(row.querySelector("mark")).toBeNull();
        expect(row).toHaveAttribute("aria-label", "Kraków");
    });

    it("still searches the caption (or search text), not the content", async () => {
        const { user, input } = setup({}, [
            { id: "1", caption: "Warszawa", content: <span>capital</span> },
            { id: "2", caption: "Kraków", searchText: "Kraków old town", content: <span>old</span> }
        ]);
        await user.type(input, "capital");
        expect(screen.queryByRole("option")).toBeNull();
        await user.clear(input);
        await user.type(input, "town");
        expect(screen.getAllByRole("option")).toHaveLength(1);
    });

    it("yes: shows the content of the selected option in the control, the input keeps the caption", () => {
        const { input, container } = setup({ selectedId: "2", customContentSelected: true }, withContent);
        expect(input.value).toBe("Kraków");
        const overlay = container.querySelector(".enhanced-combobox__selected-content");
        expect(overlay).toHaveTextContent("<Kraków>");
        expect(overlay).toHaveAttribute("aria-hidden", "true");
        expect(input).toHaveClass("enhanced-combobox__input--hidden");
    });

    it("yes: the content gives way to the typed text while typing", async () => {
        const { user, input, container } = setup({ selectedId: "2", customContentSelected: true }, withContent);
        await user.click(input);
        await user.keyboard("war");
        expect(container.querySelector(".enhanced-combobox__selected-content")).toBeNull();
        expect(input).not.toHaveClass("enhanced-combobox__input--hidden");
        expect(input.value).toBe("war");
    });

    it("list items only: the control keeps showing the caption", () => {
        const { input, container } = setup({ selectedId: "2", customContentSelected: false }, withContent);
        expect(container.querySelector(".enhanced-combobox__selected-content")).toBeNull();
        expect(input.value).toBe("Kraków");
    });

    it("multiple selection keeps text captions in the labels", () => {
        const { container } = setup(
            {
                multiple: true,
                selectedItemsStyle: "boxes",
                selectedItems: [{ id: "2", caption: "Kraków", content: <span>content</span> }],
                customContentSelected: true
            },
            withContent
        );
        expect(container.querySelector(".enhanced-combobox__chip-text")).toHaveTextContent("Kraków");
        expect(container.querySelector(".enhanced-combobox__selected-content")).toBeNull();
    });
});

describe("filter types", () => {
    it("fuzzy (default) tolerates typos", async () => {
        const { user, input } = setup();
        await user.type(input, "wrszwa");
        expect(captions()).toEqual(["Warszawa"]);
    });

    it("contains: plain substring, no typo tolerance, keeps the original order, highlights the match", async () => {
        const { user, input } = setup({ filterType: "contains" });
        await user.type(input, "wrszwa");
        expect(screen.queryByRole("option")).toBeNull();
        await user.clear(input);
        await user.type(input, "POL");
        expect(captions()).toEqual(["New Poland", "Poland"]);
        expect(screen.getAllByRole("option")[0].querySelector("mark")).toHaveTextContent("Pol");
    });

    it("contains: is insensitive to diacritics", async () => {
        const { user, input } = setup({ filterType: "contains" });
        await user.type(input, "krakow");
        expect(captions()).toEqual(["Kraków"]);
    });

    it("startsWith: only options that begin with the text", async () => {
        const { user, input } = setup({ filterType: "startsWith" });
        await user.type(input, "pol");
        expect(captions()).toEqual(["Poland"]);
    });

    it("none: a read-only input that opens on click and never filters", async () => {
        const { user, input } = setup({ filterType: "none" });
        expect(input).toHaveAttribute("readonly");
        expect(input).toHaveAttribute("aria-autocomplete", "none");
        await user.click(input);
        expect(screen.getAllByRole("option")).toHaveLength(4);
        await user.keyboard("war");
        expect(screen.getAllByRole("option")).toHaveLength(4);
        expect(input.value).toBe("");
    });

    it("none: a second click closes the list", async () => {
        const { user, input } = setup({ filterType: "none" });
        await user.click(input);
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await user.click(input);
        expect(screen.queryByRole("listbox")).toBeNull();
    });

    it("none: arrow keys, Enter and Space open the list; Space and Enter choose", async () => {
        const { user, input, onSelect } = setup({ filterType: "none" });
        input.focus();
        await user.keyboard("{ArrowDown}");
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await user.keyboard("{Escape}");
        expect(screen.queryByRole("listbox")).toBeNull();
        await user.keyboard("{Enter}");
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await user.keyboard("{ArrowDown} ");
        expect(onSelect).toHaveBeenLastCalledWith("2");
        expect(screen.queryByRole("listbox")).toBeNull();
        await user.keyboard(" ");
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
        expect(onSelect).toHaveBeenLastCalledWith("3");
    });

    it("none: never reports a query", async () => {
        const onQueryChange = jest.fn();
        const { user, input } = setup({ filterType: "none", onQueryChange });
        await user.click(input);
        await user.keyboard("abc");
        expect(onQueryChange.mock.calls.every(c => c[0] === "")).toBe(true);
    });

    it("fuzzy and contains still let Space type into the query", async () => {
        const { user, input } = setup({ filterType: "contains" });
        await user.type(input, "new p");
        expect(input.value).toBe("new p");
        expect(captions()).toEqual(["New Poland"]);
    });
});

describe("loading", () => {
    it("spinner (default): a spinner and the loading text", async () => {
        const { user, input, container } = setup({ loading: true, loadingText: "Please wait" }, []);
        await user.click(input);
        expect(screen.getByText("Please wait")).toBeInTheDocument();
        expect(container.querySelector(".enhanced-combobox__spinner")).toHaveAttribute("aria-hidden", "true");
        expect(container.querySelector(".enhanced-combobox__skeleton")).toBeNull();
    });

    it("skeleton: at most 5 decorative rows, the loading text only for screen readers", async () => {
        const { user, input, container } = setup(
            { loading: true, loadingType: "skeleton", loadingText: "Please wait" },
            []
        );
        await user.click(input);
        const rows = container.querySelectorAll(".enhanced-combobox__skeleton");
        expect(rows).toHaveLength(5);
        rows.forEach(r => {
            expect(r).toHaveAttribute("aria-hidden", "true");
            expect(r).toHaveAttribute("role", "presentation");
        });
        expect(screen.queryAllByRole("option")).toHaveLength(0);
        expect(screen.getByRole("listbox")).toHaveAttribute("aria-busy", "true");
        expect(screen.getByText("Please wait")).toHaveClass("enhanced-combobox__sr-only");
        expect(container.querySelector(".enhanced-combobox__spinner")).toBeNull();
    });

    it("skeleton: a few rows are shown below options that are already loaded", async () => {
        const { user, input, container } = setup({ loading: true, loadingType: "skeleton" });
        await user.click(input);
        expect(screen.getAllByRole("option")).toHaveLength(4);
        const count = container.querySelectorAll(".enhanced-combobox__skeleton").length;
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(5);
    });
});

describe("a11yNoOptions", () => {
    it("is announced when the list is open and has no options", async () => {
        const { user, input } = setup({ a11yNoOptions: "Nothing to choose." }, []);
        await user.click(input);
        const live = screen.getByRole("status");
        expect(live).toHaveTextContent("Nothing to choose.");
        expect(live).not.toHaveTextContent("Number of options available");
    });

    it("defaults to No options available. and is also used when the query matches nothing", async () => {
        const { user, input } = setup();
        await user.type(input, "zzzzzz");
        expect(screen.getByRole("status")).toHaveTextContent("No options available.");
        expect(screen.getByText("No results")).toBeInTheDocument();
    });

    it("is not announced while loading or when there are options", async () => {
        const { user, input } = setup({ loading: true }, []);
        await user.click(input);
        expect(screen.getByRole("status")).not.toHaveTextContent("No options available.");
    });
});

describe("filter type none and Max results", () => {
    it("shows every option, because the user cannot type to reach the rest", async () => {
        const many: ComboOption[] = Array.from({ length: 60 }, (_, i) => ({ id: String(i), caption: `Option ${i}` }));
        const { user, input, onSelect } = setup({ filterType: "none", maxResults: 50 }, many);
        await user.click(input);
        expect(screen.getAllByRole("option")).toHaveLength(60);
        await user.keyboard("{End}{Enter}");
        expect(onSelect).toHaveBeenCalledWith("59");
    });

    it("other filter types still show at most Max results", async () => {
        const many: ComboOption[] = Array.from({ length: 60 }, (_, i) => ({ id: String(i), caption: `Option ${i}` }));
        const { user, input } = setup({ maxResults: 50 }, many);
        await user.click(input);
        expect(screen.getAllByRole("option")).toHaveLength(50);
    });
});

describe("clearing a single selection with the keyboard", () => {
    it("Backspace in an empty input clears the value", async () => {
        const { user, input, onSelect } = setup({ selectedId: "2" });
        await user.tab();
        expect(input).toHaveFocus();
        // The first Backspace deletes the selected text, the second one clears the value.
        await user.keyboard("{Backspace}");
        expect(input).toHaveValue("");
        expect(onSelect).not.toHaveBeenCalled();
        await user.keyboard("{Backspace}");
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith(undefined);
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("Delete works the same way", async () => {
        const { user, onSelect } = setup({ selectedId: "2" });
        await user.tab();
        await user.keyboard("{Delete}{Delete}");
        expect(onSelect).toHaveBeenCalledWith(undefined);
    });

    it("does not clear while there is still text, or by a held key", async () => {
        const { user, input, onSelect } = setup({ selectedId: "2" });
        await user.tab();
        await user.keyboard("ab{Backspace}");
        expect(input).toHaveValue("a");
        // A held key empties the text and repeats: the value stays.
        await user.keyboard("{Backspace>3/}");
        expect(input).toHaveValue("");
        expect(onSelect).not.toHaveBeenCalled();
    });

    it("filter type none: Backspace or Delete clears at once", async () => {
        const { user, onSelect } = setup({ selectedId: "2", filterType: "none" });
        await user.tab();
        await user.keyboard("{Delete}");
        expect(onSelect).toHaveBeenCalledWith(undefined);
    });

    it("does nothing when the widget is not clearable or has no value", async () => {
        const first = setup({ selectedId: "2", clearable: false });
        await first.user.tab();
        await first.user.keyboard("{Backspace}{Backspace}{Delete}");
        expect(first.onSelect).not.toHaveBeenCalled();
        first.unmount();
        const second = setup({});
        await second.user.tab();
        await second.user.keyboard("{Backspace}{Delete}");
        expect(second.onSelect).not.toHaveBeenCalled();
    });
});
